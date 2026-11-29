import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  base: "/trick-or-test/",
  plugins: [react()],
  build: {
    // Vite inlines small files as data: URIs. The favicon must stay a file under assets/.
    assetsInlineLimit: (filePath: string) =>
      filePath.endsWith("/src/assets/favicon.svg") ? false : undefined,
  },
});
