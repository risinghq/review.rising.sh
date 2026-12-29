/** The page of a chapter. */
export const chapterPath = (source: string) => `/leer/${source}`;

/** The chapter a path shows, if it shows one. */
export const chapterAt = (path: string) => /^\/leer\/([^/]+)$/.exec(path)?.[1];

/** A chunk within its chapter, open for a correction when `edit` is set. */
export function chunkPath(chunk: string, edit = false) {
  const [source, id] = chunk.split("/");
  return `${chapterPath(source!)}${edit ? "?corregir" : ""}#${id}`;
}

/**
 * Where a link from before the current paths leads now. The published articles
 * link a passage as /?chunk=source/id, and review had its own page at /revisar.
 */
export function movedTo({ pathname, searchParams }: URL): string | undefined {
  if (pathname === "/revisar") {
    const source = searchParams.get("fuente");
    return source ? chapterPath(encodeURIComponent(source)) : "/";
  }
  const chunk = pathname === "/" ? searchParams.get("chunk") : null;
  return chunk ? chunkPath(chunk, true) : undefined;
}

export function pagePath(source: string, page: number) {
  return chapterPath(source) + "?pagina=" + page;
}

export function pageAt(location: URL, chunks: readonly { id: string; page: number }[]) {
  const fragment = location.hash.slice(1);
  const linked = chunks.find((chunk) => chunk.id.split("/")[1] === fragment);
  if (linked) return linked.page;

  const requested = Number(fragment.match(/^pagina-(\d+)$/)?.[1] ?? location.searchParams.get("pagina"));
  return chunks.find((chunk) => chunk.page === requested)?.page ?? chunks[0]?.page;
}
