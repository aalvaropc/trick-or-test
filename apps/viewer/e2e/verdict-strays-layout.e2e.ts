import { expect, type Page, test } from "@playwright/test";

const RUNS = ["before", "after"] as const;

const BONE_DIM = "rgb(185, 179, 166)";
const MIST = "rgb(122, 134, 153)";
const EMBER = "rgb(229, 72, 77)";
const RULE = "rgb(42, 47, 56)";

async function open(page: Page, run: (typeof RUNS)[number], width: number) {
  await page.setViewportSize({ width, height: 900 });
  await page.goto(`/#/demo/${run}`);
  await expect(page.locator(".page[data-screen='verdict'] h1.page__title")).toBeVisible();
  await expect(page.locator(".strays .stray-row").first()).toBeAttached();
  await page.waitForLoadState("networkidle");
}

function css(page: Page, selector: string, property: string): Promise<string> {
  return page
    .locator(selector)
    .first()
    .evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), property);
}

type Box = {
  top: number;
  bottom: number;
  left: number;
  right: number;
  width: number;
  height: number;
};

function box(page: Page, selector: string): Promise<Box> {
  return page
    .locator(selector)
    .first()
    .evaluate((el) => {
      const r = el.getBoundingClientRect();
      return {
        top: r.top + window.scrollY,
        bottom: r.bottom + window.scrollY,
        left: r.left,
        right: r.right,
        width: r.width,
        height: r.height,
      };
    });
}

const ROW = ".strays .stray-row";

