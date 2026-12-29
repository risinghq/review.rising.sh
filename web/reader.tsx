import "katex/dist/katex.min.css";
import "./reader.css";

import { Button } from "@risinghq/ui/solid/button";
import { SegmentedControl } from "@risinghq/ui/solid/choice";
import { EmptyState } from "@risinghq/ui/solid/elements";
import { createEffect, createMemo, createSignal, Errored, For, Loading, Show } from "solid-js";

import type { ReadChunk, Source, User } from "../src/contract.ts";
import { getLibrary } from "./api.ts";
import { Chunk, isPending } from "./chunk.tsx";
import { chapterPath, chunkPath, pageAt, pagePath } from "./paths.ts";
import { navigate, url, useTitle } from "./router.ts";

const views = [
  { value: "both", label: "Comparar" },
  { value: "scan", label: "Original" },
  { value: "text", label: "Texto" },
];

export function Reader(props: { chapter: { source: Source; chunks: ReadChunk[] }; user: User | null }) {
  const source = () => props.chapter.source;
  const [chunks, setChunks] = createSignal(() => props.chapter.chunks);
  const [view, setView] = createSignal("both");
  const pages = () => [...new Set(props.chapter.chunks.map((chunk) => chunk.page))];
  const page = () => pageAt(url(), props.chapter.chunks);
  const pending = createMemo(() => chunks().filter((chunk) => isPending(chunk, props.user)));
  useTitle(() => source().title);

  const replace = (changed: ReadChunk) =>
    setChunks((old) => old.map((chunk) => (chunk.id === changed.id ? changed : chunk)));

  createEffect(() => url().hash, (hash) => {
    if (!hash) return;
    setView("both");
    const frame = requestAnimationFrame(() => document.getElementById(hash.slice(1))?.scrollIntoView());
    return () => cancelAnimationFrame(frame);
  });

  return (
    <>
      <header class="chapter-heading">
        <a href="/">← {source().course}</a>
        <h1>{source().title}</h1>
        <a class="muted" href={source().url}>{source().author}</a>
        <Show when={pending()[0]}>
          {(first) => <a class="pending" href={chunkPath(first().id, true)}>{pending().length} por revisar →</a>}
        </Show>
      </header>
      <Show when={page()} fallback={<EmptyState title="Este capítulo aún no tiene páginas" />}>
        <div class="reader-bar">
          <Pager pages={pages()} page={page()!} source={source().id} />
          <SegmentedControl aria-label="Vista" options={views} value={view()} onValueChange={(value) => setView(value ?? "both")} />
        </div>
        <section class="sheet" data-view={view()} id={`pagina-${page()}`} aria-label={`Página ${page()}`}>
          <div class="column-headings" aria-hidden="true"><span>Manuscrito original</span><span>Transcripción</span></div>
          <For each={chunks().filter((chunk) => chunk.page === page())} keyed={(chunk) => chunk.id}>
            {(chunk) => <Chunk chunk={chunk()} user={props.user} onChange={replace} />}
          </For>
        </section>
      </Show>
      <Errored fallback={null}>
        <Loading>
          <Neighbours id={source().id} />
        </Loading>
      </Errored>
    </>
  );
}

function Pager(props: { pages: number[]; page: number; source: string }) {
  const index = () => props.pages.indexOf(props.page);
  const go = (page: number | undefined) => {
    if (page === undefined || page === props.page) return;
    navigate(pagePath(props.source, page));
  };

  return (
    <nav class="pager" aria-label="Páginas">
      <Button variant="ghost" aria-label="Página anterior" focusableWhenDisabled disabled={index() === 0} onClick={() => go(props.pages[index() - 1])}>←</Button>
      <select aria-label="Ir a la página" onChange={(event) => go(Number(event.currentTarget.value))}>
        <For each={props.pages}>
          {(number) => <option value={number} selected={number === props.page}>Página {number}</option>}
        </For>
      </select>
      <span class="muted" aria-live="polite">{index() + 1} / {props.pages.length}</span>
      <Button variant="ghost" aria-label="Página siguiente" focusableWhenDisabled disabled={index() === props.pages.length - 1} onClick={() => go(props.pages[index() + 1])}>→</Button>
    </nav>
  );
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
