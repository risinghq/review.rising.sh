import { DatabaseSync } from "node:sqlite";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const MIGRATIONS = join(import.meta.dirname, "../migrations");

// The part of D1's API the Worker uses, over an in-memory SQLite with the real
// schema and one published source, `s`.
export function memoryD1(): D1Database {
  const sqlite = new DatabaseSync(":memory:");
  sqlite.exec("PRAGMA foreign_keys = ON");
  for (const file of readdirSync(MIGRATIONS).sort()) sqlite.exec(readFileSync(join(MIGRATIONS, file), "utf8"));
  sqlite.exec("INSERT INTO sources VALUES ('s', 'Curso', 'Tema', 'Autora', 'https://example.org', 'Apache 2.0', 1, 100)");
  const statement = (sql: string, args: unknown[] = []) => ({
    bind: (...values: unknown[]) => statement(sql, values),
    first: async () => (sqlite.prepare(sql).get(...(args as never[])) as never) ?? null,
    all: async () => ({ results: sqlite.prepare(sql).all(...(args as never[])) as never[] }),
    run: async () => void sqlite.prepare(sql).run(...(args as never[])),
  });
  return {
    prepare: (sql: string) => statement(sql),
    batch: async (all: { run(): Promise<void> }[]) => {
      for (const one of all) await one.run();
      return [];
    },
  } as unknown as D1Database;
}
