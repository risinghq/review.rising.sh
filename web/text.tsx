import katex from "katex";
import { createEffect, createMemo, createSignal, For, Show } from "solid-js";

import type { Piece } from "./diff.ts";
import { reflow } from "./reflow.ts";

const HEADING = /^(#{1,6} .*)$/m;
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

/**
 * A transcript with its headings, emphasis and formulas typeset. Lists and
 * tables keep their characters, and a formula KaTeX rejects shows as written.
 */
export function Transcript(props: { text: string }) {
  const blocks = createMemo(() =>
    props.text
      .split(HEADING)
      .map((block) => block.replace(/^\n+|\s+$/g, ""))
      .filter(Boolean),
  );
  const [root, setRoot] = createSignal<HTMLElement>();
  createEffect(root, (element) => (element ? watchOverflow(element) : undefined));
  return (
    <div class="transcript" ref={setRoot}>
      <For each={blocks()}>
        {(block) =>
          HEADING.test(block) && !block.includes("\n") ? (
            <p class="transcript-heading">
              <Inline text={block.replace(/^#+ /, "")} />
            </p>
          ) : (
            <div class="transcript-body">
              <Inline text={reflow(block)} />
            </div>
          )
        }
      </For>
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
