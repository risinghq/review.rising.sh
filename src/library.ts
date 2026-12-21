import { OPEN } from "./review.ts";

export interface Source {
  id: string;
  course: string;
  title: string;
  author: string;
  url: string;
  licence: string | null;
  published: number;
}

export interface SourceCounts extends Source {
  total: number;
  checked: number;
  open: number;
  mine: number;
}

export interface ReadChunk {
  id: string;
  page: number;
  status: string;
  text: string;
  alt: string | null;
  proposal: string | null;
  width: number | null;
  height: number | null;
  mine: string | null;
}

const SOURCE = "s.id, s.course, s.title, s.author, s.url, s.licence, s.published";

export const library = (db: D1Database, userId: string) =>
  db
    .prepare(
      `SELECT ${SOURCE}, COUNT(c.id) AS total,
         COALESCE(SUM(c.status = 'checked'), 0) AS checked,
         COALESCE(SUM(${OPEN}), 0) AS open,
         COUNT(r.chunk_id) AS mine
       FROM sources s
       LEFT JOIN chunks c ON c.source = s.id
       LEFT JOIN reviews r ON r.chunk_id = c.id AND r.user_id = ?1
       GROUP BY s.id ORDER BY s.position`,
    )
    .bind(userId)
    .all<SourceCounts>()
    .then(({ results }) => results);

export const findSource = (db: D1Database, id: string) =>
  db.prepare(`SELECT ${SOURCE} FROM sources s WHERE s.id = ?1`).bind(id).first<Source>();

export const readChunks = (db: D1Database, source: string, userId: string) =>
  db
    .prepare(
      `SELECT c.id, c.page, c.status, c.text, c.alt, c.proposal, c.width, c.height, r.text AS mine
       FROM chunks c LEFT JOIN reviews r ON r.chunk_id = c.id AND r.user_id = ?2
       WHERE c.source = ?1 ORDER BY c.id`,
    )
    .bind(source, userId)
    .all<ReadChunk>()
    .then(({ results }) => results);
