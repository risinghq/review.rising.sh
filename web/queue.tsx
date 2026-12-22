import { LinkButton } from "@risinghq/ui/solid/button";
import { EmptyState } from "@risinghq/ui/solid/elements";
import { PageHeader } from "@risinghq/ui/solid/layout";
import { createMemo, createSignal, isPending, Show } from "solid-js";

import { getLibrary, getNext, type QueuedChunk, type User } from "./api.ts";
import { outcomeMessage, Review, Scan, SignIn } from "./chunk.tsx";
import { readerPath, useTitle } from "./router.ts";

// The API takes at most this many skipped chunks.
const MAX_SKIPPED = 100;

function reason(chunk: QueuedChunk) {
  if (chunk.status === "checked") return "Alguien propone cambiar este texto. ¿Cuál coincide con el escaneo?";
  if (chunk.alt !== null) return "Las dos lecturas no coinciden. ¿Cuál es la correcta?";
  if (chunk.status === "blurry") return "El escaneo se lee mal. ¿La transcripción es correcta?";
  return "¿La transcripción coincide con el escaneo?";
}

export function Queue(props: { source: string | null; user: User | null }) {
  useTitle(() => "Revisar");
  return (
    <Show
      when={props.user}
      fallback={
        <>
          <PageHeader title="Revisar" description="Entra para confirmar o corregir transcripciones." />
          <SignIn from={props.source ? `/revisar?fuente=${props.source}` : "/revisar"} />
        </>
      }
    >
      <Pending source={props.source} />
    </Show>
  );
}

function Pending(props: { source: string | null }) {
  const [skipped, setSkipped] = createSignal<string[]>([]);
  const [sent, setSent] = createSignal(0);
  const [message, setMessage] = createSignal("");
  const chunk = createMemo(() => {
    sent();
    return getNext(props.source, skipped());
  });

  // Counted again after each answer.
  const sources = createMemo(() => {
    sent();
    return getLibrary();
  });
  const sourceOf = (current: QueuedChunk) => sources().find((source) => source.id === current.source);

  return (
    <Show
      when={chunk()}
      keyed
      fallback={
        <EmptyState
          title="No queda nada pendiente"
          actions={
            <LinkButton variant="primary" href={props.source ? `/leer/${props.source}` : "/"}>
              Leer los apuntes
            </LinkButton>
          }
        />
      }
    >
      {(current) => (
        <article aria-busy={isPending(chunk) ? "true" : undefined}>
          <PageHeader
            title={reason(current)}
            description={
              <>
                <a href={readerPath(current.id)}>
                  {sourceOf(current)?.title}, página {current.page}
                </a>
                {"\u00a0· "}
                <span class="count">{sourceOf(current)?.open} por revisar</span>
              </>
            }
          />
          <div class="chunk">
            <Scan chunk={current} eager />
            <div class="chunk-text">
              <Review
                chunk={current}
                shortcuts
                onDone={(outcome) => {
                  setMessage(outcomeMessage(outcome));
                  setSent((n) => n + 1);
                }}
                onSkip={() => {
                  setMessage("");
                  setSkipped((ids) => [...ids, current.id].slice(-MAX_SKIPPED));
                }}
              />
              <p class="outcome" role="status">
                {message()}
              </p>
            </div>
          </div>
        </article>
      )}
    </Show>
  );
}
