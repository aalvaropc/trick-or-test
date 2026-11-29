import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { collectProblems } from "./helpers/collectors.js";
import { recordHtmlFallbacks } from "./helpers/fallback-guard.js";
import { buildRouteList, SELF_LOADING_ROUTES, VIEWPORTS } from "./helpers/routes.js";

const verdictJson = readFileSync(
  new URL("../public/demo/before/verdict.json", import.meta.url),
  "utf8",
);
const routes = buildRouteList(verdictJson);

for (const viewport of VIEWPORTS) {
  for (const route of routes) {
    test(`16.12 ${route} has a clean console and network at ${viewport.name} (B5)`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      const problems = collectProblems(page);
      const htmlFallbacks = recordHtmlFallbacks(page);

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

      expect(problems.consoleErrors, "console errors").toEqual([]);
      expect(problems.pageErrors, "page errors").toEqual([]);
      expect(problems.failedRequests, "failed requests").toEqual([]);
      expect(problems.badResponses, "responses with status 400 or more").toEqual([]);
      expect(htmlFallbacks, "non-document responses answered with text/html").toEqual([]);
    });
  }
}

test("16.12 the page holds one icon link that serves an image (B5)", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("h1.page__title")).toBeVisible();

  const hrefs = await page
    .locator('link[rel="icon"]')
    .evaluateAll((links) => links.map((link) => (link as HTMLLinkElement).href));
  expect(hrefs, `link[rel="icon"] elements: ${hrefs.join(", ")}`).toHaveLength(1);

  const iconUrl = hrefs[0] ?? "";
  const response = await page.request.get(iconUrl);
  expect(response.status(), `status of the icon ${iconUrl}`).toBe(200);
  expect(response.headers()["content-type"] ?? "", `content-type of the icon ${iconUrl}`).toMatch(
    /^image\//,
  );
});
