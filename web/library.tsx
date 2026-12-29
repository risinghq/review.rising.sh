import "./library.css";

import { EmptyState } from "@risinghq/ui/solid/elements";
import { createMemo, For, Show } from "solid-js";

import type { SourceSummary } from "../src/contract.ts";
import { getLibrary } from "./api.ts";
import { chapterPath } from "./paths.ts";
import { useTitle } from "./router.ts";

const byCourse = (sources: SourceSummary[]) => [...Map.groupBy(sources, (source) => source.course)];

export function Library() {
  const sources = createMemo(() => getLibrary());
  useTitle(() => "Apuntes");
  return (
    <>
      <header class="library-heading">
        <h1>Apuntes</h1>
        <p>Elige un capítulo para comparar la transcripción con el manuscrito y corregir errores.</p>
      </header>
      <For each={byCourse(sources())} fallback={<EmptyState title="Todavía no hay apuntes" />}>
        {([course, chapters]) => (
          <section class="course">
            <h2>{course}</h2>
            <p class="muted">
              <a href={chapters[0]!.url}>{chapters[0]!.author}</a>
              <Show when={chapters[0]!.licence}>{(licence) => <>, {licence()}</>}</Show>
            </p>
            <ol class="chapters">
              <For each={chapters}>{(chapter) => <Chapter chapter={chapter} />}</For>
            </ol>
          </section>
        )}
      </For>
    </>
  );
}

const note = (chapter: SourceSummary) =>
  [chapter.open ? `${chapter.open} por revisar` : "", chapter.published ? "" : "Solo con sesión"].filter(Boolean).join(" · ");

function Chapter(props: { chapter: SourceSummary }) {
  return (
    <li>
      <a href={chapterPath(props.chapter.id)}>
        <span>{props.chapter.title}</span>
        <Show when={note(props.chapter)}>{(text) => <span class="muted">{text()}</span>}</Show>
        <span aria-hidden="true">→</span>
      </a>
    </li>
  );
}
