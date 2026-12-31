import "@risinghq/ui/theme.css";
import "@risinghq/ui/theme/brands/ledger.css";
import "@fontsource-variable/jost";
import "@fontsource/ibm-plex-mono/400.css";
import "./theme.css";
import "./utilities.css";

import { WordsProvider } from "@risinghq/ui/solid/words";
import { SPANISH } from "@risinghq/ui/words/es";
import { render } from "@solidjs/web";

import { App } from "./app.tsx";
import { restoreLocation } from "./router.ts";

restoreLocation();
render(
  () => (
    <WordsProvider words={SPANISH}>
      <App />
    </WordsProvider>
  ),
  document.getElementById("root")!,
);
