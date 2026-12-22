import type { ReadChunk, Source, SourceSummary } from "./contract.ts";
import { OPEN } from "./settlement.ts";

const SOURCE = "s.id, s.course, s.title, s.author, s.url, s.licence, s.published";

export const library = (db: D1Database) =>
  db
    .prepare(
      `SELECT ${SOURCE}, COALESCE(SUM(${OPEN}), 0) AS open, MIN(c.id) AS cover
       FROM sources s LEFT JOIN chunks c ON c.source = s.id
       GROUP BY s.id ORDER BY s.position`,
    )
    .all<SourceSummary>()
    .then(({ results }) => results);

export const findSource = (db: D1Database, id: string) =>
  db.prepare(`SELECT ${SOURCE} FROM sources s WHERE s.id = ?1`).bind(id).first<Source>();

export const readChunks = (db: D1Database, source: string, userId: string) =>
  db
    .prepare(
      `SELECT c.id, c.page, c.status, c.text, c.alt, c.proposal, c.width, c.height, r.text AS mine
       FROM chunks c LEFT JOIN reviews r ON r.chunk_id = c.id AND r.user_id = ?2
       WHERE c.source = ?1 ORDER BY c.page, c.id`,
    )
    .bind(source, userId)
    .all<ReadChunk>()
    .then(({ results }) => results);
