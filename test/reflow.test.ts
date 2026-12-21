import { expect, test } from "vitest";

import { reflow } from "../web/reflow.ts";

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
