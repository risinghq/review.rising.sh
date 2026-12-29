import "./header.css";

import { SchemeToggle } from "@risinghq/ui/solid/prefs";
import { SiteHeader } from "@risinghq/ui/solid/shell";
import { Loading } from "solid-js";

import type { User } from "../src/contract.ts";
import { Account } from "./account.tsx";
import { Logo } from "./logo.tsx";

export function Header(props: { user: User | null }) {
  return (
    <SiteHeader
      logo={<Logo />}
      actions={
        <>
          <SchemeToggle label="Alternar el modo oscuro" />
          <Loading>
            <Account user={props.user} />
          </Loading>
        </>
      }
    />
  );
}
