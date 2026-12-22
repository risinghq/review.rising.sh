import { Button } from "@risinghq/ui/solid/button";
import { Status, type Tone } from "@risinghq/ui/solid/elements";
import { createMemo, createSignal, Match, Show, Switch, untrack } from "solid-js";

import { isOpen, type ReadChunk, type Settled, type User } from "../src/contract.ts";
import { SignIn } from "./account.tsx";
import { chunkPath } from "./paths.ts";
import { type Reading, Review } from "./review.tsx";
import { url } from "./router.ts";
import { Transcript } from "./text.tsx";

/** What a chunk shows beside its scan. */
type Mode = "read" | "sign-in" | "review" | "edit";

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
  // With two readings, the reader compares them before writing a third.
  const correction = () => (reading().second ? "review" : "edit");
  const linked = () => url().searchParams.has("corregir") && url().hash === `#${anchor(props.chunk)}`;

  const [asked, setAsked] = createSignal<"review" | "edit" | null>(untrack(() => (linked() ? correction() : null)));
  const [message, setMessage] = createSignal<string>();

  // A signed-in reader answers a pending chunk where it stands.
  const pending = () => !!props.user && isPending(props.chunk, props.user);
  const mode = createMemo((): Mode => {
    const wanted = asked() ?? (pending() ? "review" : "read");
    return wanted !== "read" && !props.user ? "sign-in" : wanted;
  });

  const onDone = (outcome: Settled, sent: string) => {
    props.onChange({ ...props.chunk, ...outcome, mine: sent });
    setMessage(outcomeMessage(outcome));
    setAsked(null);
  };

  return (
    <article class="chunk" id={anchor(props.chunk)}>
      <Scan chunk={props.chunk} />
      <div class="chunk-text">
        <Switch>
          <Match when={mode() === "read"}>
            <Transcript text={props.chunk.text} />
            <div class="chunk-state">
              <Button onClick={() => setAsked(correction())}>Corregir</Button>
              <Label chunk={props.chunk} />
              <span role="status">{message() ?? (props.chunk.mine ? "Ya enviaste tu lectura" : "")}</span>
            </div>
          </Match>
          <Match when={mode() === "sign-in"}>
            <div class="review">
              <Transcript text={props.chunk.text} />
              <SignIn from={chunkPath(props.chunk.id, true)} />
            </div>
          </Match>
          <Match when={mode() === "review" || mode() === "edit"}>
            <Show when={props.chunk.status !== "machine"}>
              <Label chunk={props.chunk} />
            </Show>
            <Review
              chunk={reading()}
              editing={mode() === "edit"}
              dismissable={!pending()}
              onEdit={() => setAsked("edit")}
              onCancel={() => setAsked(null)}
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
  return (
    <a class="scan" href={`/scan/${props.chunk.id}`} target="_blank" rel="noopener" aria-label="Abrir el escaneo a tamaño completo">
      <img
        src={`/scan/${props.chunk.id}`}
        alt={`Escaneo de la página ${props.chunk.page}`}
        width={props.chunk.width ?? undefined}
        height={props.chunk.height ?? undefined}
        loading="lazy"
        decoding="async"
      />
    </a>
  );
}
