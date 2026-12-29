import "./sign-in.css";

import { LinkButton } from "@risinghq/ui/solid/button";
import { Show } from "solid-js";

import type { User } from "../src/contract.ts";
import type { SignInError } from "../src/routes.ts";
import { readerReturn } from "./paths.ts";
import { rememberLocation, url, useTitle } from "./router.ts";

const SIGN_IN_ERRORS: Record<SignInError, string> = {
  expired: "El intento de entrar caducó. Prueba otra vez.",
  unavailable: "El servicio con el que intentaste entrar no responde. Prueba otra vez o usa el otro.",
  rejected: "No pudimos confirmar tu cuenta. Prueba otra vez o usa la otra opción.",
};

export function SignInPage(props: { user: User | null }) {
  const destination = () => readerReturn(url().searchParams.get("volver"));
  const remember = () => rememberLocation(destination());
  const error = () => {
    const code = url().searchParams.get("error");
    if (!code) return;
    return Object.hasOwn(SIGN_IN_ERRORS, code) ? SIGN_IN_ERRORS[code as SignInError] : "No se pudo entrar. Prueba otra vez.";
  };
  const title = () => props.user ? "Sesión iniciada" : "Entrar para corregir";
  useTitle(title);

  return (
    <section class="sign-in" aria-labelledby="sign-in-title">
      <h1 id="sign-in-title" tabindex={-1} autofocus>{title()}</h1>
      <Show when={!props.user} fallback={<p>{props.user?.name}</p>}>
        <Show when={error()}>{(message) => <p role="alert">{message()}</p>}</Show>
        <div class="providers">
          <LinkButton href="/auth/google" onClick={remember}>
            <span class="google-icon" aria-hidden="true" />
            Entrar con Google
          </LinkButton>
          <LinkButton href="/auth/github" onClick={remember}>
            <span class="github-icon" aria-hidden="true" />
            Entrar con GitHub
          </LinkButton>
        </div>
        <p class="muted">Tus correcciones se publican con tu nombre público, bajo la licencia Apache 2.0.</p>
      </Show>
      <a class="interface-link" href={destination()}>
        {destination() === "/" ? "Volver a los apuntes" : "Volver al capítulo"}
      </a>
    </section>
  );
}
