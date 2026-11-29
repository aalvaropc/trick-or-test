import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { installOriginGuard } from "./helpers/origin-guard.js";
import {
  buildRouteList,
  NAMED_MUTANT_ID,
  SELF_LOADING_ROUTES,
  VIEWPORTS,
} from "./helpers/routes.js";

const ORIGIN = "http://127.0.0.1:4173";

const verdictJson = readFileSync(
  new URL("../public/demo/before/verdict.json", import.meta.url),
  "utf8",
);
const routes = buildRouteList(verdictJson);

test("16.8 the route list has no duplicate and contains the named route (B1)", () => {
  expect(new Set(routes).size).toBe(routes.length);
  expect(routes.filter((route) => route === `#/mutant/${NAMED_MUTANT_ID}`)).toHaveLength(1);
});

for (const viewport of VIEWPORTS) {
  for (const route of routes) {
    test(`16.8 ${route} has no horizontal overflow at ${viewport.name} (B1)`, async ({ page }) => {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      const foreign = installOriginGuard(page, ORIGIN);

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

      const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
      expect(scrollWidth, `${route} at ${viewport.name}`).toBeLessThanOrEqual(viewport.width);
      expect(foreign).toEqual([]);
    });
  }
}
