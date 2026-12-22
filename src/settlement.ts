import { sameText } from "./text.ts";

// Every rule that decides a chunk's status and text lives here: `settle` for
// people and `botReview` for the scripted account. ARCHITECTURE.md draws the
// states.

const AGREEING_REVIEWS = 2;

export const BOT_ID = "bot";

// A chunk waits for review until it is checked, and again when someone sends a
// different text for it.
export const OPEN = "(c.status != 'checked' OR c.proposal IS NOT NULL)";

export interface Settled {
  status: string;
  text: string;
  proposal: string | null;
}

// Settles a chunk after a person sent `text`. `supporters` counts the people
// whose latest review has a given text, this one included. Two people with the
// same text check the chunk. A checked chunk stays open: a different text waits
// as its proposal, and replaces the text once more people support it.
export function settle(chunk: Settled, text: string, supporters: (text: string) => number): Settled {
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

export interface Statement {
  sql: string;
  params: (string | number | null)[];
}

export function botUser(now: number): Statement {
  return { sql: "INSERT OR IGNORE INTO users (id, name, created) VALUES (?1, 'Bot', ?2)", params: [BOT_ID, now] };
}

// Checks a chunk with the bot's text and records its review. The bot only
// settles chunks that no person has reviewed, so it never overrides one.
// Correcting an earlier bot text clears `exported_status`, because the export
// only looks for a changed status.
export function botReview(chunkId: string, text: string, now: number): Statement[] {
  return [
    {
      sql: `UPDATE chunks SET status = 'checked', text = ?2, exported_status = NULL
            WHERE id = ?1 AND (status != 'checked' OR text != ?2)
              AND NOT EXISTS (SELECT 1 FROM reviews r WHERE r.chunk_id = chunks.id AND r.user_id != ?3)`,
      params: [chunkId, text, BOT_ID],
    },
    {
      sql: `INSERT INTO reviews (chunk_id, user_id, text, choice, created)
            SELECT id, ?3, ?2, 'edit', ?4 FROM chunks WHERE id = ?1 AND status = 'checked' AND text = ?2
            ON CONFLICT (chunk_id, user_id) DO UPDATE SET text = excluded.text, created = excluded.created
            WHERE reviews.text != excluded.text`,
      params: [chunkId, text, BOT_ID, now],
    },
  ];
}
