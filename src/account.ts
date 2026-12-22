import { clearCookie, getCookie, setCookie } from "./cookies.ts";
import { hex, randomToken, sha256 } from "./crypto.ts";
import type { Env } from "./env.ts";

export type Provider = "google" | "github";
const COOKIE = "rv_session";
const DAY_S = 86_400;

// The user behind a provider identity. The first sign-in creates the user.
export async function userForIdentity(
  db: D1Database,
  provider: Provider,
  subject: string,
  name: string,
  now: number,
): Promise<string> {
  const found = await db
    .prepare("SELECT user_id FROM identities WHERE provider = ?1 AND subject = ?2")
    .bind(provider, subject)
    .first<{ user_id: string }>();
  if (found) return found.user_id;
  const id = randomToken(12);
  await db.batch([
    db.prepare("INSERT INTO users (id, name, created) VALUES (?1, ?2, ?3)").bind(id, name, now),
    db
      .prepare("INSERT INTO identities (provider, subject, user_id) VALUES (?1, ?2, ?3)")
      .bind(provider, subject, id),
  ]);
  return id;
}

// The database keeps only a hash, so a leaked table opens no session.
const tokenHash = async (token: string) => hex(await sha256(token));

const sessionToken = (request: Request) => getCookie(request.headers.get("cookie"), COOKIE);

// Returns the cookie that carries the new session.
export async function openSession(env: Env, userId: string, now: number): Promise<string> {
  const token = randomToken(32);
  const seconds = Number(env.SESSION_DAYS) * DAY_S;
  await env.DB.prepare("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?1, ?2, ?3)")
    .bind(await tokenHash(token), userId, now + seconds)
    .run();
  return setCookie(COOKIE, token, "/", seconds);
}

export async function currentUser(
  env: Env,
  request: Request,
  now: number,
): Promise<{ id: string; name: string } | null> {
  const token = sessionToken(request);
  if (!token) return null;
  return env.DB.prepare(
    `SELECT users.id, users.name FROM sessions JOIN users ON users.id = sessions.user_id
     WHERE sessions.token_hash = ?1 AND sessions.expires_at > ?2`,
  )
    .bind(await tokenHash(token), now)
    .first<{ id: string; name: string }>();
}

export async function deleteExpiredSessions(db: D1Database, now: number): Promise<void> {
  await db.prepare("DELETE FROM sessions WHERE expires_at <= ?1").bind(now).run();
}

// Returns the cookie that clears the session in the browser.
export async function closeSession(env: Env, request: Request): Promise<string> {
  const token = sessionToken(request);
  if (token) await env.DB.prepare("DELETE FROM sessions WHERE token_hash = ?1").bind(await tokenHash(token)).run();
  return clearCookie(COOKIE, "/");
}
