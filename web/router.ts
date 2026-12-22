import { createEffect, createSignal } from "solid-js";

import { SIGN_IN_PATH, WORKER_FIRST } from "../src/routes.ts";

const RETURN_KEY = "return";
const [url, setUrl] = createSignal(new URL(location.href));

export { url };

export const readerPath = (chunk: string, edit = false) => {
  const [source, id] = chunk.split("/");
  return `/leer/${source}${edit ? "?corregir" : ""}#${id}`;
};

export function navigate(href: string, replace = false) {
  history[replace ? "replaceState" : "pushState"](null, "", href);
  setUrl(new URL(location.href));
  if (!location.hash) scrollTo(0, 0);
}

/** The Worker sends every sign-in back to "/", so the page keeps where it started. */
export function rememberLocation(path: string) {
  // A retry from the error page still returns to where the first attempt began.
  if (location.pathname !== SIGN_IN_PATH) sessionStorage.setItem(RETURN_KEY, path);
}

/** Runs once before the first render. The published articles link a passage as /?chunk=source/id. */
export function restoreLocation() {
  // Review used to have its own page, and old links still point at it.
  if (location.pathname === "/revisar") {
    const source = new URLSearchParams(location.search).get("fuente");
    return navigate(source ? `/leer/${encodeURIComponent(source)}` : "/", true);
  }
  if (location.pathname !== "/") return;
  const linked = new URLSearchParams(location.search).get("chunk");
  const wanted = linked ? readerPath(linked, true) : sessionStorage.getItem(RETURN_KEY);
  sessionStorage.removeItem(RETURN_KEY);
  if (wanted) navigate(wanted, true);
}

/** Names the open page in the tab. */
export const useTitle = (title: () => string) =>
  createEffect(title, (text) => {
    document.title = `${text} · review.rising.sh`;
  });

const servedByWorker = (path: string) => WORKER_FIRST.some((pattern) => path.startsWith(pattern.slice(0, -1)));

function onClick(event: MouseEvent) {
  if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const link = event.target instanceof Element ? event.target.closest("a") : null;
  if (!link || link.target || link.origin !== location.origin || servedByWorker(link.pathname)) return;
  const samePage = link.pathname === location.pathname && link.search === location.search;
  if (samePage && link.hash) return;
  event.preventDefault();
  navigate(link.href);
}

/** Follows links and the back button until the returned function runs. */
export function startRouter() {
  const sync = () => setUrl(new URL(location.href));
  document.addEventListener("click", onClick);
  addEventListener("popstate", sync);
  return () => {
    document.removeEventListener("click", onClick);
    removeEventListener("popstate", sync);
  };
}
