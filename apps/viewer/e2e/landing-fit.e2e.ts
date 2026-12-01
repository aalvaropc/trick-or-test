import { expect, test } from "@playwright/test";
import { installOriginGuard } from "./helpers/origin-guard.js";
import { VIEWPORTS } from "./helpers/routes.js";

const ORIGIN = "http://127.0.0.1:4173";

// Order of criterion 3.11 at 375 px.
const BLOCKS = [
  ".replay__controls",
  ".replay__plate",
  ".replay__heading",
  ".replay__promise",
  ".replay__marks-panel",
] as const;

test("3.11 Landing fits with no horizontal overflow at 1280x800 and 375x812", async ({ page }) => {
  const foreign = installOriginGuard(page, ORIGIN);

  for (const viewport of VIEWPORTS) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await page.goto("/#/");
    await expect(page.locator("h1.page__title")).toBeVisible();
    await expect(page.locator(".replay")).toBeVisible();
    await page.waitForLoadState("networkidle");

    const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(scrollWidth, `Landing at ${viewport.name}`).toBeLessThanOrEqual(viewport.width);

    if (viewport.width !== 375) continue;

    const tops: number[] = [];
    for (const selector of BLOCKS) {
      const box = await page.locator(selector).first().boundingBox();
      expect(box, `${selector} at ${viewport.name}`).not.toBeNull();
      tops.push(box?.y ?? Number.NaN);
    }
    for (let i = 1; i < tops.length; i++) {
      expect(tops[i], `${BLOCKS[i]} below ${BLOCKS[i - 1]}`).toBeGreaterThan(tops[i - 1] ?? 0);
    }
  }

  expect(foreign).toEqual([]);
});
