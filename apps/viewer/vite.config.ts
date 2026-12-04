import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

/**
 * Vite inlines small files as data: URIs. The favicon and the two tab icons of the verdict
 * (haunted-tab 1.7) must stay files under assets/. `vitest.config.ts` uses the same rule, so the
 * tests import the icons as the build does.
 */
export const keepIconsAsFiles = (filePath: string): false | undefined =>
  /\/src\/assets\/favicon(?:-survivor|-bones)?\.svg$/.test(filePath) ? false : undefined;

export default defineConfig({
  base: "/trick-or-test/",
  plugins: [react()],
  build: {
    assetsInlineLimit: keepIconsAsFiles,
  },
});
