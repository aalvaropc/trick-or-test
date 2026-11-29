import { defineConfig, devices } from "@playwright/test";

// The preview server uses the fixed port 4173. Playwright cannot pick a free
// port at config time, and the baseURL and the webServer url must agree.
// `--host 127.0.0.1` keeps the listening address equal to that url, and
// `--strictPort` turns a busy port into a hard error instead of a silent move
// to another port. `reuseExistingServer` is false everywhere, locally and in
// CI, so a stale server is never tested by mistake. Run one Playwright task at
// a time.
const origin = "http://127.0.0.1:4173";

export default defineConfig({
  testDir: "./e2e",
  testMatch: "**/*.e2e.ts",
  fullyParallel: false,
  reporter: [["list"]],
  use: {
    baseURL: origin,
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "npm run preview -w trick-or-test-viewer -- --host 127.0.0.1 --port 4173 --strictPort",
    url: origin,
    reuseExistingServer: false,
    // The preview script builds the engine and the viewer first.
    timeout: 180_000,
  },
});
