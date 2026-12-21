import { BOT_ID } from "../src/review.ts";
import type { Statement } from "./d1.ts";

const BOT = { id: BOT_ID, name: "Bot" };

export function botUser(now: number): Statement {
  return { sql: "INSERT OR IGNORE INTO users (id, name, created) VALUES (?1, ?2, ?3)", params: [BOT.id, BOT.name, now] };
}

// Marks a chunk `checked` with the bot's text and records its review. A chunk
// that people checked keeps their text. Correcting an earlier bot text clears
// `exported_status`, because the export only looks for a changed status.
export function botReview(id: string, text: string, now: number): Statement[] {
  return [
    {
      sql: `UPDATE chunks SET status = 'checked', text = ?2, proposal = NULLIF(proposal, ?2), exported_status = NULL
            WHERE id = ?1 AND (status != 'checked' OR (text != ?2 AND EXISTS (
              SELECT 1 FROM reviews r WHERE r.chunk_id = chunks.id AND r.user_id = ?3 AND r.text = chunks.text)))`,
      params: [id, text, BOT.id],
    },
    {
      sql: `INSERT INTO reviews (chunk_id, user_id, text, choice, created)
            SELECT id, ?3, ?2, 'edit', ?4 FROM chunks WHERE id = ?1 AND status = 'checked' AND text = ?2
            ON CONFLICT (chunk_id, user_id) DO UPDATE SET text = excluded.text, created = excluded.created
            WHERE reviews.text != excluded.text`,
      params: [id, text, BOT.id, now],
    },
  ];
}
