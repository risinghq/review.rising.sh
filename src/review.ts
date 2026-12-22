import { CHOICES, MAX_TEXT_CHARS, type Choice, type Settled } from "./contract.ts";
import { BOT_ID, settle } from "./settlement.ts";
import { sameText } from "./text.ts";

export type Refusal = "bad_choice" | "bad_text" | "no_chunk";
export type Submit = ({ ok: true } & Settled) | { ok: false; reason: Refusal };

export async function submit(
  db: D1Database,
  userId: string,
  chunkId: string,
  text: string,
  choice: string,
  now: number,
): Promise<Submit> {
  if (!isChoice(choice)) return { ok: false, reason: "bad_choice" };
  if (!text.trim() || text.length > MAX_TEXT_CHARS) return { ok: false, reason: "bad_text" };
  if (!(await storeReview(db, userId, chunkId, text, choice, now))) return { ok: false, reason: "no_chunk" };

  // Another review can settle the chunk between the read and the write. The
  // write then matches no row, and this review settles again on the new state.
  for (;;) {
    const chunk = await readSettled(db, chunkId);
    if (!chunk) return { ok: false, reason: "no_chunk" };
    const texts = await peopleTexts(db, chunkId);
    const next = settle(chunk, text, (wanted) => texts.filter((t) => sameText(t, wanted)).length);
    if (await writeSettled(db, chunkId, chunk, next)) return { ok: true, ...next };
  }
}

const isChoice = (choice: string): choice is Choice => (CHOICES as readonly string[]).includes(choice);

// Returns false when the chunk does not exist.
async function storeReview(db: D1Database, userId: string, chunkId: string, text: string, choice: Choice, now: number) {
  const stored = await db
    .prepare(
      `INSERT INTO reviews (chunk_id, user_id, text, choice, created)
       SELECT id, ?2, ?3, ?4, ?5 FROM chunks WHERE id = ?1
       ON CONFLICT (chunk_id, user_id) DO UPDATE SET text = excluded.text, choice = excluded.choice, created = excluded.created
       RETURNING chunk_id`,
    )
    .bind(chunkId, userId, text, choice, now)
    .first();
  return stored !== null;
}

function readSettled(db: D1Database, chunkId: string) {
  return db.prepare("SELECT status, text, proposal FROM chunks WHERE id = ?1").bind(chunkId).first<Settled>();
}

async function peopleTexts(db: D1Database, chunkId: string) {
  const { results } = await db
    .prepare("SELECT text FROM reviews WHERE chunk_id = ?1 AND user_id != ?2")
    .bind(chunkId, BOT_ID)
    .all<{ text: string }>();
  return results.map((review) => review.text);
}

// Returns false when the chunk no longer holds `from`. A new status or text
// clears `exported_status`, so the next export sends the chunk again.
async function writeSettled(db: D1Database, chunkId: string, from: Settled, to: Settled) {
  const contentChanged = to.status !== from.status || to.text !== from.text;
  if (!contentChanged && to.proposal === from.proposal) return true;
  const written = await db
    .prepare(
      `UPDATE chunks SET status = ?2, text = ?3, proposal = ?4,
         exported_status = CASE WHEN ?5 THEN NULL ELSE exported_status END
       WHERE id = ?1 AND status = ?6 AND text = ?7 AND proposal IS ?8
       RETURNING id`,
    )
    .bind(chunkId, to.status, to.text, to.proposal, contentChanged ? 1 : 0, from.status, from.text, from.proposal)
    .first();
  return written !== null;
}

export async function recentReviews(db: D1Database, userId: string, now: number): Promise<number> {
  const row = await db
    .prepare("SELECT COUNT(*) AS n FROM reviews WHERE user_id = ?1 AND created > ?2")
    .bind(userId, now - 60)
    .first<{ n: number }>();
  return row?.n ?? 0;
}
