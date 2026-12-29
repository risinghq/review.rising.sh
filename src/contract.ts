// What the API takes and answers with. The Worker and the page both import this
// file, so it uses neither Worker nor browser types.

export const MAX_TEXT_CHARS = 4000;

export type Status = "machine" | "disputed" | "blurry" | "checked";

export const CHOICES = ["a", "b", "edit"] as const;
export type Choice = (typeof CHOICES)[number];

export interface User {
  id: string;
  name: string;
}

export interface Source {
  id: string;
  course: string;
  title: string;
  author: string;
  url: string;
  licence: string | null;
  published: number;
}

export interface SourceSummary extends Source {
  /** How many chunks wait for review. */
  open: number;
}

type ChapterLink = Pick<Source, "id" | "title">;

export interface Neighbours {
  previous: ChapterLink | null;
  next: ChapterLink | null;
}

export interface Chapter {
  source: Source;
  neighbours: Neighbours;
  chunks: ReadChunk[];
}

/** What reviews decide about a chunk. */
export interface Settled {
  status: Status;
  text: string;
  proposal: string | null;
}

export interface ReadChunk extends Settled {
  id: string;
  page: number;
  alt: string | null;
  width: number | null;
  height: number | null;
  mine: string | null;
}

// A chunk waits for review until it is checked, and again when someone sends a
// different text for it. `OPEN` in settlement.ts is the same rule in SQL.
export const isOpen = (chunk: Settled) => chunk.status !== "checked" || chunk.proposal !== null;
