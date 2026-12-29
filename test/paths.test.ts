import { describe, expect, it } from "vitest";

import { chapterAt, chapterPath, chunkPath, movedTo, pageAt, pagePath, readerReturn, signInPath } from "../web/paths.ts";

describe("sign-in links", () => {
  it("keeps the correction and its fragment through sign-in", () => {
    const path = chunkPath("landi-01/p02-c03", true);
    const login = new URL(signInPath(path), "https://review.rising.sh");
    expect(login.pathname).toBe("/entrar");
    expect(readerReturn(login.searchParams.get("volver"))).toBe(path);
  });

  it.each([null, "/", "/entrar", "/auth/logout", "//example.org", "/leer/../auth/logout"])(
    "falls back to the library for %s", (path) => expect(readerReturn(path)).toBe("/"),
  );
});

describe("paths", () => {
  it("reads back the chapter it links", () => {
    expect(chapterAt(chapterPath("landi-01"))).toBe("landi-01");
    expect(chapterAt("/")).toBeUndefined();
    expect(chapterAt("/leer/landi-01/otro")).toBeUndefined();
  });

  it("links a chunk inside its chapter", () => {
    expect(chunkPath("landi-01/p02-c03")).toBe("/leer/landi-01#p02-c03");
    expect(chunkPath("landi-01/p02-c03", true)).toBe("/leer/landi-01?corregir#p02-c03");
  });

  it.each([
    ["/?chunk=landi-01/p02-c03", "/leer/landi-01?corregir#p02-c03"],
    ["/revisar?fuente=landi-01", "/leer/landi-01"],
    ["/revisar", "/"],
    ["/", undefined],
    ["/leer/landi-01?chunk=landi-01/p02-c03", undefined],
  ])("sends %s to %s", (old, now) => {
    expect(movedTo(new URL(old, "https://review.rising.sh"))).toBe(now);
  });
});

describe("reader pages", () => {
  const chunks = [{ id: "s/p02-c01", page: 2 }, { id: "s/p05-c04", page: 5 }];
  const base = "https://review.rising.sh";

  it("shares the actual page number even when pages are missing", () => {
    expect(pageAt(new URL(pagePath("s", 5), base), chunks)).toBe(5);
    expect(pageAt(new URL(pagePath("s", 3), base), chunks)).toBe(2);
    expect(pageAt(new URL(base), [])).toBeUndefined();
  });

  it("opens the page of a correction or an old page anchor", () => {
    expect(pageAt(new URL(chunkPath("s/p05-c04", true), base), chunks)).toBe(5);
    expect(pageAt(new URL("/leer/s#pagina-5", base), chunks)).toBe(5);
  });
});
