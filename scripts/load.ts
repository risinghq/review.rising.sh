// Loads one transcribed source into D1 and R2.
//   bun scripts/load.ts STORE_DIR/landi-02 [--dry-run]
// STORE_DIR/landi-02 holds source.json (see sourceRow in chunk.ts) and chunks/,
// the pXX-cYY.md and .png files of transcribe.py. The folder name is the source.
// Running it again updates source.json's row and leaves loaded chunks alone.
import { readdirSync, readFileSync } from "node:fs";
import { basename, join, resolve } from "node:path";

import { insertion, parseChunk, pngSize, sourceRow } from "./chunk.ts";
import { putScan, runStatements } from "./d1.ts";

const UPLOADS = 8;

const dry = process.argv.includes("--dry-run");
const dir = resolve(process.argv.slice(2).find((a: string) => !a.startsWith("--")) ?? "");
const source = basename(dir);
const chunks = join(dir, "chunks");
const names = readdirSync(chunks).filter((f) => f.endsWith(".md")).map((f) => f.slice(0, -3)).sort();
if (names.length === 0) throw new Error(`no chunks in ${chunks}`);

const rows = names.map((name) =>
  insertion(
    parseChunk(source, name, readFileSync(join(chunks, `${name}.md`), "utf8")),
    pngSize(readFileSync(join(chunks, `${name}.png`))),
  ),
);
const row = sourceRow(source, readFileSync(join(dir, "source.json"), "utf8"));

// The scans go first: a chunk in the queue always has its image.
async function upload(pending: string[]) {
  for (let name = pending.pop(); name; name = pending.pop())
    await putScan(`${source}/${name}.png`, join(chunks, `${name}.png`));
}
if (!dry) {
  const pending = [...names];
  await Promise.all(Array.from({ length: UPLOADS }, () => upload(pending)));
  runStatements([row, ...rows]);
}
console.log(`${dry ? "would load" : "loaded"} ${rows.length} chunks of ${source}`);
