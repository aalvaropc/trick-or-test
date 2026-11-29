import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { installOriginGuard } from "./helpers/origin-guard.js";
import { buildRouteList, SELF_LOADING_ROUTES, VIEWPORTS } from "./helpers/routes.js";

const ORIGIN = "http://127.0.0.1:4173";

const verdictJson = readFileSync(
  new URL("../public/demo/before/verdict.json", import.meta.url),
  "utf8",
);
const routes = buildRouteList(verdictJson);

for (const viewport of VIEWPORTS) {
  for (const route of routes) {
    test(`16.9 ${route} has no running animation and no transition at ${viewport.name} under reduced motion (B2)`, async ({
      page,
    }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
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

      const reduced = await page.evaluate(
        () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
      );
      expect(reduced, "reduced motion is emulated").toBe(true);

      const running = await page.evaluate(() =>
        document
          .getAnimations()
          .filter((animation) => animation.playState === "running")
          .map((animation) => animation.id || animation.constructor.name),
      );
      expect(running, `${route} at ${viewport.name}: running animations`).toEqual([]);

      const transitioning = await page.evaluate(() =>
        [...document.querySelectorAll("*")]
          .filter((el) =>
            getComputedStyle(el)
              .transitionDuration.split(",")
              .some((value) => Number.parseFloat(value) > 0),
          )
          .map((el) => el.tagName.toLowerCase() + (el.className ? `.${String(el.className)}` : "")),
      );
      expect(transitioning, `${route} at ${viewport.name}: transitions`).toEqual([]);
      expect(foreign).toEqual([]);
    });
  }
}
