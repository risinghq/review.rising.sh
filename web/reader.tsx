import { Button, LinkButton } from "@risinghq/ui/solid/button";
import { SegmentedControl } from "@risinghq/ui/solid/choice";
import { EmptyState, Status, type Tone } from "@risinghq/ui/solid/elements";
import { PageHeader } from "@risinghq/ui/solid/layout";
import { Select } from "@risinghq/ui/solid/select";
import { createMemo, createSignal, For, onSettled, Show, untrack } from "solid-js";

import { getLibrary, getSource, type Outcome, type ReadChunk, type User } from "./api.ts";
import { outcomeMessage, Review, Scan, SignIn } from "./chunk.tsx";
import { readerPath, url, useTitle } from "./router.ts";
import { Transcript } from "./text.tsx";

const FILTERS = [
  { value: "all", label: "Todo" },
  { value: "open", label: "Por revisar" },
  { value: "checked", label: "Revisado" },
];

const isOpen = (chunk: ReadChunk) => chunk.status !== "checked" || chunk.proposal !== null;
const anchor = (chunk: ReadChunk) => chunk.id.split("/")[1]!;

function label(chunk: ReadChunk): { text: string; tone: Tone } {
  if (chunk.proposal !== null) return { text: "Corrección propuesta", tone: "accent" };
  if (chunk.status === "checked") return { text: "Revisado", tone: "success" };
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
  const open = () => chunks().filter(isOpen).length;

  const pick = (value: string) => {
    setFilter(value);
    setShown(chunks().filter((chunk) => value === "all" || isOpen(chunk) === (value === "open")));
  };
  const onChange = (changed: ReadChunk) =>
    setChunks((old) => old.map((chunk) => (chunk.id === changed.id ? changed : chunk)));

  return (
    <>
      <PageHeader
        title={data().source.title}
        description={
          <>
            {data().source.course}. Apuntes de <a href={data().source.url}>{data().source.author}</a>.
          </>
        }
        actions={
          <Show when={open()}>
            <LinkButton variant="primary" href={`/revisar?fuente=${props.id}`}>
              Revisar {open()} {open() === 1 ? "pendiente" : "pendientes"}
            </LinkButton>
          </Show>
        }
      />
      <div class="reader-bar">
        <SegmentedControl aria-label="Mostrar" options={FILTERS} value={filter()} onValueChange={(value) => pick(value ?? "all")} />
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
            description={filter() === "open" ? "Puedes seguir leyendo y corregir cualquier fragmento." : "Un fragmento queda revisado cuando dos personas coinciden."}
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

  const onDone = (outcome: Outcome, sent: string) => {
    const changed = { ...chunk(), ...outcome, mine: sent };
    setChunk(changed);
    props.onChange(changed);
    setMessage(outcomeMessage(outcome));
    setEditing(false);
  };
  const reading = () => ({ id: chunk().id, text: chunk().text, alt: isOpen(chunk()) ? (chunk().proposal ?? chunk().alt) : null });

  return (
    <article class="chunk" id={anchor(props.chunk)}>
      <Scan chunk={props.chunk} />
      <div class="chunk-text">
        <Show when={editing()} fallback={<Transcript text={chunk().text} />}>
          <Show
            when={props.user}
            fallback={
              <div class="review">
                <Transcript text={chunk().text} />
                <p>Entra para enviar tu corrección.</p>
                <SignIn from={readerPath(chunk().id, true)} />
              </div>
            }
          >
            <Review chunk={reading()} editing={reading().alt === null} onDone={onDone} onCancel={() => setEditing(false)} />
          </Show>
        </Show>
        <Show when={!editing()}>
          <footer>
            <Status tone={label(chunk()).tone}>{label(chunk()).text}</Status>
            <span role="status">{message() ?? (chunk().mine ? "Ya enviaste tu lectura" : "")}</span>
            <Button variant="ghost" size="sm" onClick={() => setEditing(true)}>
              Corregir
            </Button>
          </footer>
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
          <a href={`/leer/${source().id}`}>
            <span>Anterior</span>
            {source().title}
          </a>
        )}
      </Show>
      <Show when={at(1)}>
        {(source) => (
          <a class="next" href={`/leer/${source().id}`}>
            <span>Siguiente</span>
            {source().title}
          </a>
        )}
      </Show>
    </nav>
  );
}
