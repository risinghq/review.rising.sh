import "./pager.css";

import { Button } from "@risinghq/ui/solid/button";
import { For } from "solid-js";

import { pagePath } from "./paths.ts";
import { navigate } from "./router.ts";

export function Pager(props: { pages: number[]; page: number; source: string }) {
  const index = () => props.pages.indexOf(props.page);
  const go = (page: number | undefined) => {
    if (page === undefined || page === props.page) return;
    navigate(pagePath(props.source, page));
  };

  return (
    <nav class="pager" aria-label="Páginas">
      <Button variant="ghost" aria-label="Página anterior" focusableWhenDisabled disabled={index() === 0} onClick={() => go(props.pages[index() - 1])}>←</Button>
      <select aria-label="Ir a la página" onChange={(event) => go(Number(event.currentTarget.value))}>
        <For each={props.pages}>
          {(number) => <option value={number} selected={number === props.page}>Página {number}</option>}
        </For>
      </select>
      <span class="muted" aria-live="polite">{index() + 1} / {props.pages.length}</span>
      <Button variant="ghost" aria-label="Página siguiente" focusableWhenDisabled disabled={index() === props.pages.length - 1} onClick={() => go(props.pages[index() + 1])}>→</Button>
    </nav>
  );
}
