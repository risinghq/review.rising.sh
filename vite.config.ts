import { ui } from "@risinghq/ui/vite";
import solid from "@solidjs/vite-plugin";
import { defineConfig } from "vite";

import { WORKER_FIRST } from "./src/routes.ts";

// API=https://review.rising.sh bun run dev serves the page here against a deployed Worker.
const target = process.env.API ?? "http://localhost:8787";

export default defineConfig({
  plugins: [
    solid(),
    ui({ theme: "ledger", prefs: true }),
  ],
  server: { proxy: Object.fromEntries(WORKER_FIRST.map((path) => [path.replace("/*", "/"), { target, changeOrigin: true }])) },
});
