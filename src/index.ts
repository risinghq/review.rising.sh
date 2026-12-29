import { currentUser, deleteExpiredSessions } from "./account.ts";
import { handleAuth } from "./auth.ts";
import { MAX_TEXT_CHARS, type Source, type User } from "./contract.ts";
import type { Env } from "./env.ts";
import { exportChanged } from "./export.ts";
import { fail, reply, sameOrigin } from "./http.ts";
import { findSource, library, neighbours, readChunks } from "./library.ts";
import { recentReviews, submit } from "./review.ts";

const MAX_BODY_BYTES = 16_384;
const unixNow = () => Math.floor(Date.now() / 1000);

// Anyone reads a published source. The rest need a session.
const canRead = (source: Source, user: User | null) => Boolean(source.published || user);

async function readReview(request: Request): Promise<{ chunk: string; text: string; choice: string } | null> {
  if (!request.headers.get("content-type")?.startsWith("application/json")) return null;
  const bytes = new Uint8Array(await request.arrayBuffer());
  if (bytes.length > MAX_BODY_BYTES) return null;
  try {
    const body = JSON.parse(new TextDecoder().decode(bytes));
    const ok = ["chunk", "text", "choice"].every((k) => typeof body?.[k] === "string");
    return ok ? body : null;
  } catch {
    return null;
  }
}

async function api(request: Request, env: Env, path: string, now: number): Promise<Response> {
  const user = await currentUser(env, request, now);
  const query = new URL(request.url).searchParams;
  if (path === "/api/me") return reply({ user });
  if (path === "/api/library") return reply({ sources: await library(env.DB) });
  if (path === "/api/source") {
    const source = await findSource(env.DB, query.get("id") ?? "");
    if (!source) return fail(404, "not_found", "No existe.");
    if (!canRead(source, user)) return fail(401, "signed_out", "Inicia sesión para leer estos apuntes.");

    const [chunks, links] = await Promise.all([
      readChunks(env.DB, source.id, user?.id ?? ""),
      neighbours(env.DB, source),
    ]);
    return reply({ source, chunks, neighbours: links });
  }
  if (!user) return fail(401, "signed_out", "Inicia sesión para revisar.");
  if (path === "/api/review" && request.method === "POST") {
    if (!sameOrigin(request)) return fail(403, "origin", "Origen no permitido.");
    if ((await recentReviews(env.DB, user.id, now)) >= Number(env.REVIEWS_PER_MINUTE))
      return fail(429, "rate", "Vas muy rápido. Espera un momento.");
    const body = await readReview(request);
    if (!body) return fail(400, "bad_request", `Envía JSON con chunk, text (hasta ${MAX_TEXT_CHARS} caracteres) y choice.`);
    const result = await submit(env.DB, user.id, body.chunk, body.text, body.choice, now);
    if (result.ok) return reply(result);
    return fail(result.reason === "no_chunk" ? 404 : 400, result.reason, "No se pudo guardar la revisión.");
  }
  return fail(404, "not_found", "No existe.");
}

async function scan(request: Request, env: Env, path: string, now: number): Promise<Response> {
  const key = /^\/scan\/([\w-]+)\/(p\d+-c\d+)$/.exec(path);
  const source = key && (await findSource(env.DB, key[1]!));
  if (!source) return fail(404, "not_found", "No existe.");
  if (!source.published && !(await currentUser(env, request, now)))
    return fail(401, "signed_out", "Inicia sesión para ver el escaneo.");
  const object = await env.SCANS.get(`${key[1]}/${key[2]}.png`);
  if (!object) return fail(404, "not_found", "No existe.");
  const cache = source.published ? "public, max-age=86400" : "private, max-age=3600";
  return new Response(object.body, { headers: { "Content-Type": "image/png", "Cache-Control": cache } });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const { pathname } = new URL(request.url);
    const now = unixNow();
    if (pathname.startsWith("/auth/")) return handleAuth(request, env, now);
    if (pathname.startsWith("/api/")) return api(request, env, pathname, now);
    if (pathname.startsWith("/scan/")) return scan(request, env, pathname, now);
    return env.ASSETS.fetch(request);
  },
  async scheduled(_controller, env): Promise<void> {
    const now = unixNow();
    await deleteExpiredSessions(env.DB, now);
    await exportChanged(env, now);
  },
} satisfies ExportedHandler<Env>;
