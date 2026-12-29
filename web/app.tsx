import "./app.css";

import { Button, LinkButton } from "@risinghq/ui/solid/button";
import { EmptyState, Skeleton } from "@risinghq/ui/solid/elements";
import { Site } from "@risinghq/ui/solid/shell";
import { createMemo, Errored, lazy, Loading, Match, onSettled, Switch } from "solid-js";

import { SIGN_IN_PATH } from "../src/routes.ts";
import { SignInPage } from "./sign-in.tsx";
import { ApiError, getSource, getUser } from "./api.ts";
import { Library } from "./library.tsx";
import { Header } from "./header.tsx";
import { chapterAt, signInPath } from "./paths.ts";
import { startRouter, url } from "./router.ts";

const Reader = lazy(() => import("./reader.tsx"), { export: "Reader" });

export function App() {
  onSettled(startRouter);
  // Reading needs no account, so a failed lookup leaves the person signed out.
  const user = createMemo(() => getUser().catch(() => null));
  const path = createMemo(() => url().pathname);
  const source = createMemo(() => chapterAt(path()));

  return (
    <Site>
      <Header user={user()} />
      <main>
        <Errored fallback={(error, reset) => <Failure error={error()} reset={reset} />}>
          <Loading fallback={<Placeholder />} on={path()}>
            <Switch fallback={<NotFound />}>
              <Match when={path() === "/"}>
                <Library />
              </Match>
              <Match when={path() === SIGN_IN_PATH}>
                <SignInPage user={user()} />
              </Match>
              <Match when={source()}>
                {(id) => {
                  const chapter = createMemo(() => getSource(id()));
                  return <Reader chapter={chapter()} user={user()} />;
                }}
              </Match>
            </Switch>
          </Loading>
        </Errored>
      </main>
    </Site>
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

function Failure(props: { error: unknown; reset: () => void }) {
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
        <EmptyState
          title="Estos apuntes aún no son públicos"
          description="Entra para leerlos y ayudar a revisarlos."
          actions={<LinkButton href={signInPath(url())}>Entrar</LinkButton>}
        />
      </Match>
    </Switch>
  );
}
