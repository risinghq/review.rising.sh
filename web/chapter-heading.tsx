import "./chapter-heading.css";

import { Show } from "solid-js";

import type { ReadChunk, Source } from "../src/contract.ts";
import { chunkPath } from "./paths.ts";
import { SourceLink } from "./source-link.tsx";

export function ChapterHeading(props: { source: Source; pending: ReadChunk[] }) {
  return (
    <header class="chapter-heading">
      <a class="interface-link" href="/">← {props.source.course}</a>
      <h1>{props.source.title}</h1>
      <SourceLink source={props.source} />
      <Show when={props.pending[0]}>
        {(first) => <a class="interface-link pending" href={chunkPath(first().id, true)}>{props.pending.length} por revisar →</a>}
      </Show>
    </header>
  );
}
