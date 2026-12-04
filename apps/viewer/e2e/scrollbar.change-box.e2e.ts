import { expect, type Page, test } from "@playwright/test";
import { NAMED_MUTANT_ID } from "./helpers/routes.js";

/**
 * The longest line of the named mutant's change is 46 characters, which fits the box at 1280, so
 * the scroll at 1280 is read on the planted bug of the `before` run with the longest line (94).
 */
const WIDE_MUTANT_ID = "oath-6.4-express-free-over-threshold";

const SIZES = [
  { width: 375, height: 812, scroller: NAMED_MUTANT_ID },
  { width: 1280, height: 800, scroller: WIDE_MUTANT_ID },
] as const;

/** `scrollbar-color: var(--mist) var(--ink)` as the browser computes it. */
const MIST_ON_INK = "rgb(122, 134, 153) rgb(12, 14, 18)";

const SPECIMEN = ".page[data-screen='specimen']";
const ROWS = `${SPECIMEN} .specimen__change-box .specimen__change-rows`;

async function open(page: Page, width: number, height: number, id: string) {
  await page.setViewportSize({ width, height });
  await page.goto("/#/demo/before");
  await expect(page.locator(".page[data-screen='verdict'] h1.page__title")).toBeVisible();
  await page.evaluate((mutant) => {
    window.location.hash = `#/mutant/${mutant}`;
  }, id);
  await expect(page.locator(`${ROWS} .specimen__change-row`).first()).toBeVisible();
  await page.waitForLoadState("networkidle");
}

for (const size of SIZES) {
  const where = `${size.width}x${size.height}`;

  test(`10.13 the Change box of ${size.scroller} scrolls sideways on its own (${where})`, async ({
    page,
  }) => {
    await open(page, size.width, size.height, size.scroller);
    const rows = page.locator(ROWS);
    const shape = await rows.evaluate((el) => ({
      overflowX: getComputedStyle(el).overflowX,
      scroll: el.scrollWidth,
      client: el.clientWidth,
    }));
    expect(shape.overflowX).toBe("auto");
    expect(shape.scroll).toBeGreaterThan(shape.client);
    const moved = await rows.evaluate((el) => {
      el.scrollLeft = el.scrollWidth;
      return el.scrollLeft;
    });
    expect(moved).toBeGreaterThan(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      size.width,
    );
  });

  test(`10.13 the scrollbar of the Change box of ${NAMED_MUTANT_ID} takes the mist and ink tokens and is thin (${where})`, async ({
    page,
  }) => {
    await open(page, size.width, size.height, NAMED_MUTANT_ID);
    const style = await page.locator(ROWS).evaluate((el) => ({
      colour: getComputedStyle(el).scrollbarColor,
      width: getComputedStyle(el).scrollbarWidth,
    }));
    expect(style.colour).toBe(MIST_ON_INK);
    expect(style.width).toBe("thin");
  });
}
