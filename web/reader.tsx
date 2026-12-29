import "katex/dist/katex.min.css";

import { SegmentedControl } from "@risinghq/ui/solid/choice";
import { EmptyState } from "@risinghq/ui/solid/elements";
import { PageHeader } from "@risinghq/ui/solid/layout";
import { Select } from "@risinghq/ui/solid/select";
import { createMemo, createSignal, Errored, For, Loading, onSettled, Show } from "solid-js";

import { isOpen, type ReadChunk, type Source, type User } from "../src/contract.ts";
import { getLibrary } from "./api.ts";
import { Chunk, isPending } from "./chunk.tsx";
import { chapterPath } from "./paths.ts";
import { useTitle } from "./router.ts";

type Filter = "all" | "open" | "checked";

const ids = (chunks: ReadChunk[]) => new Set(chunks.map((chunk) => chunk.id));

/** A chapter: its scans and their texts, page by page. */
export function Reader(props: { chapter: { source: Source; chunks: ReadChunk[] }; user: User | null }) {
  const data = () => props.chapter;
  useTitle(() => data().source.title);

  const [chunks, setChunks] = createSignal(() => data().chunks);
  const [filter, setFilter] = createSignal<Filter>(() => (data(), "all" as const));
  // The filter applies when it is picked, so a chunk stays on the page after its own correction.
  const [shown, setShown] = createSignal(() => ids(data().chunks));

  const pages = createMemo(() => [
    ...Map.groupBy(
      chunks().filter((chunk) => shown().has(chunk.id)),
      (chunk) => chunk.page,
    ),
  ]);
  const pending = createMemo(() => chunks().filter((chunk) => isPending(chunk, props.user)).length);
  const filters = createMemo((): { value: Filter; label: string }[] => [
    { value: "all", label: "Todo" },
    { value: "open", label: pending() ? `Por revisar ${pending()}` : "Por revisar" },
    { value: "checked", label: "Revisado" },
  ]);

  const matches = (chunk: ReadChunk, value: Filter) => {
    if (value === "all") return true;
    return value === "open" ? isPending(chunk, props.user) : !isOpen(chunk);
  };
  const pick = (value: Filter) => {
    setFilter(value);
    setShown(ids(chunks().filter((chunk) => matches(chunk, value))));
  };
  const replace = (changed: ReadChunk) =>
    setChunks((old) => old.map((chunk) => (chunk.id === changed.id ? changed : chunk)));

  return (
    <>
      <PageHeader
        title={data().source.title}
        description={
          <>
            {data().source.course}, de <a href={data().source.url}>{data().source.author}</a>
          </>
        }
      />
      <div class="reader-bar">
        <SegmentedControl
          aria-label="Mostrar"
          options={filters()}
          value={filter()}
          onValueChange={(value) => pick((value as Filter | null) ?? "all")}
        />
        <Select
          aria-label="Ir a la página"
          placeholder="Ir a la página"
          options={pages().map(([page]) => ({ value: String(page), label: `Página ${page}` }))}
          value={null}
          onValueChange={(page) => document.getElementById(`pagina-${page}`)?.scrollIntoView()}
        />
      </div>
      <For
        each={pages()}
        keyed={([page]) => page}
        fallback={
          <EmptyState
            title={filter() === "open" ? "No queda nada pendiente" : "Aún no hay fragmentos revisados"}
            description={filter() === "open" ? undefined : "Un fragmento queda revisado cuando dos personas coinciden."}
          />
        }
      >
        {(entry) => (
          <section class="sheet" id={`pagina-${entry()[0]}`}>
            <h2>Página {entry()[0]}</h2>
            <For each={entry()[1]} keyed={(chunk) => chunk.id}>
              {(chunk) => <Chunk chunk={chunk()} user={props.user} onChange={replace} />}
            </For>
          </section>
        )}
      </For>
      {/* The chapter reads the same without its neighbours, so it neither waits for them nor fails with them. */}
      <Errored fallback={null}>
        <Loading>
          <Neighbours id={data().source.id} />
        </Loading>
      </Errored>
      <ScrollToHash />
    </>
  );
}

/** The browser looks for the hash before the chunks arrive, so the reader looks again. */
function ScrollToHash() {
  onSettled(() => {
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
  });
  return null;
}

function Neighbours(props: { id: string }) {
  const sources = createMemo(() => getLibrary());
  const at = (step: number) => {
    const index = sources().findIndex((source) => source.id === props.id);
    const other = sources()[index + step];
    return other?.course === sources()[index]?.course ? other : undefined;
  };
  return (
    <nav class="neighbours" aria-label="Capítulos">
      <Show when={at(-1)}>
        {(source) => (
          <a href={chapterPath(source().id)}>
            <span>Anterior</span>
            {source().title}
          </a>
        )}
      </Show>
      <Show when={at(1)}>
        {(source) => (
          <a class="next" href={chapterPath(source().id)}>
            <span>Siguiente</span>
            {source().title}
          </a>
        )}
      </Show>
    </nav>
  );
}
