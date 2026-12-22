import { Button } from "@risinghq/ui/solid/button";
import { Note } from "@risinghq/ui/solid/elements";
import { TextareaField } from "@risinghq/ui/solid/field";
import { createMemo, createSignal, Show } from "solid-js";

import { type Choice, MAX_TEXT_CHARS, type ReadChunk, type Settled } from "../src/contract.ts";
import { errorMessage, sendReview } from "./api.ts";
import { wordDiff } from "./diff.ts";
import { MarkedSource, Transcript } from "./text.tsx";

export interface Reading {
  id: string;
  text: string;
  /** The transcriber's other reading, or a correction someone proposed. */
  second: { text: string; choice: "b" | "edit" } | null;
}

export function Scan(props: { chunk: Pick<ReadChunk, "id" | "page" | "width" | "height"> }) {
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

export function outcomeMessage(outcome: Settled) {
  if (outcome.proposal) return "Guardado. Hay una corrección propuesta que espera a otra persona.";
  if (outcome.status === "checked") return "Guardado. Este texto ya está revisado.";
  return "Guardado. Falta otra persona que coincida.";
}

interface ReviewProps {
  chunk: Reading;
  /** Opens on the text box instead of the readings. */
  editing?: boolean;
  onDone: (outcome: Settled, sent: string) => void;
  onCancel?: () => void;
}

/** Confirms one of the readings of a chunk, or sends a corrected text. */
export function Review(props: ReviewProps) {
  const [editing, setEditing] = createSignal(() => props.editing ?? false);
  const [draft, setDraft] = createSignal(() => props.chunk.text);
  const [error, setError] = createSignal<string>();
  const [sending, setSending] = createSignal(false);
  const diff = createMemo(() => props.chunk.second && wordDiff(props.chunk.text, props.chunk.second.text));

  const send = async (text: string, choice: Choice) => {
    if (sending()) return;
    setSending(true);
    setError(undefined);
    const { onDone, chunk } = props;
    try {
      onDone(await sendReview(chunk.id, text, choice), text);
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setSending(false);
    }
  };
  const sendFirst = () => send(props.chunk.text, "a");
  const sendSecond = () => {
    const { second } = props.chunk;
    if (second) send(second.text, second.choice);
  };
  const sendDraft = () => send(draft(), "edit");
  const cancel = () => (props.onCancel ? props.onCancel() : setEditing(false));

  return (
    <div class="review">
      <Show
        when={editing()}
        fallback={
          <>
            <section class="reading" aria-label={diff() ? "Primera lectura" : "Transcripción"}>
              <Transcript text={props.chunk.text} />
              <Show when={diff()}>{(pieces) => <MarkedSource pieces={pieces()[0]} />}</Show>
              <Show when={diff()}>
                <Button disabled={sending()} onClick={sendFirst}>
                  Es correcta
                </Button>
              </Show>
            </section>
            <Show when={diff()}>
              {(pieces) => (
                <section class="reading" aria-label="Segunda lectura">
                  <Transcript text={props.chunk.second?.text ?? ""} />
                  <MarkedSource pieces={pieces()[1]} />
                  <Button disabled={sending()} onClick={sendSecond}>
                    Es correcta
                  </Button>
                </section>
              )}
            </Show>
            <div class="actions">
              <Show when={!diff()}>
                <Button variant="primary" disabled={sending()} onClick={sendFirst}>
                  Es correcta
                </Button>
              </Show>
              <Button disabled={sending()} onClick={() => setEditing(true)}>
                Corregir
              </Button>
              <Show when={props.onCancel}>
                <Button variant="ghost" onClick={cancel}>
                  Cancelar
                </Button>
              </Show>
            </div>
          </>
        }
      >
        <div class="preview" aria-label="Vista previa" role="region">
          <Transcript text={draft()} />
        </div>
        <TextareaField
          class="editor"
          label="Transcripción"
          description="Las fórmulas van en LaTeX, entre $ o $$."
          value={draft()}
          spellcheck={false}
          maxlength={MAX_TEXT_CHARS}
          onValueChange={setDraft}
          onKeyDown={(event) => {
            if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) sendDraft();
            if (event.key === "Escape") cancel();
          }}
        />
        <div class="actions">
          <Button variant="primary" disabled={sending() || !draft().trim()} onClick={sendDraft}>
            Enviar corrección
          </Button>
          <Button variant="ghost" onClick={cancel}>
            Cancelar
          </Button>
        </div>
      </Show>
      <Show when={error()}>
        {(message) => (
          <Note tone="danger" role="alert">
            {message()}
          </Note>
        )}
      </Show>
    </div>
  );
}
