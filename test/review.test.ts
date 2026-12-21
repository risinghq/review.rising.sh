import { beforeEach, describe, expect, it } from "vitest";

import { nextChunk, submit } from "../src/review.ts";
import { memoryD1 } from "./d1.ts";

let db: D1Database;

const user = (id: string) =>
  db.prepare("INSERT INTO users (id, name, created) VALUES (?1, ?1, 0)").bind(id).run();
const chunk = (id: string, status: string, text = "$n$") =>
  db
    .prepare("INSERT INTO chunks (id, source, page, status, text, alt, sharpness, agreement) VALUES (?1, 's', 1, ?2, ?3, NULL, 30, 1)")
    .bind(id, status, text)
    .run();

beforeEach(async () => {
  db = memoryD1();
  for (const id of ["ana", "beto", "carla", "dora"]) await user(id);
});

describe("submit", () => {
  it("checks a chunk when two different people agree after normalisation", async () => {
    await chunk("s/p01-c01", "disputed");
    expect(await submit(db, "ana", "s/p01-c01", "$\\left(m\\right)$", "edit", 1)).toMatchObject({ status: "disputed" });
    expect(await submit(db, "beto", "s/p01-c01", "$(m)$", "edit", 2)).toMatchObject({ status: "checked", text: "$(m)$" });
  });

  it("does not count one person twice", async () => {
    await chunk("s/p01-c01", "disputed");
    await submit(db, "ana", "s/p01-c01", "$m$", "edit", 1);
    expect(await submit(db, "ana", "s/p01-c01", "$m$", "edit", 2)).toMatchObject({ status: "disputed" });
  });

  it("keeps a chunk open when two reviewers disagree", async () => {
    await chunk("s/p01-c01", "disputed");
    await submit(db, "ana", "s/p01-c01", "$m$", "edit", 1);
    expect(await submit(db, "beto", "s/p01-c01", "$n$", "edit", 2)).toMatchObject({ status: "disputed" });
    expect(await submit(db, "carla", "s/p01-c01", "$n$", "edit", 3)).toMatchObject({ status: "checked" });
  });

  it("refuses an empty text and an unknown choice", async () => {
    await chunk("s/p01-c02", "disputed");
    expect(await submit(db, "ana", "s/p01-c02", "  ", "a", 1)).toEqual({ ok: false, reason: "bad_text" });
    expect(await submit(db, "ana", "s/p01-c02", "$m$", "z", 1)).toEqual({ ok: false, reason: "bad_choice" });
  });
});

describe("submit on a checked chunk", () => {
  const read = () => db.prepare("SELECT text, proposal, exported_status FROM chunks").first();

  beforeEach(async () => {
    await chunk("s/p01-c01", "checked");
    await db.prepare("UPDATE chunks SET exported_status = 'checked'").run();
  });

  it("holds a different text as a proposal until two people send it, then exports it again", async () => {
    await submit(db, "ana", "s/p01-c01", "$m$", "edit", 1);
    expect(await read()).toEqual({ text: "$n$", proposal: "$m$", exported_status: "checked" });
    await submit(db, "beto", "s/p01-c01", "$m$", "edit", 2);
    expect(await read()).toEqual({ text: "$m$", proposal: null, exported_status: null });
  });

  it("needs more people than the current text has", async () => {
    await submit(db, "ana", "s/p01-c01", "$n$", "a", 1);
    await submit(db, "beto", "s/p01-c01", "$n$", "a", 2);
    await submit(db, "carla", "s/p01-c01", "$m$", "edit", 3);
    await submit(db, "dora", "s/p01-c01", "$m$", "edit", 4);
    expect(await read()).toMatchObject({ text: "$n$", proposal: "$m$" });
    await submit(db, "beto", "s/p01-c01", "$m$", "edit", 5);
    expect(await read()).toMatchObject({ text: "$m$", proposal: null });
  });

  it("drops the proposal when two people confirm the current text", async () => {
    await submit(db, "ana", "s/p01-c01", "$m$", "edit", 1);
    await submit(db, "beto", "s/p01-c01", "$n$", "a", 2);
    await submit(db, "carla", "s/p01-c01", "$n$", "a", 3);
    expect(await read()).toMatchObject({ text: "$n$", proposal: null });
  });
});

describe("nextChunk", () => {
  const next = (user: string, source: string | null = null, skipped: string[] = []) => nextChunk(db, user, source, skipped);

  it("serves disputed, then blurry, then machine, and skips what the user reviewed", async () => {
    await chunk("s/p01-c01", "machine");
    await chunk("s/p01-c02", "blurry");
    await chunk("s/p01-c03", "disputed");
    expect((await next("ana"))?.id).toBe("s/p01-c03");
    await submit(db, "ana", "s/p01-c03", "$m$", "a", 1);
    expect((await next("ana"))?.id).toBe("s/p01-c02");
    expect((await next("beto"))?.id).toBe("s/p01-c03");
  });

  it("stays within the source asked for and leaves out skipped chunks", async () => {
    await chunk("s/p01-c01", "machine");
    await chunk("s/p01-c02", "disputed");
    expect((await next("ana", "s", ["s/p01-c02"]))?.id).toBe("s/p01-c01");
    expect(await next("ana", "landi-01")).toBeNull();
  });

  it("brings a checked chunk back with its proposal", async () => {
    await chunk("s/p01-c01", "checked");
    expect(await next("ana")).toBeNull();
    await submit(db, "ana", "s/p01-c01", "$m$", "edit", 1);
    expect(await next("beto")).toMatchObject({ status: "checked", text: "$n$", alt: "$m$" });
    expect(await next("ana")).toBeNull();
  });
});
