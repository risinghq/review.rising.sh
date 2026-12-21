import "@risinghq/ui/theme.css";
import "@risinghq/ui/theme/components.css";
import "@fontsource-variable/source-serif-4";
import "@fontsource-variable/ibm-plex-sans";
import "@fontsource/ibm-plex-mono/400.css";
import "katex/dist/katex.min.css";
import "./app.css";

import { render } from "@solidjs/web";

import { App } from "./app.tsx";
import { restoreLocation } from "./router.ts";

restoreLocation();
render(() => <App />, document.getElementById("root")!);
