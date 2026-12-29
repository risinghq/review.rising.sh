import "katex/dist/katex.min.css";

import { EmptyState } from "@risinghq/ui/solid/elements";
import { createEffect, createMemo, createSignal, For, Show } from "solid-js";

import type { Chapter, ReadChunk, User } from "../src/contract.ts";
import { ChapterHeading } from "./chapter-heading.tsx";
import { Chunk, isPending } from "./chunk.tsx";
import { Neighbours } from "./neighbours.tsx";
import { Pager } from "./pager.tsx";
import { pageAt } from "./paths.ts";
import { ReaderBar } from "./reader-bar.tsx";
import { url, useTitle } from "./router.ts";
import { Sheet } from "./sheet.tsx";

export function Reader(props: { chapter: Chapter; user: User | null }) {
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
      <ChapterHeading source={source()} pending={pending()} />
      <Show when={page()} fallback={<EmptyState title="Este capítulo aún no tiene páginas" />}>
        <ReaderBar view={view()} onView={setView}>
          <Pager pages={pages()} page={page()!} source={source().id} />
        </ReaderBar>
        <Sheet view={view()} page={page()!}>
          <For each={chunks().filter((chunk) => chunk.page === page())} keyed={(chunk) => chunk.id}>
            {(chunk) => <Chunk chunk={chunk()} user={props.user} onChange={replace} />}
          </For>
        </Sheet>
      </Show>
      <Neighbours links={props.chapter.neighbours} />
    </>
  );
}
