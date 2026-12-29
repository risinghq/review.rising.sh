import type { Source } from "../src/contract.ts";

export function SourceLink(props: { source: Pick<Source, "url" | "author"> }) {
  return (
    <a class="interface-link muted" href={props.source.url}>
      {props.source.author} <span aria-hidden="true">↗</span>
    </a>
  );
}
