// Publishes the texts of a folder as the bot's reviews of one source. A chunk
// that a person has reviewed is left alone.
//   bun scripts/publish-bot.ts DIR/landi-01 [--dry-run]
// DIR/landi-01 holds one pXX-cYY.md per chunk with only its final text. An empty
// file is a chunk with nothing to publish, such as a page number. The folder
// name is the source. Running it again changes only the texts that differ.
import { readdirSync, readFileSync } from "node:fs";
import { basename, join, resolve } from "node:path";

import { botReview, botUser } from "../src/settlement.ts";
import { runStatements } from "./d1.ts";

const dry = process.argv.includes("--dry-run");
const dir = resolve(process.argv.slice(2).find((a: string) => !a.startsWith("--")) ?? "");
const source = basename(dir);
const names = readdirSync(dir).filter((f) => /^p\d+-c\d+\.md$/.test(f)).map((f) => f.slice(0, -3)).sort();
if (names.length === 0) throw new Error(`no chunks in ${dir}`);

const now = Math.floor(Date.now() / 1000);
const reviews = names.flatMap((name) => botReview(`${source}/${name}`, readFileSync(join(dir, `${name}.md`), "utf8").trim(), now));
if (!dry) runStatements([botUser(now), ...reviews]);
console.log(`${dry ? "would send" : "sent"} ${names.length} texts of ${source}`);
