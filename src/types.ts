// What the API answers with. The page's client imports these, so they stay free
// of the Worker's own types.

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
  /** The first chunk, whose scan stands for the source. */
  cover: string | null;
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
