const DISPLAY_MATH = /\s*(\$\$[\s\S]+?\$\$)\s*/g;
// A line that starts a list item or a table row keeps its own line.
const LINE_BREAK = /(?<!\n)[ \t]*\n(?!\n|[ \t]*(?:[-*•|]|\d+[.)]|\([a-z\d]+\)))[ \t]*/g;

/** Joins the lines a transcript broke only because the page ran out of width. */
export const reflow = (text: string) =>
  text
    .replace(DISPLAY_MATH, "$1")
    .split(/(\$\$[\s\S]+?\$\$)/)
    .map((part) => (part.startsWith("$$") ? part : part.replace(LINE_BREAK, " ")))
    .join("");

export type Block = { kind: "heading" | "quote" | "table" | "body"; text: string };

// A quote starts a paragraph, so a formula line that opens with > is not one.
// A table has a --- row under its header, so a formula line that opens with | is not one.
const BLOCK = /^(#{1,6} .*|(?<![^\n]\n)> .*(?:\n>.*)*|\|.*\n\|(?:[ \t]*:?-+:?[ \t]*\|)+[ \t]*(?:\n\|.*)*)$/m;

// A | inside a formula does not end its cell.
const CELL = /(?:\$[^$\n]*\$|[^|])+/g;

/** The cells of a table block: its header first, then its rows. */
export function tableRows(table: string): string[][] {
  const [head = "", , ...rows] = table.split("\n");
  return [head, ...rows].map((row) => (row.trim().slice(1).match(CELL) ?? []).map((cell) => cell.trim()));
}

/** Splits a transcript into its headings, quotes and tables, and the text between them. */
export const blocks = (text: string): Block[] =>
  text.split(BLOCK).flatMap((part, index): Block[] => {
    const block = part.replace(/^\n+|\s+$/g, "");
    if (!block) return [];
    if (index % 2 === 0) return [{ kind: "body", text: reflow(block) }];
    if (block.startsWith("#")) return [{ kind: "heading", text: block.replace(/^#+ /, "") }];
    if (block.startsWith("|")) return [{ kind: "table", text: block }];
    return [{ kind: "quote", text: reflow(block.replace(/^> ?/gm, "")) }];
  });
