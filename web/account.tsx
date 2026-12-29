import "./account.css";

import { Avatar } from "@risinghq/ui/solid/avatar";
import { Button, LinkButton } from "@risinghq/ui/solid/button";
import { Popover } from "@risinghq/ui/solid/overlay";
import { createSignal, Show } from "solid-js";

import type { User } from "../src/contract.ts";
import { SIGN_IN_PATH } from "../src/routes.ts";
import { errorMessage, signOut } from "./api.ts";
import { signInPath } from "./paths.ts";
import { url } from "./router.ts";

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
    <Show when={props.user} fallback={
      <Show when={url().pathname !== SIGN_IN_PATH}>
        <LinkButton variant="ghost" href={signInPath(url())}>Entrar</LinkButton>
      </Show>
    }>
      {(user) => (
        <div class="account">
          <Popover
            variant="ghost"
            trigger={<Avatar name={user().name} />}
            title={<span class="account-name">{user().name}</span>}
          >
            <div class="account-actions">
              <span role="alert">{error()}</span>
              <Button variant="ghost" pendingAnnouncement="Saliendo…" onClick={leave}>
                <span class="logout-icon" aria-hidden="true" />
                Cerrar sesión
              </Button>
            </div>
          </Popover>
        </div>
      )}
    </Show>
  );
}
