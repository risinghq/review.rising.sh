import { sameText } from "./text.ts";

export const MAX_TEXT_CHARS = 4000;
export const AGREEING_REVIEWS = 2;
// The scripted account of scripts/bot.ts. Its text does not count as a person's.
export const BOT_ID = "bot";

export interface QueuedChunk {
  id: string;
  source: string;
  page: number;
  status: string;
  text: string;
  alt: string | null;
  width: number | null;
  height: number | null;
}

// A chunk waits for review until it is checked, and again when someone sends a
// different text for it.
export const OPEN = "(c.status != 'checked' OR c.proposal IS NOT NULL)";

// Disputed first, then blurry, then proposals, then the agreeing chunks. Within
// a group the chunk with most reviews comes first, so it settles sooner. The
// rest follow the page order, so a reviewer reads the notes in sequence.
export const nextChunk = (db: D1Database, userId: string, source: string | null, skipped: string[]) =>
  db
    .prepare(
      `SELECT c.id, c.source, c.page, c.status, c.text, COALESCE(c.proposal, c.alt) AS alt, c.width, c.height FROM chunks c
       WHERE ${OPEN}
         AND (?2 IS NULL OR c.source = ?2)
         AND c.id NOT IN (SELECT value FROM json_each(?3))
         AND NOT EXISTS (SELECT 1 FROM reviews r WHERE r.chunk_id = c.id AND r.user_id = ?1)
       ORDER BY CASE c.status WHEN 'disputed' THEN 0 WHEN 'blurry' THEN 1 WHEN 'checked' THEN 2 ELSE 3 END,
                (SELECT COUNT(*) FROM reviews r WHERE r.chunk_id = c.id) DESC,
                c.id
       LIMIT 1`,
    )
    .bind(userId, source, JSON.stringify(skipped))
    .first<QueuedChunk>();

export type Submit = { ok: true; status: string; text: string; proposal: string | null } | { ok: false; reason: string };

// Stores the review and settles the chunk. Two people with the same text check
// it. A checked chunk stays open: a different text waits as its proposal, and
// replaces the text once more people support it than support the current one.
export async function submit(
  db: D1Database,
  userId: string,
  chunkId: string,
  text: string,
  choice: string,
  now: number,
): Promise<Submit> {
  if (!["a", "b", "edit"].includes(choice)) return { ok: false, reason: "bad_choice" };
  if (!text.trim() || text.length > MAX_TEXT_CHARS) return { ok: false, reason: "bad_text" };
  const chunk = await db
    .prepare("SELECT status, text, proposal FROM chunks WHERE id = ?1")
    .bind(chunkId)
    .first<{ status: string; text: string; proposal: string | null }>();
  if (!chunk) return { ok: false, reason: "no_chunk" };
  await db
    .prepare(
      `INSERT INTO reviews (chunk_id, user_id, text, choice, created) VALUES (?1, ?2, ?3, ?4, ?5)
       ON CONFLICT (chunk_id, user_id) DO UPDATE SET text = ?3, choice = ?4, created = ?5`,
    )
    .bind(chunkId, userId, text, choice, now)
    .run();
  const { results } = await db
    .prepare("SELECT text FROM reviews WHERE chunk_id = ?1 AND user_id != ?2")
    .bind(chunkId, BOT_ID)
    .all<{ text: string }>();
  const supporters = (wanted: string) => results.filter((r) => sameText(r.text, wanted)).length;

  const next = settle(chunk, text, supporters);
  const changed = next.status !== chunk.status || next.text !== chunk.text;
  if (changed || next.proposal !== chunk.proposal)
    await db
      .prepare(
        `UPDATE chunks SET status = ?2, text = ?3, proposal = ?4,
           exported_status = CASE WHEN ?5 THEN NULL ELSE exported_status END WHERE id = ?1`,
      )
      .bind(chunkId, next.status, next.text, next.proposal, changed ? 1 : 0)
      .run();
  return { ok: true, ...next };
}

interface Settled {
  status: string;
  text: string;
  proposal: string | null;
}

function settle(chunk: Settled, text: string, supporters: (text: string) => number): Settled {
  const { status, proposal } = chunk;
  if (status !== "checked")
    return supporters(text) >= AGREEING_REVIEWS ? { status: "checked", text, proposal: null } : { status, text: chunk.text, proposal };
  const current = supporters(chunk.text);
  if (sameText(text, chunk.text))
    return { status, text: chunk.text, proposal: current >= AGREEING_REVIEWS ? null : proposal };
  return supporters(text) >= Math.max(AGREEING_REVIEWS, current + 1)
    ? { status, text, proposal: null }
    : { status, text: chunk.text, proposal: text };
}

export async function recentReviews(db: D1Database, userId: string, now: number): Promise<number> {
  const row = await db
    .prepare("SELECT COUNT(*) AS n FROM reviews WHERE user_id = ?1 AND created > ?2")
    .bind(userId, now - 60)
    .first<{ n: number }>();
  return row?.n ?? 0;
}
