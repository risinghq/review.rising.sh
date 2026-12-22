import { beforeEach, describe, expect, it } from "vitest";

import { insertion } from "../scripts/chunk.ts";
import { BATCH_MIN, nextBatch } from "../src/export.ts";
import { submit } from "../src/review.ts";
import { botReview, botUser, type Statement } from "../src/settlement.ts";
import { memoryD1 } from "./d1.ts";

// Enough chunks to fill a batch: the export waits for BATCH_MIN changes.
const IDS = Array.from({ length: BATCH_MIN }, (_, i) => `landi-01/p01-c${String(i + 1).padStart(2, "0")}`);
let db: D1Database;

const run = async (statements: Statement[]) => {
  for (const { sql, params } of statements) await db.prepare(sql).bind(...params).run();
};
const botReviews = (text: string, now: number) => run(IDS.flatMap((id) => botReview(id, text, now)));
// The reviewers and text of the files the next pull request would carry.
const exported = async () => [
  ...new Set((await nextBatch(db, "dir")).map(({ content }) => content.slice(content.indexOf("reviewers")).trimEnd())),
];
const markExported = () => db.prepare("UPDATE chunks SET exported_status = status").run();

beforeEach(async () => {
  db = memoryD1();
  const chunk = {
    source: "landi-01",
    page: 1,
    status: "disputed",
    text: "Tanné",
    alt: "Tome",
    sharpness: 1,
    agreement: 0.5,
    transcriber: null,
  };
  await run([botUser(1), ...IDS.map((id) => insertion({ id, ...chunk }, { width: 800, height: 200 }))]);
});

describe("botReview", () => {
  it("publishes the bot's text under its name, once", async () => {
    await botReviews("Tomé", 2);
    expect(await exported()).toEqual(['reviewers: ["Bot"]\n---\nTomé']);
    await markExported();
    await botReviews("Tomé", 3);
    expect(await exported()).toEqual([]);
  });

  it("publishes a correction of its own text", async () => {
    await botReviews("Tome", 2);
    await markExported();
    await botReviews("Tomé", 3);
    expect(await exported()).toEqual(['reviewers: ["Bot"]\n---\nTomé']);
  });

  it("accepts a chunk with nothing to publish", async () => {
    await botReviews("", 2);
    expect(await exported()).toEqual(['reviewers: ["Bot"]\n---']);
  });

  it("keeps the text two people agreed on", async () => {
    for (const user of ["ana", "beto"]) {
      await db.prepare("INSERT INTO users (id, name, created) VALUES (?1, ?2, 1)").bind(user, user).run();
      for (const id of IDS) await submit(db, user, id, "Tomé, M.", "edit", 2);
    }
    await botReviews("Tomé", 3);
    expect(await exported()).toEqual(['reviewers: ["ana", "beto"]\n---\nTomé, M.']);
  });

  it("leaves a chunk alone once a person has reviewed it", async () => {
    await botReviews("Tomé", 2);
    await db.prepare("INSERT INTO users (id, name, created) VALUES ('ana', 'ana', 1)").run();
    for (const id of IDS) await submit(db, "ana", id, "Tomé, M.", "edit", 3);
    await botReviews("Tome", 4);
    const { results } = await db.prepare("SELECT DISTINCT status, text, proposal FROM chunks").all();
    expect(results).toEqual([{ status: "checked", text: "Tomé", proposal: "Tomé, M." }]);
  });
});
