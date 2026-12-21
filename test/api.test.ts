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

  it("does not hand out a queue", async () => {
    expect((await get("/api/next")).status).toBe(401);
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
