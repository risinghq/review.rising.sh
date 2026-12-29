import "./logo.css";

import { SiteLogo } from "@risinghq/ui/solid/shell";

export function Logo() {
  return (
    <SiteLogo href="/" aria-label="caefísica, apuntes">
      <span class="cae-mark" aria-hidden="true" />
      <span>caefísica <span class="product">/ apuntes</span></span>
    </SiteLogo>
  );
}
