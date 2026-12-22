import { beforeEach, describe, expect, it } from "vitest";

import { openSession } from "../src/account.ts";
import type { Env } from "../src/env.ts";
import worker from "../src/index.ts";
import { memoryD1 } from "./d1.ts";

const ORIGIN = "https://review.test";
let env: Env;
let cookie: string;

const get = (path: string, headers: Record<string, string> = {}) => worker.fetch(new Request(ORIGIN + path, { headers }), env);

beforeEach(async () => {
  const db = memoryD1();
  env = { DB: db, SESSION_DAYS: "30", REVIEWS_PER_MINUTE: "20", SCANS: { get: async () => ({ body: "png" }) } } as unknown as Env;
  await db.prepare("INSERT INTO sources VALUES ('private', 'Curso', 'Tema', 'Autora', 'https://example.org', NULL, 0, 200)").run();
  for (const source of ["s", "private"])
    await db
      .prepare("INSERT INTO chunks (id, source, page, status, text, sharpness, agreement) VALUES (?1 || '/p01-c01', ?1, 1, 'checked', '$n$', 30, 1)")
      .bind(source)
      .run();
  await db.prepare("INSERT INTO users (id, name, created) VALUES ('ana', 'Ana', 0)").run();
  cookie = (await openSession(env, "ana", Math.floor(Date.now() / 1000))).split(";")[0]!;
});

describe("reading without a session", () => {
  it("opens the text and scans of a published source, checked chunks included", async () => {
    const response = await get("/api/source?id=s");
    expect(await response.json()).toMatchObject({ source: { id: "s" }, chunks: [{ id: "s/p01-c01", status: "checked", text: "$n$" }] });
    expect((await get("/scan/s/p01-c01")).headers.get("cache-control")).toContain("public");
  });

  it("asks for a session when the licence is not settled", async () => {
    expect((await get("/api/source?id=private")).status).toBe(401);
    expect((await get("/scan/private/p01-c01")).status).toBe(401);
    expect((await get("/api/source?id=private", { cookie })).status).toBe(200);
    expect((await get("/scan/private/p01-c01", { cookie })).headers.get("cache-control")).toContain("private");
  });
});

describe("/api/review", () => {
  const review = { chunk: "s/p01-c01", text: "$n$", choice: "a" };
  const post = (body: object, headers: Record<string, string>) =>
    worker.fetch(
      new Request(`${ORIGIN}/api/review`, { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body) }),
      env,
    );

  it("stores a review and answers with the chunk's new state", async () => {
    const response = await post(review, { cookie, origin: ORIGIN });
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ status: "checked", text: "$n$", proposal: null });
  });

  it.each([
    ["a chunk that does not exist", { chunk: "s/p99-c99" }, 404, "no_chunk"],
    ["an unknown choice", { choice: "c" }, 400, "bad_choice"],
    ["an empty text", { text: "  " }, 400, "bad_text"],
    ["a text over the limit", { text: "n".repeat(4001) }, 400, "bad_text"],
  ])("refuses %s", async (_, change, status, code) => {
    const response = await post({ ...review, ...change }, { cookie, origin: ORIGIN });
    expect(response.status).toBe(status);
    expect(JSON.stringify(await response.json())).toContain(code);
  });

  it("refuses a visitor without a session and a request from another site", async () => {
    expect((await post(review, { origin: ORIGIN })).status).toBe(401);
    expect((await post(review, { cookie, origin: "https://other.test" })).status).toBe(403);
    expect(await env.DB.prepare("SELECT count(*) AS n FROM reviews").first()).toEqual({ n: 0 });
  });
});

describe("/api/library", () => {
  it("counts each source for the person who asks", async () => {
    await env.DB.prepare("INSERT INTO reviews VALUES ('s/p01-c01', 'ana', '$m$', 'edit', 1)").run();
    await env.DB.prepare("UPDATE chunks SET proposal = '$m$' WHERE source = 's'").run();
    const { sources } = (await (await get("/api/library", { cookie })).json()) as { sources: { id: string }[] };
    expect(sources.find(({ id }) => id === "s")).toMatchObject({ total: 1, checked: 1, open: 1, mine: 1 });
    expect(sources.find(({ id }) => id === "landi-01")).toMatchObject({ total: 0, checked: 0, open: 0, mine: 0 });
  });
});
