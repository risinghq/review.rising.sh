import { Button, LinkButton } from "@risinghq/ui/solid/button";
import { EmptyState, Skeleton } from "@risinghq/ui/solid/elements";
import { Site, SiteFooter, SiteHeader, SiteLogo } from "@risinghq/ui/solid/shell";
import { centreOf, getScheme, setScheme } from "@risinghq/ui/theme/prefs";
import { createMemo, Errored, Loading, Match, onSettled, Show, Switch } from "solid-js";

import { ApiError, getUser, signOut, type User } from "./api.ts";
import { SignIn } from "./chunk.tsx";
import { Library } from "./library.tsx";
import { Queue } from "./queue.tsx";
import { Reader } from "./reader.tsx";
import { startRouter, url } from "./router.ts";

export function App() {
  onSettled(startRouter);
  const user = createMemo(() => getUser());
  const path = createMemo(() => url().pathname);
  const source = createMemo(() => /^\/leer\/([^/]+)$/.exec(path())?.[1]);
  const queued = createMemo(() => url().searchParams.get("fuente"));

  return (
    <Site>
      <SiteHeader
        logo={<SiteLogo href="/">review</SiteLogo>}
        links={
          <>
            <li>
              <a href="/" aria-current={path() === "/" || source() ? "page" : undefined}>
                Apuntes
              </a>
            </li>
            <li>
              <a href="/revisar" aria-current={path() === "/revisar" ? "page" : undefined}>
                Revisar
              </a>
            </li>
          </>
        }
        actions={
          <>
            <Scheme />
            <Errored fallback={null}>
              <Loading>
                <Account user={user()} />
              </Loading>
            </Errored>
          </>
        }
      />
      <main>
        <Errored fallback={(error, reset) => <Failure error={error()} reset={reset} path={path()} />}>
          <Loading fallback={<Placeholder />} on={path()}>
            <Switch fallback={<NotFound />}>
              <Match when={path() === "/"}>
                <Library />
              </Match>
              <Match when={source()}>{(id) => <Reader id={id()} user={user()} />}</Match>
              <Match when={path() === "/revisar"}>
                <Queue source={queued()} user={user()} />
              </Match>
            </Switch>
          </Loading>
        </Errored>
      </main>
      <SiteFooter
        bottom={
          <p>
            Al enviar una revisión la publicas bajo la licencia Apache 2.0. Guardamos tu nombre público del proveedor y tus textos, nada
            más. Tu nombre aparece como revisor del texto publicado.
          </p>
        }
      />
    </Site>
  );
}

function Account(props: { user: User | null }) {
  return (
    <Show when={props.user} fallback={<LinkButton size="sm" href="/revisar">Entrar</LinkButton>}>
      {(user) => (
        <>
          <span class="user">{user().name}</span>
          <Button size="sm" variant="ghost" onClick={signOut}>
            Salir
          </Button>
        </>
      )}
    </Show>
  );
}

const isDark = () => getScheme() === "dark" || (getScheme() !== "light" && matchMedia("(prefers-color-scheme: dark)").matches);

function Scheme() {
  return (
    <Button
      size="sm"
      variant="ghost"
      class="scheme"
      aria-label="Cambiar entre claro y oscuro"
      onClick={(event) => setScheme(isDark() ? "light" : "dark", centreOf(event.currentTarget))}
    >
      <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
        <circle cx="8" cy="8" r="6.25" fill="none" stroke="currentColor" stroke-width="1.5" />
        <path d="M8 1.75a6.25 6.25 0 0 1 0 12.5z" fill="currentColor" />
      </svg>
    </Button>
  );
}

function Placeholder() {
  return (
    <div class="placeholder" role="status" aria-label="Cargando">
      <Skeleton />
      <Skeleton />
      <Skeleton />
    </div>
  );
}

const NotFound = () => (
  <EmptyState title="Esta página no existe" description="Puede que el enlace esté incompleto." actions={<LinkButton href="/">Ver los apuntes</LinkButton>} />
);

function Failure(props: { error: unknown; reset: () => void; path: string }) {
  const status = () => (props.error instanceof ApiError ? props.error.status : undefined);
  return (
    <Switch
      fallback={
        <EmptyState
          title="No se pudo cargar la página"
          description={status() === undefined ? "Algo falló al mostrarla." : (props.error as ApiError).message}
          actions={<Button onClick={props.reset}>Intentar otra vez</Button>}
        />
      }
    >
      <Match when={status() === 404}>
        <NotFound />
      </Match>
      <Match when={status() === 401}>
        <EmptyState title="Estos apuntes aún no son públicos" description="Entra para leerlos y ayudar a revisarlos." actions={<SignIn from={props.path} />} />
      </Match>
    </Switch>
  );
}
