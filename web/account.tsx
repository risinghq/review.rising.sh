import "./account.css";

import { Avatar } from "@risinghq/ui/solid/avatar";
import { Button, LinkButton } from "@risinghq/ui/solid/button";
import { EmptyState } from "@risinghq/ui/solid/elements";
import { Dialog, Popover } from "@risinghq/ui/solid/overlay";
import { createSignal, Show } from "solid-js";

import type { User } from "../src/contract.ts";
import type { SignInError } from "../src/routes.ts";
import { errorMessage, signOut } from "./api.ts";
import { rememberLocation } from "./router.ts";

/** Returns to `from` after the sign-in, or to the open page. */
export function SignIn(props: { from?: string }) {
  const remember = () => rememberLocation(props.from ?? location.pathname + location.search + location.hash);
  return (
    <div class="sign-in">
      <div class="actions">
        <LinkButton variant="primary" href="/auth/google" onClick={remember}>
          Entrar con Google
        </LinkButton>
        <LinkButton href="/auth/github" onClick={remember}>
          Entrar con GitHub
        </LinkButton>
      </div>
      <p class="muted">Tus correcciones se publican con tu nombre público, bajo la licencia Apache 2.0.</p>
    </div>
  );
}

const SIGN_IN_ERRORS: Record<SignInError, string> = {
  expired: "El intento de entrar caducó. Prueba otra vez.",
  unavailable: "El servicio con el que intentaste entrar no responde. Prueba otra vez o usa el otro.",
  rejected: "No pudimos confirmar tu cuenta. Prueba otra vez o usa la otra opción.",
};

export const SignInPage = (props: { error: string | null }) => (
  <EmptyState
    title={props.error ? "No se pudo entrar" : "Entrar"}
    description={SIGN_IN_ERRORS[props.error as SignInError]}
    actions={<SignIn />}
  />
);

/** The header's account: who is signed in, or the way in. */
export function Account(props: { user: User | null }) {
  const [error, setError] = createSignal<string>();

  const leave = async () => {
    setError(undefined);

    try {
      await signOut();
      location.reload();
    } catch (cause) {
      setError(errorMessage(cause));
    }
  };
  return (
    <Show when={props.user} fallback={<Dialog trigger="Entrar" title="Entrar"><SignIn /></Dialog>}>
      {(user) => (
        <div class="account">
          <Popover
            variant="ghost"
            trigger={<Avatar name={user().name} />}
            title={<span class="account-name">{user().name}</span>}
          >
            <div class="account-actions">
              <span role="alert">{error()}</span>
              <Button pendingAnnouncement="Saliendo…" onClick={leave}>
                Salir
              </Button>
            </div>
          </Popover>
        </div>
      )}
    </Show>
  );
}
