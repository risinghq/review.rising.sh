import "./source-link.css";

import type { Source } from "../src/contract.ts";

export function SourceLink(props: { source: Pick<Source, "url" | "author"> }) {
  return (
    <a class="source-link interface-link muted" href={props.source.url}>
      {props.source.author}
    </a>
  );
}
