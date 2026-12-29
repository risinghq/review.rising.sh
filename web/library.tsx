import { EmptyState } from "@risinghq/ui/solid/elements";
import { createMemo, For } from "solid-js";

import type { SourceSummary } from "../src/contract.ts";
import { getLibrary } from "./api.ts";
import { CourseIndex } from "./course-index.tsx";
import { LibraryHeading } from "./library-heading.tsx";
import { useTitle } from "./router.ts";

const byCourse = (sources: SourceSummary[]) => [...Map.groupBy(sources, (source) => source.course)];

export function Library() {
  const sources = createMemo(() => getLibrary());
  useTitle(() => "Apuntes");
  return (
    <>
      <LibraryHeading />
      <For each={byCourse(sources())} fallback={<EmptyState title="Todavía no hay apuntes" />}>
        {([course, chapters]) => <CourseIndex course={course} chapters={chapters} />}
      </For>
    </>
  );
}
