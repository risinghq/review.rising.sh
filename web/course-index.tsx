import "./course-index.css";

import { For, Show } from "solid-js";

import type { SourceSummary } from "../src/contract.ts";
import { chapterPath } from "./paths.ts";

export function CourseIndex(props: { course: string; chapters: SourceSummary[] }) {
  const first = () => props.chapters[0]!;
  return (
    <section class="course">
      <h2>{props.course}</h2>
      <p class="muted">
        <a href={first().url}>{first().author}</a>
        <Show when={first().licence}>{(licence) => <>, {licence()}</>}</Show>
      </p>
      <ol class="chapters">
        <For each={props.chapters}>{(chapter) => <Chapter chapter={chapter} />}</For>
      </ol>
    </section>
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
