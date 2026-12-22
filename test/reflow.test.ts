import { expect, test } from "vitest";

import { blocks, reflow, tableRows } from "../web/reflow.ts";

test("headings and quotes stand apart from the text around them", () => {
  expect(blocks('## Title\n\nthis means\n\n> "Two\n> Lagrangians"\n\nLet us')).toEqual([
    { kind: "heading", text: "Title" },
    { kind: "body", text: "this means" },
    { kind: "quote", text: '"Two Lagrangians"' },
    { kind: "body", text: "Let us" },
  ]);
});

test("a formula line that opens with > stays in its formula", () => {
  expect(blocks("so\n\n$$E\n> 0$$")).toEqual([{ kind: "body", text: "so$$E\n> 0$$" }]);
});

test("a table stands apart and a | inside a formula does not split its cell", () => {
  const table = "| $|v|$ | t (s) |\n| --- | --- |\n| 0.2 | 4.0 |";
  expect(blocks(`so\n\n${table}\n\nthen`)).toEqual([
    { kind: "body", text: "so" },
    { kind: "table", text: table },
    { kind: "body", text: "then" },
  ]);
  expect(tableRows(table)).toEqual([
    ["$|v|$", "t (s)"],
    ["0.2", "4.0"],
  ]);
});

test("a formula line that opens with | stays in its formula", () => {
  expect(blocks("$$|E|\n|F|$$")).toEqual([{ kind: "body", text: "$$|E|\n|F|$$" }]);
});

test("a line broken by the page width joins the next one", () => {
  expect(reflow("moving in 1  \ndimension $x$\nfor all time.\n\nNext paragraph")).toBe("moving in 1 dimension $x$ for all time.\n\nNext paragraph");
});

test("list items and table rows keep their lines", () => {
  const text = "Steps:\n- one\n- two\n(a) three\n1. four\n| a | b |";
  expect(reflow(text)).toBe(text);
});

test("a display formula keeps its source and loses the blank lines around it", () => {
  expect(reflow("force\n\n$$\\begin{aligned}\nF &= ma\n\\end{aligned}$$\n\nwhere")).toBe("force$$\\begin{aligned}\nF &= ma\n\\end{aligned}$$where");
});
