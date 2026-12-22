// Publishes the texts of a folder as the bot's reviews of one source. A chunk
// that a person has reviewed is left alone.
//   bun scripts/publish-bot.ts DIR/landi-01 [--dry-run]
// DIR/landi-01 holds one pXX-cYY.md per chunk with only its final text. An empty
// file is a chunk with nothing to publish, such as a page number. The folder
// name is the source. Running it again changes only the texts that differ.
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { botReview, botUser } from "../src/settlement.ts";
import { runStatements } from "./cloudflare.ts";
import { chunkNames, folderArgument } from "./folder.ts";

const { dir, source, dry } = folderArgument();
const names = chunkNames(dir);

const now = Math.floor(Date.now() / 1000);
const reviews = names.flatMap((name) => botReview(`${source}/${name}`, readFileSync(join(dir, `${name}.md`), "utf8").trim(), now));
if (!dry) runStatements([botUser(now), ...reviews]);
console.log(`${dry ? "would send" : "sent"} ${names.length} texts of ${source}`);
