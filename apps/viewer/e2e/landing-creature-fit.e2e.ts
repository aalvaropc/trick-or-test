import { expect, type Page, test } from "@playwright/test";
import { installOriginGuard } from "./helpers/origin-guard.js";

const ORIGIN = "http://127.0.0.1:4173";
const WIDE = { width: 1280, height: 800, drawing: 320 } as const;
const NARROW = { width: 375, height: 812, drawing: 200 } as const;
const STEPS = ["1 · Broken", "2 · Unnoticed", "3 · Caught"] as const;

async function open(page: Page, size: { width: number; height: number }): Promise<void> {
  await page.setViewportSize({ width: size.width, height: size.height });
  await page.goto("/#/");
  await page.reload();
  await expect(page.locator("h1.page__title")).toBeVisible();
  await expect(page.locator(".replay")).toBeVisible();
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => window.scrollTo(0, 0));
}

async function bounds(page: Page, selector: string) {
  const found = await page.locator(selector).first().boundingBox();
  if (found === null) throw new Error(`no box for ${selector}`);
  return found;
}

test("41.6 criteria 12.10 to 12.14, the first screen, the plate box and the height of the Replay, are those of today", async ({
  page,
}) => {
  const foreign = installOriginGuard(page, ORIGIN);
  for (const size of [WIDE, NARROW]) {
    await open(page, size);
    const frames = [];
    for (const label of STEPS) {
      const toggle = page.getByRole("button", { name: label, exact: true });
      await toggle.click();
      await expect(toggle).toHaveAttribute("aria-pressed", "true");
      await page.evaluate(() => window.scrollTo(0, 0));
      const where = `${size.width} ${label}`;
      const svg = await bounds(page, ".replay__plate-inner .creature svg");
      expect(svg.width, `${where} drawing width`).toBeCloseTo(size.drawing, 0);
      expect(svg.height, `${where} drawing height`).toBeCloseTo(size.drawing, 0);
      const frame = await bounds(page, ".replay__plate-inner");
      frames.push(frame);
      expect(frame.width, `${where} frame width`).toBeCloseTo(size.drawing + 16 + 2 + 8 + 2, 0);
      const controls = await bounds(page, ".replay__controls");
      expect(controls.y + controls.height, `${where} controls`).toBeLessThan(size.height);
      expect(frame.y + frame.height, `${where} plate`).toBeLessThan(size.height);
      if (size.width === WIDE.width) {
        const replay = await bounds(page, ".replay");
        expect(replay.height, `${where} replay`).toBeLessThanOrEqual(760);
      }
    }
    const [first, ...rest] = frames;
    if (first === undefined) throw new Error("no plate");
    for (const other of rest) {
      expect(other.x, `${size.width} left`).toBeCloseTo(first.x, 1);
      expect(other.y, `${size.width} top`).toBeCloseTo(first.y, 1);
      expect(other.width, `${size.width} width`).toBeCloseTo(first.width, 1);
      expect(other.height, `${size.width} height`).toBeCloseTo(first.height, 1);
    }
  }
  expect(foreign).toEqual([]);
});
