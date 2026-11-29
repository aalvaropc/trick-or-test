import { mkdirSync, readFileSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";
import { buildRouteList, SELF_LOADING_ROUTES, VIEWPORTS } from "./helpers/routes.js";

const verdictJson = readFileSync(
  new URL("../public/demo/before/verdict.json", import.meta.url),
  "utf8",
);
const routes = buildRouteList(verdictJson);
const screenshotDir = fileURLToPath(new URL("../e2e-screenshots/", import.meta.url));

function safeName(route: string, viewportName: string): string {
  return `${route.replace(/[^A-Za-z0-9.-]/g, "_")}-${viewportName}.png`;
}

mkdirSync(screenshotDir, { recursive: true });

for (const viewport of VIEWPORTS) {
  for (const route of routes) {
    test(`16.13 ${route} screenshot at ${viewport.name} (B6)`, async ({ page }) => {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });

      if (SELF_LOADING_ROUTES.includes(route)) {
        await page.goto(`/${route}`);
      } else {
        await page.goto("/#/demo/before");
        await expect(page.locator("h1.page__title")).toBeVisible();
        await page.waitForLoadState("networkidle");
        await page.evaluate((hash) => {
          window.location.hash = hash;
        }, route);
      }

      await expect(page.locator("h1.page__title")).toBeVisible();
      if (route.startsWith("#/mutant/")) {
        await expect(page.locator(".specimen__section").first()).toBeVisible();
      }
      await page.waitForLoadState("networkidle");

      const path = `${screenshotDir}${safeName(route, viewport.name)}`;
      await page.screenshot({ fullPage: true, path });

      expect(statSync(path).size, `size of ${path}`).toBeGreaterThan(0);
    });
  }
}
