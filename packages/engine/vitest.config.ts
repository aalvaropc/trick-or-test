import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    name: "engine",
    testTimeout: 20000,
    setupFiles: ["test/setup.ts", "test/git-env.setup.ts"],
    include: ["test/**/*.test.ts"],
    exclude: ["test/e2e/**", "test/fixtures/**", "**/node_modules/**", "**/dist/**"],
  },
});
