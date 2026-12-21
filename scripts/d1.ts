import { execFile, spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";

const DATABASE = "39b2ebec-b6bb-492b-8f97-08583bcaf564";
const PROFILE = "risinghq";
const BATCH = 100;

export interface Statement {
  sql: string;
  params: (string | number | null)[];
}

function cf(args: string[]) {
  const run = spawnSync("bunx", ["cf", ...args, "--profile", PROFILE], { encoding: "utf8" });
  if (run.status !== 0) throw new Error(`cf ${args.slice(0, 3).join(" ")}: ${run.stderr || run.stdout}`);
}

// Uploads one scan. Asynchronous, so the loader can send several at once.
export async function putScan(key: string, file: string) {
  const args = ["r2", "objects", "put", key, "--bucket-name", "review-scans", "--file", file, "--content-type", "image/png"];
  await promisify(execFile)("bunx", ["cf", ...args, "--profile", PROFILE]);
}

// Runs the statements in order against the production database.
export function runStatements(statements: Statement[]) {
  const scratch = mkdtempSync(join(tmpdir(), "review-d1-"));
  for (let i = 0; i < statements.length; i += BATCH) {
    const file = join(scratch, `batch-${i}.json`);
    writeFileSync(file, JSON.stringify(statements.slice(i, i + BATCH)));
    cf(["d1", "query", DATABASE, "--batch", `@${file}`]);
  }
}
