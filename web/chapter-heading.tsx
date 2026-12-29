import "./chapter-heading.css";

import { Show } from "solid-js";

import type { ReadChunk, Source } from "../src/contract.ts";
import { chunkPath } from "./paths.ts";

export function ChapterHeading(props: { source: Source; pending: ReadChunk[] }) {
  return (
    <header class="chapter-heading">
      <a href="/">← {props.source.course}</a>
      <h1>{props.source.title}</h1>
      <a class="muted" href={props.source.url}>{props.source.author}</a>
      <Show when={props.pending[0]}>
        {(first) => <a class="pending" href={chunkPath(first().id, true)}>{props.pending.length} por revisar →</a>}
      </Show>
    </header>
  );
}
