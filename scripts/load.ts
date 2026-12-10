// Loads finished chunks of one source into D1 and R2.
//   bun scripts/load.ts STORE_DIR/landi-02 [--dry-run]
// STORE_DIR/landi-02/chunks holds the pXX-cYY.md and .png files from transcribe.py.
// The folder name is the source. Running it again changes nothing already loaded.
import { readdirSync, readFileSync } from "node:fs";
import { basename, join, resolve } from "node:path";

import { insertion, parseChunk } from "./chunk.ts";
import { cf, runStatements } from "./d1.ts";

const BUCKET = "review-scans";

const dry = process.argv.includes("--dry-run");
const dir = resolve(process.argv.slice(2).find((a: string) => !a.startsWith("--")) ?? "");
const source = basename(dir);
const chunks = join(dir, "chunks");
const names = readdirSync(chunks).filter((f) => f.endsWith(".md")).map((f) => f.slice(0, -3)).sort();
if (names.length === 0) throw new Error(`no chunks in ${chunks}`);

const rows = names.map((name) => insertion(parseChunk(source, name, readFileSync(join(chunks, `${name}.md`), "utf8"))));
if (!dry) runStatements(rows);
for (const name of names) {
  const png = join(chunks, `${name}.png`);
  if (!dry) cf(["r2", "objects", "put", `${source}/${name}.png`, "--bucket-name", BUCKET, "--file", png, "--content-type", "image/png"]);
}
console.log(`${dry ? "would load" : "loaded"} ${rows.length} chunks of ${source}`);
