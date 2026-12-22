import type { Choice, ReadChunk, Settled, Source, SourceSummary, User } from "../src/contract.ts";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

const UNKNOWN_ERROR = "Algo falló. Inténtalo otra vez.";

/** What to tell a person about a failed call. */
export const errorMessage = (cause: unknown) => (cause instanceof ApiError ? cause.message : UNKNOWN_ERROR);

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, init).catch(() => {
    throw new ApiError(0, "No hay conexión. Inténtalo otra vez.");
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new ApiError(response.status, body.error ?? UNKNOWN_ERROR);
  return body;
}

export const getUser = () => call<{ user: User | null }>("/api/me").then(({ user }) => user);
export const getLibrary = () => call<{ sources: SourceSummary[] }>("/api/library").then(({ sources }) => sources);
export const getSource = (id: string) =>
  call<{ source: Source; chunks: ReadChunk[] }>(`/api/source?id=${encodeURIComponent(id)}`);

export const sendReview = (chunk: string, text: string, choice: Choice) =>
  call<Settled>("/api/review", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ chunk, text, choice }),
  });

export const signOut = () => call<unknown>("/auth/logout", { method: "POST" });
