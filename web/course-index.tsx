import "./course-index.css";

import { EmptyState } from "@risinghq/ui/solid/elements";
import { For, Show } from "solid-js";

import type { SourceSummary } from "../src/contract.ts";
import { chapterPath } from "./paths.ts";
import { SourceLink } from "./source-link.tsx";

export function CourseIndex(props: { sources: SourceSummary[] }) {
  const courses = () => [...Map.groupBy(props.sources, (source) => source.course)];
  return (
    <div class="course-index">
      <For each={courses()} fallback={<EmptyState title="Todavía no hay apuntes" />}>
        {([course, chapters]) => <Course course={course} chapters={chapters} />}
      </For>
    </div>
  );
}

function Course(props: { course: string; chapters: SourceSummary[] }) {
  const first = () => props.chapters[0]!;
  return (
    <section class="course">
      <h2>{props.course}</h2>
      <p class="muted">
        <SourceLink source={first()} />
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
