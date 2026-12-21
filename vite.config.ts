import { ui } from "@risinghq/ui/vite";
import solid from "@solidjs/vite-plugin";
import { defineConfig } from "vite";

import { WORKER_FIRST } from "./src/routes.ts";

// API=https://review.rising.sh bun run dev serves the page here against a deployed Worker.
const target = process.env.API ?? "http://localhost:8787";

export default defineConfig({
  plugins: [
    solid(),
    ui({
      theme: "ledger",
      // These parts build their data-slot names at run time, where the kit's pruner
      // does not see them. Their docs list every name.
      content: ["node_modules/@ui-sdk/solid/docs/components/{segmented-control,select}.md"],
    }),
  ],
  server: { proxy: Object.fromEntries(WORKER_FIRST.map((path) => [path.replace("/*", "/"), { target, changeOrigin: true }])) },
});
