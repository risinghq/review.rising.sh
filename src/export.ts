import type { Env } from "./env.ts";
import { type Call, github, openPullRequest } from "./github.ts";
import { sameText } from "./text.ts";

// A batch is opened when this many chunks changed status since the last export,
// or when every chunk is checked and some changed. One pull request carries at
// most BATCH_MAX files so the first import stays reviewable.
export const BATCH_MIN = 10;
export const BATCH_MAX = 200;

const PULL_BODY =
  "Machine and reviewed transcripts from https://review.rising.sh. Each file states its status and, once checked, its reviewers.";

interface Waiting {
  id: string;
  source: string;
  page: number;
  status: string;
  text: string;
  sharpness: number;
  agreement: number;
}

const quote = (value: string) => JSON.stringify(value);

// A blurry chunk publishes no text: the machine reading is not worth showing.
export function renderChunk(chunk: Waiting, reviewers: string[]): string {
  return [
    "---",
    `status: ${chunk.status}`,
    `source: ${quote(chunk.source)}`,
    `page: ${chunk.page}`,
    `sharpness: ${chunk.sharpness}`,
    `agreement: ${chunk.agreement}`,
    `reviewers: [${[...new Set(reviewers)].sort().map(quote).join(", ")}]`,
    "---",
    chunk.status === "blurry" ? "" : chunk.text.trim(),
    "",
  ].join("\n");
}

// A source whose licence is not settled stays on this site.
const PUBLISHED = "source IN (SELECT id FROM sources WHERE published = 1)";

async function waiting(db: D1Database): Promise<Waiting[]> {
  const { results } = await db
    .prepare(
      `SELECT id, source, page, status, text, sharpness, agreement FROM chunks
       WHERE exported_status IS NOT status AND ${PUBLISHED} ORDER BY source, page, id LIMIT ?1`,
    )
    .bind(BATCH_MAX)
    .all<Waiting>();
  return results;
}

async function unchecked(db: D1Database): Promise<number> {
  const row = await db
    .prepare(`SELECT COUNT(*) AS n FROM chunks WHERE status != 'checked' AND ${PUBLISHED}`)
    .first<{ n: number }>();
  return row?.n ?? 0;
}

// The reviewers credited are those whose own text equals the final one. The ids
// travel as one JSON value because D1 binds at most 100 parameters.
async function reviewersByChunk(db: D1Database, chunks: Waiting[]): Promise<Map<string, string[]>> {
  const checked = new Map(chunks.filter((c) => c.status === "checked").map((c) => [c.id, c.text]));
  const { results } = await db
    .prepare(
      `SELECT r.chunk_id AS chunk, u.name, r.text FROM reviews r JOIN users u ON u.id = r.user_id
       WHERE r.chunk_id IN (SELECT value FROM json_each(?1))`,
    )
    .bind(JSON.stringify([...checked.keys()]))
    .all<{ chunk: string; name: string; text: string }>();
  const names = new Map<string, string[]>();
  for (const { chunk, name, text } of results) {
    if (sameText(text, checked.get(chunk)!)) names.set(chunk, [...(names.get(chunk) ?? []), name]);
  }
  return names;
}

// The chunks the next pull request carries, each with the file it becomes.
export async function nextBatch(db: D1Database): Promise<(Waiting & { content: string })[]> {
  const chunks = await waiting(db);
  if (chunks.length === 0) return [];
  if (chunks.length < BATCH_MIN && (await unchecked(db)) > 0) return [];
  const reviewers = await reviewersByChunk(db, chunks);
  return chunks.map((c) => ({ ...c, content: renderChunk(c, reviewers.get(c.id) ?? []) }));
}

// A merged pull request delivered its chunks. One closed without merging did
// not, so its chunks wait for the next batch again.
async function settlePulls(db: D1Database, call: Call): Promise<void> {
  const { results } = await db
    .prepare("SELECT DISTINCT export_pull AS number FROM chunks WHERE export_pull IS NOT NULL")
    .all<{ number: number }>();
  for (const { number } of results) {
    const pull = await call(`/pulls/${number}`);
    if (pull.state === "open") continue;
    const change = pull.merged ? "export_pull = NULL" : "export_pull = NULL, exported_status = NULL";
    await db.prepare(`UPDATE chunks SET ${change} WHERE export_pull = ?1`).bind(number).run();
  }
}

// Runs from the cron trigger. Chunks are marked only after the pull request
// exists, and only if no review changed their text meanwhile.
export async function exportChanged(env: Env, now: number): Promise<number | null> {
  if (!env.GITHUB_TOKEN) return null;
  const call = github(env.GITHUB_TOKEN, env.TARGET_REPO);
  await settlePulls(env.DB, call);
  const chunks = await nextBatch(env.DB);
  if (chunks.length === 0) return null;
  const sources = [...new Set(chunks.map((c) => c.source))].join(", ");
  const number = await openPullRequest(call, env.TARGET_REPO, {
    title: `transcripts: update ${chunks.length} chunks of ${sources}`,
    body: PULL_BODY,
    base: env.TARGET_BASE,
    branch: `review/${new Date(now * 1000).toISOString().replace(/\D/g, "").slice(0, 14)}`,
    files: chunks.map((c) => ({ path: `${env.TARGET_DIR}/${c.id}.md`, content: c.content })),
  });
  const mark = env.DB.prepare("UPDATE chunks SET exported_status = ?2, export_pull = ?4 WHERE id = ?1 AND text = ?3");
  await env.DB.batch(chunks.map((c) => mark.bind(c.id, c.status, c.text, number)));
  return number;
}
