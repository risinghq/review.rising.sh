import "./sheet.css";

import type { JSX } from "@solidjs/web";

export function Sheet(props: { page: number; view: string; children: JSX.Element }) {
  return (
    <section class="sheet" data-view={props.view} id={`pagina-${props.page}`} aria-label={`Página ${props.page}`}>
      <div class="column-headings" aria-hidden="true">
        <span>Manuscrito original</span>
        <span>Transcripción</span>
      </div>
      {props.children}
    </section>
  );
}
