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
