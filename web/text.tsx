import katex from "katex";
import { createEffect, createMemo, createSignal, For, Show } from "solid-js";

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

type Piece = { text: string; changed: boolean };

function push(pieces: Piece[], text: string, changed: boolean) {
  const last = pieces.at(-1);
  if (last?.changed === changed) last.text += text;
  else pieces.push({ text, changed });
}

/** Marks in each text the words the other one lacks. */
export function wordDiff(left: string, right: string): [Piece[], Piece[]] {
  const a = left.split(/(\s+)/);
  const b = right.split(/(\s+)/);
  const common = Array.from({ length: a.length + 1 }, () => new Uint16Array(b.length + 1));
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--)
      common[i]![j] = a[i] === b[j] ? common[i + 1]![j + 1]! + 1 : Math.max(common[i + 1]![j]!, common[i]![j + 1]!);
  const pieces: [Piece[], Piece[]] = [[], []];
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      push(pieces[0], a[i++]!, false);
      push(pieces[1], b[j++]!, false);
    } else if (j >= b.length || (i < a.length && common[i + 1]![j]! >= common[i]![j + 1]!)) push(pieces[0], a[i++]!, true);
    else push(pieces[1], b[j++]!, true);
  }
  return pieces;
}

export function Source(props: { pieces: Piece[] }) {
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