for (const run of RUNS) {
  test.describe(`strays ${run}`, () => {
    test(`18.23 a stray row has the 48px drawing, the 22px display name (line height 1.2) with the 14px kind in bone-dim directly under it, with no gap between the two, in a 330px box, the squares of 10px with 3px between and 4px above the line under them, the count at the right without wrapping, 12px of padding above and below, 18px between parts centred on the cross axis, a 1px rule above each row and one under the last row (${run})`, async ({
      page,
    }) => {
      await open(page, run, 1280);
      const drawing = await box(page, `${ROW} .species-legend svg`);
      expect(drawing.width).toBeCloseTo(48, 0);
      expect(drawing.height).toBeCloseTo(48, 0);
      const name = await box(page, `${ROW} .stray-row__name`);
      expect(name.width).toBeCloseTo(330, 0);
      const species = `${ROW} .stray-row__species`;
      expect(await css(page, species, "font-size")).toBe("22px");
      expect(await css(page, species, "font-family")).toContain("IM Fell English");
      expect(Number.parseFloat(await css(page, species, "line-height"))).toBeCloseTo(26.4, 1);
      const kind = `${ROW} .stray-row__kind`;
      expect(await css(page, kind, "font-size")).toBe("14px");
      expect(await css(page, kind, "color")).toBe(BONE_DIM);
      const speciesBox = await box(page, species);
      const kindBox = await box(page, kind);
      expect(kindBox.top - speciesBox.bottom).toBeCloseTo(0, 0);
      const square = `${ROW} .stray-square`;
      expect(await css(page, square, "width")).toBe("10px");
      expect(await css(page, square, "height")).toBe("10px");
      expect(await css(page, `${ROW} .stray-row__squares`, "column-gap")).toBe("3px");
      expect(await css(page, `${ROW} .stray-row__squares`, "row-gap")).toBe("3px");
      const line = `${ROW} .stray-row__through-line`;
      const squares = await box(page, `${ROW} .stray-row__squares`);
      const lineBox = await box(page, line);
      expect(lineBox.top - squares.bottom).toBeCloseTo(4, 0);
      const count = `${ROW} .stray-row__count`;
      expect(await css(page, count, "white-space")).toBe("nowrap");
      const countBox = await box(page, count);
      const rowBox = await box(page, ROW);
      expect(rowBox.right - countBox.right).toBeLessThanOrEqual(1);
      expect(countBox.height).toBeLessThan(30);
      expect(await css(page, ROW, "padding-top")).toBe("12px");
      expect(await css(page, ROW, "padding-bottom")).toBe("12px");
      expect(await css(page, ROW, "column-gap")).toBe("18px");
      expect(await css(page, ROW, "align-items")).toBe("center");
      expect(await css(page, ROW, "border-top-width")).toBe("1px");
      expect(await css(page, ROW, "border-top-color")).toBe(RULE);
      expect(await css(page, `${ROW}:last-child`, "border-bottom-width")).toBe("1px");
      expect(await css(page, `${ROW}:last-child`, "border-bottom-color")).toBe(RULE);
      expect(await css(page, ROW, "border-bottom-width")).toBe("0px");
      const drawingBox = await box(page, `${ROW} .species-legend`);
      expect(name.left - drawingBox.right).toBeCloseTo(18, 0);
    });

    test(`18.23 a caught square is filled with mist and a square that got through with ember, with no outline of another colour (${run})`, async ({
      page,
    }) => {
      await open(page, run, 1280);
      const caught = page.locator(`${ROW} .stray-square[data-state="caught"]`).first();
      if ((await caught.count()) > 0) {
        expect(await caught.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(MIST);
        expect(await caught.evaluate((el) => getComputedStyle(el).borderTopWidth)).toBe("0px");
      }
      const through = page.locator(`${ROW} .stray-square[data-state="through"]`).first();
      if ((await through.count()) > 0) {
        expect(await through.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(EMBER);
        expect(await through.evaluate((el) => getComputedStyle(el).borderTopWidth)).toBe("0px");
      }
      expect((await caught.count()) + (await through.count())).toBeGreaterThan(0);
    });

    test(`18.23 the got through line is ember and bold and each stray link is at least 44px high (${run})`, async ({
      page,
    }) => {
      await open(page, run, 1280);
      const through = page.locator(`${ROW} .stray-row__through`);
      if ((await through.count()) > 0) {
        expect(await css(page, `${ROW} .stray-row__through`, "color")).toBe(EMBER);
        expect(await css(page, `${ROW} .stray-row__through`, "font-weight")).toBe("700");
      }
      const heights = await page
        .locator(`${ROW} .stray-row__links a`)
        .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().height));
      for (const height of heights) expect(height).toBeGreaterThanOrEqual(44);
    });

    test(`18.24 the foot starts 48px under the last block with 18px of padding and a 1px rule above (${run})`, async ({
      page,
    }) => {
      await open(page, run, 1280);
      const foot = ".verdict__foot";
      await expect(page.locator(foot)).toBeAttached();
      expect(await css(page, foot, "padding-top")).toBe("18px");
      expect(await css(page, foot, "border-top-width")).toBe("1px");
      expect(await css(page, foot, "border-top-color")).toBe(RULE);
      expect(await css(page, foot, "font-size")).toBe("14px");
      expect(await css(page, foot, "color")).toBe(MIST);
      expect(await css(page, `${foot} .verdict__foot-note`, "color")).toBe(BONE_DIM);
      const last = await box(page, ".strays");
      const footBox = await box(page, foot);
      expect(footBox.top - last.bottom).toBeCloseTo(48, 0);
    });

    test(`18.26 under 768px the parts of a row stack, and the row gap between them is 8px (${run})`, async ({
      page,
    }) => {
      await open(page, run, 375);
      const drawing = await box(page, `${ROW} .species-legend`);
      const name = await box(page, `${ROW} .stray-row__name`);
      const marks = await box(page, `${ROW} .stray-row__marks`);
      const count = await box(page, `${ROW} .stray-row__count`);
      expect(name.top).toBeGreaterThanOrEqual(drawing.bottom);
      expect(marks.top).toBeGreaterThanOrEqual(name.bottom);
      expect(count.top).toBeGreaterThanOrEqual(marks.bottom);
      expect(await css(page, ROW, "row-gap")).toBe("8px");
      expect(name.top - drawing.bottom).toBeCloseTo(8, 0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        375,
      );
    });
  });
}
