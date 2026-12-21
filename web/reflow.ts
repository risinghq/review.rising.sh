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
