import { Button } from "@risinghq/ui/solid/button";
import { SegmentedControl } from "@risinghq/ui/solid/choice";
import { EmptyState, Status, type Tone } from "@risinghq/ui/solid/elements";
import { PageHeader } from "@risinghq/ui/solid/layout";
import { Select } from "@risinghq/ui/solid/select";
import { createMemo, createSignal, For, onSettled, Show, untrack } from "solid-js";

import { isOpen, type ReadChunk, type Settled, type User } from "../src/contract.ts";
import { SignIn } from "./account.tsx";
import { getLibrary, getSource } from "./api.ts";
import { outcomeMessage, type Reading, Review, Scan } from "./chunk.tsx";
import { chapterPath, chunkPath } from "./paths.ts";
import { url, useTitle } from "./router.ts";
import { Transcript } from "./text.tsx";

/** A chunk this reader can still settle. */
const isPending = (chunk: ReadChunk, user: User | null) => isOpen(chunk) && (!user || chunk.mine === null);
const anchor = (chunk: ReadChunk) => chunk.id.split("/")[1]!;

function secondReading({ proposal, alt }: ReadChunk): Reading["second"] {
  if (proposal !== null) return { text: proposal, choice: "edit" };
  return alt === null ? null : { text: alt, choice: "b" };
}

/** What a reader should know about the text. A reviewed text needs no label. */
function label(chunk: ReadChunk): { text: string; tone: Tone } | undefined {
  if (chunk.proposal !== null) return { text: "Corrección propuesta", tone: "accent" };
  if (chunk.status === "checked") return undefined;
  if (chunk.status === "disputed") return { text: "Dos lecturas", tone: "warning" };
  if (chunk.status === "blurry") return { text: "Escaneo borroso", tone: "warning" };
  return { text: "Sin revisar", tone: "neutral" };
}

export function Reader(props: { id: string; user: User | null }) {
  const data = createMemo(() => getSource(props.id));
  useTitle(() => data().source.title);
  const [chunks, setChunks] = createSignal(() => data().chunks);
  // The filter applies when it is picked, so a chunk stays on the page after its own correction.
  const [filter, setFilter] = createSignal(() => (data(), "all"));
  const [shown, setShown] = createSignal(() => data().chunks);
  const pages = createMemo(() => [...Map.groupBy(shown(), (chunk) => chunk.page)]);
  const pending = createMemo(() => chunks().filter((chunk) => isPending(chunk, props.user)).length);
  const filters = createMemo(() => [
    { value: "all", label: "Todo" },
    { value: "open", label: pending() ? `Por revisar ${pending()}` : "Por revisar" },
    { value: "checked", label: "Revisado" },
  ]);

  const pick = (value: string) => {
    setFilter(value);
    setShown(chunks().filter((chunk) => value === "all" || (value === "open" ? isPending(chunk, props.user) : !isOpen(chunk))));
  };
  const onChange = (changed: ReadChunk) =>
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
        <SegmentedControl aria-label="Mostrar" options={filters()} value={filter()} onValueChange={(value) => pick(value ?? "all")} />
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
            <For each={entry()[1]}>{(chunk) => <Row chunk={chunk} user={props.user} onChange={onChange} />}</For>
          </section>
        )}
      </For>
      <Neighbours id={props.id} />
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

function Row(props: { chunk: ReadChunk; user: User | null; onChange: (chunk: ReadChunk) => void }) {
  const [chunk, setChunk] = createSignal(() => props.chunk);
  const linked = untrack(() => url().searchParams.has("corregir") && url().hash === `#${anchor(props.chunk)}`);
  const [editing, setEditing] = createSignal(linked);
  const [message, setMessage] = createSignal<string>();

  // A signed-in reader answers a pending chunk where it stands.
  const pending = () => !!props.user && isPending(chunk(), props.user);
  const reviewing = () => editing() || pending();

  const onDone = (outcome: Settled, sent: string) => {
    const changed = { ...chunk(), ...outcome, mine: sent };
    setChunk(changed);
    props.onChange(changed);
    setMessage(outcomeMessage(outcome));
    setEditing(false);
  };
  const reading = (): Reading => ({ id: chunk().id, text: chunk().text, second: isOpen(chunk()) ? secondReading(chunk()) : null });

  return (
    <article class="chunk" id={anchor(props.chunk)}>
      <Scan chunk={props.chunk} />
      <div class="chunk-text">
        <Show when={reviewing()} fallback={<Transcript text={chunk().text} />}>
          <Show
            when={props.user}
            fallback={
              <div class="review">
                <Transcript text={chunk().text} />
                <SignIn from={chunkPath(chunk().id, true)} />
              </div>
            }
          >
            <Show when={chunk().status !== "machine" && label(chunk())}>
              {(state) => <Status tone={state().tone}>{state().text}</Status>}
            </Show>
            <Review
              chunk={reading()}
              editing={editing() && reading().second === null}
              onDone={onDone}
              onCancel={pending() ? undefined : () => setEditing(false)}
            />
          </Show>
        </Show>
        <Show when={!reviewing()}>
          <div class="chunk-state">
            <Button onClick={() => setEditing(true)}>Corregir</Button>
            <Show when={label(chunk())}>{(state) => <Status tone={state().tone}>{state().text}</Status>}</Show>
            <span role="status">{message() ?? (chunk().mine ? "Ya enviaste tu lectura" : "")}</span>
          </div>
        </Show>
      </div>
    </article>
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
