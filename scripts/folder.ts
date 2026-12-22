// The folder a script takes: `bun scripts/NAME.ts DIR/<source> [--dry-run]`.
import { readdirSync } from "node:fs";
import { basename, resolve } from "node:path";

export function folderArgument() {
  const args: string[] = process.argv.slice(2);
  const path = args.find((arg) => !arg.startsWith("--"));
  if (!path) throw new Error("name the folder of a source");
  const dir = resolve(path);
  return { dir, source: basename(dir), dry: args.includes("--dry-run") };
}

// The names, without extension, of the pXX-cYY.md files in `dir`, in reading order.
export function chunkNames(dir: string): string[] {
  const names = readdirSync(dir).filter((file) => /^p\d+-c\d+\.md$/.test(file)).map((file) => file.slice(0, -3)).sort();
  if (names.length === 0) throw new Error(`no chunks in ${dir}`);
  return names;
}
