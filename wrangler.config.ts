import { defineWranglerConfig } from "wrangler/experimental-config";

// `cf deploy` reads the folder of the built page here. Everything else about the
// Worker is in cloudflare.config.ts.
export default defineWranglerConfig({
  assetsDirectory: "dist",
});
