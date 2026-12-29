import "./chunk.css";

import { Button } from "@risinghq/ui/solid/button";
import { Status, type Tone } from "@risinghq/ui/solid/elements";
import { Dialog } from "@risinghq/ui/solid/overlay";
import { createMemo, createSignal, Match, Show, Switch, untrack } from "solid-js";

import { isOpen, type ReadChunk, type Settled, type User } from "../src/contract.ts";
import { SignIn } from "./account.tsx";
import { chunkPath } from "./paths.ts";
import { type Reading, Review } from "./review.tsx";
import { url } from "./router.ts";
import { Transcript } from "./text.tsx";

/** What a chunk shows beside its scan. */
type Mode = "read" | "review" | "edit";

/** A chunk this reader can still settle. */
export const isPending = (chunk: ReadChunk, user: User | null) => isOpen(chunk) && (!user || chunk.mine === null);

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

function outcomeMessage(outcome: Settled) {
  if (outcome.proposal) return "Guardado. Hay una corrección propuesta que espera a otra persona.";
  if (outcome.status === "checked") return "Guardado. Este texto ya está revisado.";
  return "Guardado. Falta otra persona que coincida.";
}

/** One piece of a page: its scan, and the text to read or review. */
export function Chunk(props: { chunk: ReadChunk; user: User | null; onChange: (chunk: ReadChunk) => void }) {
  const reading = createMemo(
    (): Reading => ({ id: props.chunk.id, text: props.chunk.text, second: isOpen(props.chunk) ? secondReading(props.chunk) : null }),
  );
  const correction = () => (isOpen(props.chunk) ? "review" : "edit");
  const linked = createMemo(() => url().searchParams.has("corregir") && url().hash === `#${anchor(props.chunk)}`);

  const [asked, setAsked] = createSignal<Mode>(() => linked() ? untrack(correction) : "read");
  const [message, setMessage] = createSignal<string>();
  const pending = () => !!props.user && isPending(props.chunk, props.user);
  const mode = () => props.user ? asked() : "read";
  const [prompt, setPrompt] = createSignal(() => linked() && !props.user);

  const focus = (selector: string) => {
    requestAnimationFrame(() => document.getElementById(anchor(props.chunk))?.querySelector<HTMLElement>(selector)?.focus());
  };
  const close = () => {
    setAsked("read");
    focus(".chunk-state button");
  };
  const begin = (next: Mode) => {
    setAsked(next);
    focus(next === "edit" ? "textarea" : ".review button");
  };

  const onDone = (outcome: Settled, sent: string) => {
    props.onChange({ ...props.chunk, ...outcome, mine: sent });
    setMessage(outcomeMessage(outcome));
    close();
  };

  return (
    <article class="chunk" id={anchor(props.chunk)}>
      <Scan chunk={props.chunk} />
      <div class="chunk-text">
        <Switch>
          <Match when={mode() === "read"}>
            <Transcript text={props.chunk.text} />
            <div class="chunk-state">
              <Show when={props.user} fallback={
                <Dialog trigger="Corregir" title="Entrar para corregir" open={prompt()} onOpenChange={setPrompt}>
                  <SignIn from={chunkPath(props.chunk.id, true)} />
                </Dialog>
              }>
                <Button onClick={() => begin(correction())}>{pending() ? "Revisar" : "Corregir"}</Button>
              </Show>
              <Label chunk={props.chunk} />
              <span role="status">{message() ?? (props.chunk.mine ? "Ya enviaste tu lectura" : "")}</span>
            </div>
          </Match>
          <Match when={mode() === "review" || mode() === "edit"}>
            <Show when={props.chunk.status !== "machine"}>
              <Label chunk={props.chunk} />
            </Show>
            <Review
              chunk={reading()}
              editing={mode() === "edit"}
              onEdit={() => begin("edit")}
              onCancel={close}
              onDone={onDone}
            />
          </Match>
        </Switch>
      </div>
    </article>
  );
}

const Label = (props: { chunk: ReadChunk }) => (
  <Show when={label(props.chunk)}>{(state) => <Status tone={state().tone}>{state().text}</Status>}</Show>
);

function Scan(props: { chunk: ReadChunk }) {
  const [viewer, setViewer] = createSignal<HTMLDialogElement>();
  const [zoom, setZoom] = createSignal(1);
  const path = () => "/scan/" + props.chunk.id;
  const label = () => "Escaneo de la página " + props.chunk.page;

  const enlarge = () => {
    setZoom(1);
    viewer()?.showModal();
  };

  return (
    <>
      <button type="button" class="scan" aria-label={`Ampliar escaneo de la página ${props.chunk.page}`} onClick={enlarge}>
        <img
          src={path()}
          alt={label()}
          width={props.chunk.width ?? undefined}
          height={props.chunk.height ?? undefined}
          loading="lazy"
          decoding="async"
        />
      </button>
      <dialog ref={setViewer} class="scan-viewer" aria-label={label()}>
        <div class="scan-tools">
          <Button aria-label="Alejar" disabled={zoom() === 1} onClick={() => setZoom(zoom() - 1)}>−</Button>
          <span aria-live="polite">{zoom()}×</span>
          <Button aria-label="Acercar" disabled={zoom() === 4} onClick={() => setZoom(zoom() + 1)}>+</Button>
          <Button onClick={() => viewer()?.close()}>Cerrar</Button>
        </div>
        <div class="scan-detail" tabindex={0}>
          <img src={path()} alt={label()} loading="lazy" style={{ width: zoom() * 100 + "%" }} />
        </div>
      </dialog>
    </>
  );
}
