import { LinkButton } from "@risinghq/ui/solid/button";
import { Badge, EmptyState } from "@risinghq/ui/solid/elements";
import { PageHeader } from "@risinghq/ui/solid/layout";
import { createMemo, For, Show } from "solid-js";

import { getLibrary, type SourceCounts } from "./api.ts";
import { useTitle } from "./router.ts";

const byCourse = (sources: SourceCounts[]) => [...Map.groupBy(sources, (source) => source.course)];

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function Library() {
  const sources = createMemo(() => getLibrary());
  useTitle(() => "Apuntes");
  const open = () => sources().reduce((sum, source) => sum + source.open, 0);
  return (
    <>
      <PageHeader
        title="Apuntes manuscritos"
        description="Compara el escaneo de unos apuntes manuscritos con su transcripción automática y corrige lo que esté mal. No necesitas saber de git."
        actions={
          <Show when={open()}>
            <LinkButton variant="primary" href="/revisar">
              Revisar lo pendiente
            </LinkButton>
          </Show>
        }
      />
      <For each={byCourse(sources())} fallback={<EmptyState title="Todavía no hay apuntes" description="Aquí aparecerán los cursos cuando se carguen." />}>
        {([course, chapters]) => (
          <section class="course">
            <h2>{course}</h2>
            <p class="credit">
              Apuntes de <a href={chapters[0]!.url}>{chapters[0]!.author}</a>
              <Show when={chapters[0]!.licence}>{(licence) => <>, {licence()}</>}</Show>
            </p>
            <ul class="chapters">
              <For each={chapters}>
                {(chapter) => (
                  <li>
                    <span class="title">
                      <a href={`/leer/${chapter.id}`}>{chapter.title}</a>
                      <Show when={!chapter.published}>
                        <Badge>Solo con sesión</Badge>
                      </Show>
                    </span>
                    <span class="count">
                      {chapter.open ? `${chapter.open} de ${chapter.total} por revisar` : plural(chapter.total, "fragmento", "fragmentos")}
                    </span>
                  </li>
                )}
              </For>
            </ul>
          </section>
        )}
      </For>
    </>
  );
}
