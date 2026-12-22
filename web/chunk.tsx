import { Button, LinkButton } from "@risinghq/ui/solid/button";
import { Kbd, Note } from "@risinghq/ui/solid/elements";
import { TextareaField } from "@risinghq/ui/solid/field";
import { createMemo, createSignal, onSettled, Show } from "solid-js";

import { ApiError, type Outcome, type ReadChunk, sendReview } from "./api.ts";
import { rememberLocation } from "./router.ts";
import { Source, Transcript, wordDiff } from "./text.tsx";

export type Reading = Pick<ReadChunk, "id" | "text" | "alt">;

export function Scan(props: { chunk: Pick<ReadChunk, "id" | "page" | "width" | "height">; eager?: boolean }) {
  return (
    <a class="scan" href={`/scan/${props.chunk.id}`} target="_blank" rel="noopener" aria-label="Abrir el escaneo a tamaño completo">
      <img
        src={`/scan/${props.chunk.id}`}
        alt={`Escaneo de la página ${props.chunk.page}`}
        width={props.chunk.width ?? undefined}
        height={props.chunk.height ?? undefined}
        loading={props.eager ? "eager" : "lazy"}
        decoding="async"
      />
    </a>
  );
}

export function SignIn(props: { from: string }) {
  const remember = () => rememberLocation(props.from);
  return (
    <div class="sign-in">
      <div class="actions">
        <LinkButton variant="primary" href="/auth/google" onClick={remember}>
          Entrar con Google
        </LinkButton>
        <LinkButton href="/auth/github" onClick={remember}>
          Entrar con GitHub
        </LinkButton>
      </div>
      <p class="muted">Tus correcciones se publican con tu nombre público, bajo la licencia Apache 2.0.</p>
    </div>
  );
}

export function outcomeMessage(outcome: Outcome) {
  if (outcome.proposal) return "Guardado. Hay una corrección propuesta que espera a otra persona.";
  if (outcome.status === "checked") return "Guardado. Este texto ya está revisado.";
  return "Guardado. Falta otra persona que coincida.";
}

interface ReviewProps {
  chunk: Reading;
  /** Opens on the text box instead of the readings. */
  editing?: boolean;
  /** Listens for 1, 2, E and S. Only one review on a page may do it. */
  shortcuts?: boolean;
  onDone: (outcome: Outcome, sent: string) => void;
  onSkip?: () => void;
  onCancel?: () => void;
}

const typing = (target: EventTarget | null) => target instanceof Element && target.closest("input, textarea, select, [role=listbox]");

/** Confirms one of the readings of a chunk, or sends a corrected text. */
export function Review(props: ReviewProps) {
  const [editing, setEditing] = createSignal(() => props.editing ?? false);
  const [draft, setDraft] = createSignal(() => props.chunk.text);
  const [error, setError] = createSignal<string>();
  const [sending, setSending] = createSignal(false);
  const diff = createMemo(() => (props.chunk.alt === null ? null : wordDiff(props.chunk.text, props.chunk.alt)));

  const send = async (text: string, choice: "a" | "b" | "edit") => {
    if (sending()) return;
    setSending(true);
    setError(undefined);
    const { onDone, chunk } = props;
    try {
      onDone(await sendReview(chunk.id, text, choice), text);
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "Algo falló. Inténtalo otra vez.");
    } finally {
      setSending(false);
    }
  };
  const sendFirst = () => send(props.chunk.text, "a");
  const sendSecond = () => (props.chunk.alt === null ? undefined : send(props.chunk.alt, "b"));
  const sendDraft = () => send(draft(), "edit");
  const cancel = () => (props.onCancel ? props.onCancel() : setEditing(false));

  const onShortcut = (event: KeyboardEvent) => {
    if (!props.shortcuts || editing() || event.repeat || event.ctrlKey || event.metaKey || event.altKey || typing(event.target)) return;
    const action = { "1": sendFirst, "2": sendSecond, e: () => setEditing(true), s: () => props.onSkip?.() }[event.key.toLowerCase()];
    if (!action) return;
    event.preventDefault();
    action();
  };
  onSettled(() => {
    document.addEventListener("keydown", onShortcut);
    return () => document.removeEventListener("keydown", onShortcut);
  });

  return (
    <div class="review">
      <Show
        when={editing()}
        fallback={
          <>
            <section class="reading" aria-label={diff() ? "Primera lectura" : "Transcripción"}>
              <Transcript text={props.chunk.text} />
              <Show when={diff()}>{(pieces) => <Source pieces={pieces()[0]} />}</Show>
              <Show when={diff()}>
                <Button disabled={sending()} onClick={sendFirst}>
                  Es correcta
                  <Show when={props.shortcuts}>
                    <Kbd>1</Kbd>
                  </Show>
                </Button>
              </Show>
            </section>
            <Show when={diff()}>
              {(pieces) => (
                <section class="reading" aria-label="Segunda lectura">
                  <Transcript text={props.chunk.alt ?? ""} />
                  <Source pieces={pieces()[1]} />
                  <Button disabled={sending()} onClick={sendSecond}>
                    Es correcta
                    <Show when={props.shortcuts}>
                      <Kbd>2</Kbd>
                    </Show>
                  </Button>
                </section>
              )}
            </Show>
            <div class="actions">
              <Show when={!diff()}>
                <Button variant="primary" disabled={sending()} onClick={sendFirst}>
                  Es correcta
                  <Show when={props.shortcuts}>
                    <Kbd>1</Kbd>
                  </Show>
                </Button>
              </Show>
              <Button disabled={sending()} onClick={() => setEditing(true)}>
                Corregir
                <Show when={props.shortcuts}>
                  <Kbd>E</Kbd>
                </Show>
              </Button>
              <Show when={props.onSkip}>
                <Button variant="ghost" disabled={sending()} onClick={() => props.onSkip?.()}>
                  Omitir
                  <Kbd>S</Kbd>
                </Button>
              </Show>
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
          maxlength={4000}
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
