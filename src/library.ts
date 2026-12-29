import type { Neighbours, ReadChunk, Source, SourceSummary } from "./contract.ts";
import { OPEN } from "./settlement.ts";

const SOURCE = "s.id, s.course, s.title, s.author, s.url, s.licence, s.published";

export const library = (db: D1Database) =>
  db
    .prepare(
      `SELECT ${SOURCE},
              (SELECT COUNT(*) FROM chunks c WHERE c.source = s.id AND ${OPEN}) AS open
       FROM sources s ORDER BY s.position, s.id`,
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

export async function neighbours(db: D1Database, source: Source): Promise<Neighbours> {
  const { results } = await db.prepare(
    `SELECT id, title, 'previous' AS direction FROM (
       SELECT id, title FROM sources
       WHERE course = ?1 AND (position, id) < ((SELECT position FROM sources WHERE id = ?2), ?2)
       ORDER BY position DESC, id DESC LIMIT 1
     )
     UNION ALL
     SELECT id, title, 'next' AS direction FROM (
       SELECT id, title FROM sources
       WHERE course = ?1 AND (position, id) > ((SELECT position FROM sources WHERE id = ?2), ?2)
       ORDER BY position, id LIMIT 1
     )`,
  ).bind(source.course, source.id).all<{ id: string; title: string; direction: keyof Neighbours }>();

  const links: Neighbours = { previous: null, next: null };
  for (const { direction, id, title } of results) links[direction] = { id, title };
  return links;
}
