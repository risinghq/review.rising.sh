import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Env } from "../src/env.ts";
import worker from "../src/index.ts";
import { memoryD1 } from "./d1.ts";

const ORIGIN = "https://review.test";
let env: Env;

const call = (path: string, init: RequestInit = {}) => worker.fetch(new Request(ORIGIN + path, init), env);
const pair = (setCookie: string) => setCookie.split(";")[0]!;

/** Starts a GitHub sign-in and returns what the browser would carry to the callback. */
async function startSignIn() {
  const response = await call("/auth/github");
  const state = new URL(response.headers.get("location")!).searchParams.get("state")!;
  return { state, cookie: pair(response.headers.getSetCookie()[0]!) };
}

/** Answers the provider's token request, then its profile request. */
const provider = (token: Response, profile = Response.json({ id: 7, name: "Ana" })) =>
  vi.stubGlobal("fetch", async (url: string) => (url.includes("access_token") ? token : profile));

const sessions = async () => (await env.DB.prepare("SELECT expires_at FROM sessions ORDER BY expires_at").all()).results;

beforeEach(() => {
  env = { DB: memoryD1(), SESSION_DAYS: "30", REVIEWS_PER_MINUTE: "20", GITHUB_CLIENT_ID: "id", GITHUB_CLIENT_SECRET: "secret" } as unknown as Env;
});

afterEach(() => vi.unstubAllGlobals());

describe("the sign-in callback", () => {
  it("opens a session the API recognises", async () => {
    provider(Response.json({ access_token: "t" }));
    const { state, cookie } = await startSignIn();
    const response = await call(`/auth/github/callback?code=c&state=${state}`, { headers: { cookie } });
    expect(response.headers.get("location")).toBe("/");
    const session = response.headers.getSetCookie().map(pair).find((value) => value.startsWith("rv_session="))!;
    expect(await (await call("/api/me", { headers: { cookie: session } })).json()).toMatchObject({ user: { name: "Ana" } });
  });

  it.each([
    { name: "no flow cookie", query: "code=c", cookie: "", reason: "expired" },
    { name: "another state", query: "code=c&state=other", reason: "expired" },
    { name: "no code", query: "", reason: "rejected" },
    { name: "a refused code", query: "code=c", token: Response.json({ error: "bad" }), reason: "rejected" },
    { name: "a provider that is down", query: "code=c", token: new Response("", { status: 503 }), reason: "unavailable" },
  ])("sends $name to the error page as $reason", async ({ query, cookie, token, reason }) => {
    provider(token ?? Response.json({ access_token: "t" }));
    const flow = await startSignIn();
    const search = new URLSearchParams({ state: flow.state, ...Object.fromEntries(new URLSearchParams(query)) });
    const response = await call(`/auth/github/callback?${search}`, { headers: { cookie: cookie ?? flow.cookie } });
    expect(response.headers.get("location")).toBe(`/entrar?error=${reason}`);
    expect(response.headers.getSetCookie()).toEqual([expect.stringMatching(/^rv_oauth=; Max-Age=0/)]);
    expect(await sessions()).toEqual([]);
  });
});

describe("sessions", () => {
  it("closes one only for a request from the site itself", async () => {
    provider(Response.json({ access_token: "t" }));
    const { state, cookie } = await startSignIn();
    const signedIn = await call(`/auth/github/callback?code=c&state=${state}`, { headers: { cookie } });
    const session = signedIn.headers.getSetCookie().map(pair).find((value) => value.startsWith("rv_session="))!;
    const signOut = (origin: string) => call("/auth/logout", { method: "POST", headers: { cookie: session, origin } });

    expect((await signOut("https://elsewhere.test")).status).toBe(403);
    expect(await sessions()).toHaveLength(1);
    expect((await signOut(ORIGIN)).headers.get("location")).toBe("/");
    expect(await sessions()).toEqual([]);
  });

  it("are deleted by the hourly run once they expire", async () => {
    await env.DB.prepare("INSERT INTO users (id, name, created) VALUES ('ana', 'Ana', 0)").run();
    const later = Math.floor(Date.now() / 1000) + 3600;
    for (const [token, expires] of [["old", 1], ["live", later]])
      await env.DB.prepare("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?1, 'ana', ?2)").bind(token, expires).run();
    await worker.scheduled({} as never, env);
    expect(await sessions()).toEqual([{ expires_at: later }]);
  });
});
