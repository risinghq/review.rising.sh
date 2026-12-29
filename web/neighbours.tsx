import "./neighbours.css";

import { Show } from "solid-js";

import type { Neighbours as ChapterLinks } from "../src/contract.ts";
import { chapterPath } from "./paths.ts";

export function Neighbours(props: { links: ChapterLinks }) {
  return (
    <nav class="neighbours" aria-label="Capítulos">
      <Show when={props.links?.previous}>
        {(source) => (
          <a class="interface-link" href={chapterPath(source().id)}>
            <span>Anterior</span>
            {source().title}
          </a>
        )}
      </Show>
      <Show when={props.links?.next}>
        {(source) => (
          <a class="interface-link next" href={chapterPath(source().id)}>
            <span>Siguiente</span>
            {source().title}
          </a>
        )}
      </Show>
    </nav>
  );
}
