// @ts-check
import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";

// https://astro.build/config
export default defineConfig({
  site: process.env.SITE_URL,
  integrations: process.env.SITE_URL ? [sitemap()] : [],
  devToolbar: { enabled: false },
  build: { inlineStylesheets: "always" },
});
