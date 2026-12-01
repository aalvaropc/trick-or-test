import { expect, test } from "@playwright/test";
import { installOriginGuard } from "./helpers/origin-guard.js";

const ORIGIN = "http://127.0.0.1:4173";

const WIDTHS = [375, 768, 1280] as const;
const HEIGHT = 812;

const STEPS = [
  { name: "Broken", label: "1 · Broken" },
  { name: "Unnoticed", label: "2 · Unnoticed" },
  { name: "Caught", label: "3 · Caught" },
] as const;

test("10.9 the Replay has no horizontal overflow at 375, 768 and 1280 in every Step", async ({
  page,
}) => {
  const foreign = installOriginGuard(page, ORIGIN);

  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: HEIGHT });
    await page.goto("/#/");
    await page.reload();
    await expect(page.locator("h1.page__title")).toBeVisible();
    await expect(page.locator(".replay")).toBeVisible();
    await page.waitForLoadState("networkidle");

    for (const step of STEPS) {
      const toggle = page.getByRole("button", { name: step.label, exact: true });
      await toggle.click();
      await expect(toggle, `${step.name} at ${width}`).toHaveAttribute("aria-pressed", "true");

      const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
      expect(scrollWidth, `${step.name} at ${width}`).toBeLessThanOrEqual(width);
    }
  }

  expect(foreign).toEqual([]);
});
