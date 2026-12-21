import { execFile, spawnSync } from "node:child_process";
import { promisify } from "node:util";

const DATABASE = "39b2ebec-b6bb-492b-8f97-08583bcaf564";
const PROFILE = "risinghq";
// `cf` takes a batch only as an argument, and Linux caps one argument at 128 KiB.
const BATCH_BYTES = 100_000;

export interface Statement {
  sql: string;
  params: (string | number | null)[];
}

function cf(args: string[]) {
  const run = spawnSync("bunx", ["cf", ...args, "--profile", PROFILE], { encoding: "utf8" });
  if (run.error) throw run.error;
  if (run.status !== 0) throw new Error(`cf ${args.slice(0, 3).join(" ")}: ${run.stderr || run.stdout}`);
}

// Uploads one scan. Asynchronous, so the loader can send several at once.
export async function putScan(key: string, file: string) {
  const args = ["r2", "objects", "put", key, "--bucket-name", "review-scans", "--file", file, "--content-type", "image/png"];
  await promisify(execFile)("bunx", ["cf", ...args, "--profile", PROFILE]);
}

// Groups statements, in order, into JSON arrays of at most `limit` bytes.
export function batches(statements: Statement[], limit = BATCH_BYTES): string[] {
  const groups: string[][] = [];
  let size = Infinity;
  for (const statement of statements) {
    const json = JSON.stringify(statement);
    const bytes = Buffer.byteLength(json) + 1;
    if (size + bytes > limit) {
      groups.push([]);
      size = 1;
    }
    groups.at(-1)!.push(json);
    size += bytes;
  }
  return groups.map((group) => `[${group.join(",")}]`);
}

// Runs the statements in order against the production database.
export function runStatements(statements: Statement[]) {
  for (const batch of batches(statements)) cf(["d1", "query", DATABASE, "--batch", batch]);
}
