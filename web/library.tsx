import { LinkButton } from "@risinghq/ui/solid/button";
import { EmptyState } from "@risinghq/ui/solid/elements";
import { PageHeader } from "@risinghq/ui/solid/layout";
import { createMemo, For, Show } from "solid-js";

import { getLibrary, type SourceCounts } from "./api.ts";
import { useTitle } from "./router.ts";

const byCourse = (sources: SourceCounts[]) => [...Map.groupBy(sources, (source) => source.course)];

export function Library() {
  const sources = createMemo(() => getLibrary());
  useTitle(() => "Apuntes");
  const open = () => sources().reduce((sum, source) => sum + source.open, 0);
  return (
    <>
      <PageHeader
        title="Apuntes manuscritos"
        actions={
          <Show when={open()}>
            <LinkButton variant="primary" href="/revisar">
              Revisar {open()} {open() === 1 ? "pendiente" : "pendientes"}
            </LinkButton>
          </Show>
        }
      />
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

const note = (chapter: SourceCounts) =>
  [chapter.open ? `${chapter.open} por revisar` : "", chapter.published ? "" : "Solo con sesión"].filter(Boolean).join(" · ");

function Chapter(props: { chapter: SourceCounts }) {
  return (
    <li>
      <div class="scan cover">
        <Show when={props.chapter.cover}>
          {/* A signed-out reader gets no scan of a chapter that is not public yet. */}
          {(cover) => <img src={`/scan/${cover()}`} alt="" loading="lazy" decoding="async" onError={(event) => event.currentTarget.remove()} />}
        </Show>
      </div>
      <a href={`/leer/${props.chapter.id}`}>{props.chapter.title}</a>
      <Show when={note(props.chapter)}>{(text) => <p class="muted">{text()}</p>}</Show>
    </li>
  );
}
