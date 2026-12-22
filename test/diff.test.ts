import { describe, expect, it } from "vitest";

import { type Piece, wordDiff } from "../web/diff.ts";

const whole = (pieces: Piece[]) => pieces.map((piece) => piece.text).join("");
const marked = (pieces: Piece[]) =>
  pieces
    .filter((piece) => piece.changed)
    .map((piece) => piece.text.trim())
    .filter(Boolean);

describe("wordDiff", () => {
  it.each([
    { name: "a replaced word", left: "la masa m cae", right: "la masa n cae", marks: [["m"], ["n"]] },
    { name: "a missing word", left: "la masa cae", right: "la cae", marks: [["masa"], []] },
    { name: "nothing in equal texts", left: "la masa", right: "la masa", marks: [[], []] },
    { name: "every word against an empty text", left: "", right: "masa", marks: [[], ["masa"]] },
  ])("marks $name and keeps both texts whole", ({ left, right, marks }) => {
    const pieces = wordDiff(left, right);
    expect(pieces.map(whole)).toEqual([left, right]);
    expect(pieces.map(marked)).toEqual(marks);
  });
});
