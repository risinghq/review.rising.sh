import { createMemo } from "solid-js";

import { getLibrary } from "./api.ts";
import { CourseIndex } from "./course-index.tsx";
import { LibraryHeading } from "./library-heading.tsx";
import { useTitle } from "./router.ts";

export function Library() {
  const sources = createMemo(() => getLibrary());
  useTitle(() => "Apuntes");
  return (
    <>
      <LibraryHeading />
      <CourseIndex sources={sources()} />
    </>
  );
}
