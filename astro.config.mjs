// @ts-check
import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";

const deployment = process.env.SITE_URL ? new URL(process.env.SITE_URL) : undefined;
export default defineConfig({
  site: deployment?.origin,
  base: deployment?.pathname,
  integrations: deployment ? [sitemap()] : [],
  devToolbar: { enabled: false },
  build: { inlineStylesheets: "always" },
});
