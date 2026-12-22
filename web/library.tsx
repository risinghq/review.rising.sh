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
      <h1 class="visually-hidden">Apuntes</h1>
      <For each={byCourse(sources())} fallback={<EmptyState title="Todavía no hay apuntes" />}>
        {([course, chapters]) => (
          <section class="course">
            <h2>{course}</h2>
            <p class="muted">
              <a href={chapters[0]!.url}>{chapters[0]!.author}</a>
              <Show when={chapters[0]!.licence}>{(licence) => <>, {licence()}</>}</Show>
            </p>
            <ul class="chapters">
              <For each={chapters}>{(chapter) => <Chapter chapter={chapter} />}</For>
            </ul>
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
      <div class="scan cover">
        <Show when={props.chapter.cover}>
          {/* A signed-out reader gets no scan of a chapter that is not public yet. */}
          {(cover) => <img src={`/scan/${cover()}`} alt="" loading="lazy" decoding="async" onError={(event) => event.currentTarget.remove()} />}
        </Show>
      </div>
      <a href={chapterPath(props.chapter.id)}>{props.chapter.title}</a>
      <Show when={note(props.chapter)}>{(text) => <p class="muted">{text()}</p>}</Show>
    </li>
  );
}
