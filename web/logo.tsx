import "./logo.css";

import { SiteLogo } from "@risinghq/ui/solid/shell";

export function Logo() {
  return (
    <SiteLogo href="/" aria-label="@caefisica, apuntes">
      <span class="cae-mark" aria-hidden="true" />
      <span>@caefisica <span class="product">/ apuntes</span></span>
    </SiteLogo>
  );
}
