import type { Env } from "./env.ts";
import { sameText } from "./text.ts";

// A batch is opened when this many chunks changed status since the last export,
// or when every chunk is checked and some changed. One pull request carries at
// most BATCH_MAX files so the first import stays reviewable.
export const BATCH_MIN = 10;
export const BATCH_MAX = 200;
const API = "https://api.github.com";

interface Waiting {
  id: string;
  source: string;
  page: number;
  status: string;
  text: string;
  sharpness: number;
  agreement: number;
}

export interface Exported {
  id: string;
  status: string;
  text: string;
  path: string;
  content: string;
}

const quote = (value: string) => JSON.stringify(value);

// The reviewers credited are those whose own text equals the final one. A
// blurry chunk publishes no text: the machine reading is not worth showing.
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

async function reviewers(db: D1Database, chunk: Waiting): Promise<string[]> {
  const { results } = await db
    .prepare("SELECT u.name, r.text FROM reviews r JOIN users u ON u.id = r.user_id WHERE r.chunk_id = ?1")
    .bind(chunk.id)
    .all<{ name: string; text: string }>();
  if (chunk.status !== "checked") return [];
  return results.filter((r) => sameText(r.text, chunk.text)).map((r) => r.name);
}

async function unchecked(db: D1Database): Promise<number> {
  const row = await db
    .prepare(`SELECT COUNT(*) AS n FROM chunks WHERE status != 'checked' AND ${PUBLISHED}`)
    .first<{ n: number }>();
  return row?.n ?? 0;
}

export async function nextBatch(db: D1Database, dir: string): Promise<Exported[]> {
  const chunks = await waiting(db);
  if (chunks.length === 0) return [];
  if (chunks.length < BATCH_MIN && (await unchecked(db)) > 0) return [];
  return Promise.all(
    chunks.map(async (chunk) => ({
      id: chunk.id,
      status: chunk.status,
      text: chunk.text,
      path: `${dir}/${chunk.id}.md`,
      content: renderChunk(chunk, await reviewers(db, chunk)),
    })),
  );
}

type Call = (path: string, init?: RequestInit) => Promise<any>;

function github(token: string, repo: string): Call {
  return async (path, init = {}) => {
    const url = path === "/graphql" ? `${API}/graphql` : `${API}/repos/${repo}${path}`;
    const response = await fetch(url, {
      ...init,
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${token}`,
        "User-Agent": "review.rising.sh",
        "X-GitHub-Api-Version": "2022-11-28",
        ...(init.body && { "Content-Type": "application/json" }),
      },
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) throw new Error(`GitHub ${init.method ?? "GET"} ${path}: ${response.status}`);
    if (response.status === 204) return null;
    const body = (await response.json()) as any;
    if (body.errors) throw new Error(`GitHub ${path}: ${body.errors[0]?.message}`);
    return body;
  };
}

const post = (body: unknown): RequestInit => ({ method: "POST", body: JSON.stringify(body) });

const base64 = (text: string) => btoa(String.fromCharCode(...new TextEncoder().encode(text)));

const COMMIT = `mutation($input: CreateCommitOnBranchInput!) {
  createCommitOnBranch(input: $input) { commit { oid } }
}`;

// Commit the batch to a new branch and open one pull request. Returns its number.
// The commit goes through GraphQL because GitHub signs those commits and the
// target branch requires verified signatures; the git-data API leaves them unsigned.
export async function openPullRequest(
  call: Call,
  repo: string,
  files: Exported[],
  base: string,
  branch: string,
): Promise<number> {
  const sources = [...new Set(files.map((f) => f.id.split("/")[0]))].join(", ");
  const title = `transcripts: update ${files.length} chunks of ${sources}`;
  const head = (await call(`/git/ref/heads/${base}`)).object.sha as string;
  await call("/git/refs", post({ ref: `refs/heads/${branch}`, sha: head }));
  try {
    await call(
      "/graphql",
      post({
        query: COMMIT,
        variables: {
          input: {
            branch: { repositoryNameWithOwner: repo, branchName: branch },
            message: { headline: title },
            expectedHeadOid: head,
            fileChanges: { additions: files.map((f) => ({ path: f.path, contents: base64(f.content) })) },
          },
        },
      }),
    );
    const pull = await call(
      "/pulls",
      post({
        title,
        head: branch,
        base,
        body: "Machine and reviewed transcripts from https://review.rising.sh. Each file states its status and, once checked, its reviewers.",
      }),
    );
    return pull.number;
  } catch (error) {
    // The next run opens a new branch, so this one would stay behind.
    await call(`/git/refs/heads/${branch}`, { method: "DELETE" }).catch((failure) => console.error(failure));
    throw error;
  }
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
  const files = await nextBatch(env.DB, env.TARGET_DIR);
  if (files.length === 0) return null;
  const branch = `review/${new Date(now * 1000).toISOString().replace(/\D/g, "").slice(0, 14)}`;
  const number = await openPullRequest(call, env.TARGET_REPO, files, env.TARGET_BASE, branch);
  const mark = env.DB.prepare("UPDATE chunks SET exported_status = ?2, export_pull = ?4 WHERE id = ?1 AND text = ?3");
  await env.DB.batch(files.map((f) => mark.bind(f.id, f.status, f.text, number)));
  return number;
}
