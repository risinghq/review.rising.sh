import type { QueuedChunk, ReadChunk, Source, SourceCounts } from "../src/types.ts";

export type { QueuedChunk, ReadChunk, Source, SourceCounts };
export type User = { id: string; name: string };
export type Outcome = { status: string; text: string; proposal: string | null };

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, init).catch(() => {
    throw new ApiError(0, "No hay conexión. Inténtalo otra vez.");
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new ApiError(response.status, body.error ?? "Algo falló. Inténtalo otra vez.");
  return body;
}

export const getUser = () => call<{ user: User | null }>("/api/me").then(({ user }) => user);
export const getLibrary = () => call<{ sources: SourceCounts[] }>("/api/library").then(({ sources }) => sources);
export const getSource = (id: string) =>
  call<{ source: Source; chunks: ReadChunk[] }>(`/api/source?id=${encodeURIComponent(id)}`);

export function getNext(source: string | null, skipped: string[]) {
  const query = new URLSearchParams(skipped.map((id) => ["skip", id]));
  if (source) query.set("source", source);
  return call<{ chunk: QueuedChunk | null }>(`/api/next?${query}`).then(({ chunk }) => chunk);
}

export const sendReview = (chunk: string, text: string, choice: "a" | "b" | "edit") =>
  call<Outcome>("/api/review", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ chunk, text, choice }),
  });

export async function signOut() {
  await fetch("/auth/logout", { method: "POST" });
  location.reload();
}
