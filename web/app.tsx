import { Button, LinkButton } from "@risinghq/ui/solid/button";
import { EmptyState, Skeleton } from "@risinghq/ui/solid/elements";
import { Dialog } from "@risinghq/ui/solid/overlay";
import { Site, SiteHeader, SiteLogo } from "@risinghq/ui/solid/shell";
import { centreOf, getScheme, setScheme } from "@risinghq/ui/theme/prefs";
import { createMemo, Errored, Loading, Match, onSettled, Show, Switch } from "solid-js";

import { SIGN_IN_PATH, type SignInError } from "../src/routes.ts";
import { ApiError, getUser, signOut, type User } from "./api.ts";
import { SignIn } from "./chunk.tsx";
import { Library } from "./library.tsx";
import { Reader } from "./reader.tsx";
import { startRouter, url } from "./router.ts";

export function App() {
  onSettled(startRouter);
  // Reading needs no account, so a failed lookup leaves the person signed out.
  const user = createMemo(() => getUser().catch(() => null));
  const path = createMemo(() => url().pathname);
  const source = createMemo(() => /^\/leer\/([^/]+)$/.exec(path())?.[1]);

  return (
    <Site>
      <SiteHeader
        logo={<Logo />}
        actions={
          <>
            <Scheme />
            <Loading>
              <Account user={user()} />
            </Loading>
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
              <Match when={path() === SIGN_IN_PATH}>
                <SignInFailed reason={url().searchParams.get("error")} />
              </Match>
              <Match when={source()}>{(id) => <Reader id={id()} user={user()} />}</Match>
            </Switch>
          </Loading>
        </Errored>
      </main>
    </Site>
  );
}

const Logo = () => (
  <SiteLogo href="/" aria-label="rising.sh / Review, inicio">
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="currentColor"
        fill-rule="evenodd"
        d="M12 22A7 7 0 0 1 5 15A8 8 0 0 1 8 8A6 6 0 0 0 10 1A15 15 0 0 1 19 15A7 7 0 0 1 12 22ZM9 16a3 3 0 1 0 6 0a3 3 0 1 0-6 0Z"
      />
    </svg>
    <span>
      rising.sh <span class="product">/ Review</span>
    </span>
  </SiteLogo>
);

function Account(props: { user: User | null }) {
  return (
    <Show when={props.user} fallback={<Dialog trigger="Entrar" title="Entrar"><SignIn /></Dialog>}>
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

function Scheme() {
  return (
    <Button
      size="sm"
      variant="ghost"
      class="scheme"
      aria-label="Cambiar entre claro y oscuro"
      onClick={(event) => setScheme(getScheme() === "dark" ? "light" : "dark", centreOf(event.currentTarget))}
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

const SIGN_IN_ERRORS: Record<SignInError, string> = {
  expired: "El intento de entrar caducó. Prueba otra vez.",
  unavailable: "El servicio con el que intentaste entrar no responde. Prueba otra vez o usa el otro.",
  rejected: "No pudimos confirmar tu cuenta. Prueba otra vez o usa la otra opción.",
};

const SignInFailed = (props: { reason: string | null }) => (
  <EmptyState
    title={props.reason ? "No se pudo entrar" : "Entrar"}
    description={SIGN_IN_ERRORS[props.reason as SignInError]}
    actions={<SignIn />}
  />
);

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
