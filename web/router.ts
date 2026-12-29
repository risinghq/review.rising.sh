import { createEffect, createSignal } from "solid-js";

import { SIGN_IN_PATH, WORKER_FIRST } from "../src/routes.ts";
import { movedTo, readerReturn } from "./paths.ts";

const RETURN_KEY = "return";
const [url, setUrl] = createSignal(new URL(location.href));

export { url };

export function navigate(href: string, replace = false) {
  history[replace ? "replaceState" : "pushState"](null, "", href);
  setUrl(new URL(location.href));
  if (!location.hash) scrollTo(0, 0);
}

/** The Worker sends every sign-in back to "/", so the page keeps where it started. */
export function rememberLocation(path: string) {
  sessionStorage.setItem(RETURN_KEY, readerReturn(path));
}

function takeRememberedLocation() {
  const retry = location.pathname === SIGN_IN_PATH && url().searchParams.has("error");
  if (location.pathname !== "/" && !retry) return null;
  const path = sessionStorage.getItem(RETURN_KEY);
  sessionStorage.removeItem(RETURN_KEY);
  if (!path) return null;
  if (!retry) return readerReturn(path);
  const target = new URL(location.href);
  target.searchParams.set("volver", readerReturn(path));
  return target.pathname + target.search;
}

/** Runs once before the first render: follows an old link, or returns from a sign-in. */
export function restoreLocation() {
  const remembered = takeRememberedLocation();
  const wanted = movedTo(new URL(location.href)) ?? remembered;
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
