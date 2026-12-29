import "./review.css";

import { Button } from "@risinghq/ui/solid/button";
import { Note } from "@risinghq/ui/solid/elements";
import { TextareaField } from "@risinghq/ui/solid/field";
import { action, createMemo, createOptimistic, createSignal, Show } from "solid-js";

import { type Choice, MAX_TEXT_CHARS, type Settled } from "../src/contract.ts";
import { errorMessage, sendReview } from "./api.ts";
import { wordDiff } from "./diff.ts";
import { MarkedSource, Transcript } from "./text.tsx";

export interface Reading {
  id: string;
  text: string;
  /** The transcriber's other reading, or a correction someone proposed. */
  second: { text: string; choice: "b" | "edit" } | null;
}

interface ReviewProps {
  chunk: Reading;
  /** Shows the text box instead of the readings. */
  editing: boolean;
  onEdit: () => void;
  onCancel: () => void;
  onDone: (outcome: Settled, sent: string) => void;
}

/** Confirms one of the readings of a chunk, or sends a corrected text. */
export function Review(props: ReviewProps) {
  const [draft, setDraft] = createSignal(() => props.chunk.text);
  const [error, setError] = createSignal<string>();
  const [sending, setSending] = createOptimistic(false);

  const save = action(function* (text: string, choice: Choice) {
    const { onDone, chunk } = props;
    setSending(true);
    try {
      const outcome: Settled = yield sendReview(chunk.id, text, choice);
      setError(undefined);
      onDone(outcome, text);
    } catch (cause) {
      setError(errorMessage(cause));
    }
  });
  const send = (text: string, choice: Choice) => {
    if (!sending() && text.trim()) void save(text, choice);
  };

  return (
    <div class="review">
      <Show
        when={props.editing}
        fallback={
          <Readings
            chunk={props.chunk}
            sending={sending()}
            onSend={send}
            onEdit={props.onEdit}
            onCancel={props.onCancel}
          />
        }
      >
        <Editor draft={draft()} sending={sending()} onInput={setDraft} onSend={() => send(draft(), "edit")} onCancel={props.onCancel} />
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

interface ReadingsProps {
  chunk: Reading;
  sending: boolean;
  onSend: (text: string, choice: Choice) => void;
  onEdit: () => void;
  onCancel: () => void;
}

/** The transcription, or two readings of it with their differences marked. */
function Readings(props: ReadingsProps) {
  const comparison = createMemo(() => {
    const { text, second } = props.chunk;
    return second && { second, pieces: wordDiff(text, second.text) };
  });
  const confirmFirst = () => props.onSend(props.chunk.text, "a");

  return (
    <>
      <Show
        when={comparison()}
        fallback={
          <section class="reading" aria-label="Transcripción">
            <Transcript text={props.chunk.text} />
          </section>
        }
      >
        {(both) => (
          <>
            <section class="reading" aria-label="Primera lectura">
              <Transcript text={props.chunk.text} />
              <MarkedSource pieces={both().pieces[0]} />
              <Button disabled={props.sending} onClick={confirmFirst}>
                Es correcta
              </Button>
            </section>
            <section class="reading" aria-label="Segunda lectura">
              <Transcript text={both().second.text} />
              <MarkedSource pieces={both().pieces[1]} />
              <Button disabled={props.sending} onClick={() => props.onSend(both().second.text, both().second.choice)}>
                Es correcta
              </Button>
            </section>
          </>
        )}
      </Show>
      <div class="actions">
        <Show when={!comparison()}>
          <Button variant="primary" disabled={props.sending} onClick={confirmFirst}>
            Es correcta
          </Button>
        </Show>
        <Button disabled={props.sending} onClick={props.onEdit}>
          Corregir
        </Button>
        <Button variant="ghost" disabled={props.sending} onClick={props.onCancel}>
          Cancelar
        </Button>
      </div>
    </>
  );
}

interface EditorProps {
  draft: string;
  sending: boolean;
  onInput: (draft: string) => void;
  onSend: () => void;
  onCancel: () => void;
}

/** The text box, under a preview of what it will look like. */
function Editor(props: EditorProps) {
  return (
    <>
      <div class="preview" aria-label="Vista previa" role="region">
        <span class="muted">Vista previa</span>
        <Transcript text={props.draft} />
      </div>
      <TextareaField
        class="editor"
        label="Transcripción"
        disabled={props.sending}
        description="Las fórmulas van en LaTeX, entre $ o $$."
        value={props.draft}
        spellcheck={false}
        maxlength={MAX_TEXT_CHARS}
        onValueChange={(draft) => props.onInput(draft)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) props.onSend();
          if (event.key === "Escape" && !props.sending) props.onCancel();
        }}
      />
      <div class="actions">
        <Button variant="primary" disabled={props.sending || !props.draft.trim()} onClick={() => props.onSend()}>
          {props.sending ? "Enviando…" : "Enviar corrección"}
        </Button>
        <Button variant="ghost" disabled={props.sending} onClick={() => props.onCancel()}>
          Cancelar
        </Button>
      </div>
    </>
  );
}
