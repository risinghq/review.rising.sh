import "@risinghq/ui/theme.css";
import "@risinghq/ui/theme/components.css";
import "@fontsource-variable/jost";
import "@fontsource/ibm-plex-mono/400.css";
import "./theme.css";
import "./utilities.css";

import { render } from "@solidjs/web";

import { App } from "./app.tsx";
import { restoreLocation } from "./router.ts";

restoreLocation();
render(() => <App />, document.getElementById("root")!);
