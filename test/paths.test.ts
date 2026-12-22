import { describe, expect, it } from "vitest";

import { chapterAt, chapterPath, chunkPath, movedTo } from "../web/paths.ts";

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
