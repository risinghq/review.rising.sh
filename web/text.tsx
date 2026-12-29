import "./text.css";

import katex from "katex";
import { createEffect, createMemo, createSignal, For, Show } from "solid-js";

import type { Piece } from "./diff.ts";
import { type Block, blocks, tableRows } from "./reflow.ts";

const MATH = /(\$\$[\s\S]+?\$\$|\$[^$]+\$)/;
const EMPHASIS = /(\*\*[^*\n]+\*\*|(?<![\w*])\*[^*\n]+\*(?![\w*])|(?<!\w)_[^_\n]+_(?!\w))/;

function toHtml(formula: string): string | null {
  try {
    return katex.renderToString(formula.replace(/^\$\$?|\$\$?$/g, ""), { displayMode: formula.startsWith("$$") });
  } catch {
    return null;
  }
}

function Prose(props: { text: string }) {
  return (
    <For each={props.text.split(EMPHASIS).filter(Boolean)}>
      {(part) => {
        if (!EMPHASIS.test(part)) return <span>{part}</span>;
        return part.startsWith("**") ? <strong>{part.slice(2, -2)}</strong> : <em>{part.slice(1, -1)}</em>;
      }}
    </For>
  );
}

function Inline(props: { text: string }) {
  return (
    <For each={props.text.split(MATH).filter(Boolean)}>
      {(part) => {
        if (!MATH.test(part)) return <Prose text={part} />;
        const html = toHtml(part);
        return html ? (
          <span innerHTML={html} />
        ) : (
          <code class="bad-math" title="LaTeX no válido">
            {part}
          </code>
        );
      }}
    </For>
  );
}

/** Lets the keyboard scroll the formulas that are wider than their column. */
function watchOverflow(root: HTMLElement) {
  const observer = new ResizeObserver(() => {
    for (const part of root.querySelectorAll<HTMLElement>(".katex-display, .transcript-body"))
      if (part.scrollWidth > part.clientWidth) part.tabIndex = 0;
      else part.removeAttribute("tabindex");
  });
  observer.observe(root);
  return () => observer.disconnect();
}

function Table(props: { text: string }) {
  const rows = createMemo(() => tableRows(props.text));
  return (
    <table class="transcript-table">
      <thead>
        <tr>
          <For each={rows()[0]}>
            {(cell) => (
              <th scope="col">
                <Inline text={cell} />
              </th>
            )}
          </For>
        </tr>
      </thead>
      <tbody>
        <For each={rows().slice(1)}>
          {(row) => (
            <tr>
              <For each={row}>
                {(cell) => (
                  <td>
                    <Inline text={cell} />
                  </td>
                )}
              </For>
            </tr>
          )}
        </For>
      </tbody>
    </table>
  );
}

function TextBlock(props: Block) {
  if (props.kind === "heading")
    return (
      <p class="transcript-heading">
        <Inline text={props.text} />
      </p>
    );
  if (props.kind === "quote")
    return (
      <blockquote class="transcript-body transcript-quote">
        <Inline text={props.text} />
      </blockquote>
    );
  if (props.kind === "table")
    return (
      <div class="transcript-body">
        <Table text={props.text} />
      </div>
    );
  return (
    <div class="transcript-body">
      <Inline text={props.text} />
    </div>
  );
}

/**
 * A transcript with its headings, quotes, tables, emphasis and formulas typeset.
 * Lists keep their characters, and a formula KaTeX rejects shows as written.
 */
export function Transcript(props: { text: string }) {
  const parts = createMemo(() => blocks(props.text));
  const [root, setRoot] = createSignal<HTMLElement>();
  createEffect(root, (element) => (element ? watchOverflow(element) : undefined));
  return (
    <div class="transcript" ref={setRoot}>
      <For each={parts()}>{(block) => <TextBlock kind={block.kind} text={block.text} />}</For>
    </div>
  );
}

/** A transcript as written, with the words another reading lacks marked. */
export function MarkedSource(props: { pieces: Piece[] }) {
  return (
    <pre class="source">
      <For each={props.pieces}>
        {(piece) => (
          <Show when={piece.changed} fallback={piece.text}>
            <mark>{piece.text}</mark>
          </Show>
        )}
      </For>
    </pre>
  );
}
