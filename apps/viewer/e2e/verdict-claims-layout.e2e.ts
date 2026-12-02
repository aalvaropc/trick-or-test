import { expect, type Page, test } from "@playwright/test";

const RUNS = ["before", "after"] as const;
const OUTCOMES = ["held", "not-held-others", "not-held-none", "unchecked", "unknown"] as const;

const BONE_DIM = "rgb(185, 179, 166)";
const MIST = "rgb(122, 134, 153)";
const EMBER = "rgb(229, 72, 77)";
const VERDIGRIS = "rgb(76, 195, 138)";
const RULE = "rgb(42, 47, 56)";

async function open(page: Page, run: (typeof RUNS)[number], width: number) {
  await page.setViewportSize({ width, height: 900 });
  await page.goto(`/#/demo/${run}`);
  await expect(page.locator(".page[data-screen='verdict'] h1.page__title")).toBeVisible();
  await expect(page.locator(".claims .claim").first()).toBeAttached();
  await page.waitForLoadState("networkidle");
}

function css(page: Page, selector: string, property: string, pseudo?: string): Promise<string> {
  return page
    .locator(selector)
    .first()
    .evaluate((el, [p, ps]) => getComputedStyle(el, ps ?? null).getPropertyValue(p ?? ""), [
      property,
      pseudo,
    ] as const);
}

type Box = { top: number; bottom: number; left: number; right: number; width: number };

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
      };
    });
}

/** The y of the baseline of the first line of text inside an element, read with a zero-size probe. */
function baseline(page: Page, selector: string): Promise<number> {
  return page
    .locator(selector)
    .first()
    .evaluate((el) => {
      const probe = document.createElement("span");
      probe.style.cssText = "display:inline-block;width:0;height:0";
      el.insertBefore(probe, el.firstChild);
      const y = probe.getBoundingClientRect().bottom + window.scrollY;
      probe.remove();
      return y;
    });
}

/** The demo runs hold only some outcomes: rewrite the outcome of items in the first row. */
async function forceAllOutcomes(page: Page) {
  await page.evaluate((outcomes) => {
    const items = [...document.querySelectorAll(".claims .claim__item")];
    items.forEach((item, index) => {
      item.setAttribute("data-outcome", outcomes[index % outcomes.length] ?? "held");
    });
  }, OUTCOMES);
}

const px = (value: string) => Number.parseFloat(value);
const ROW = ".claims .claim";

for (const run of RUNS) {
  test.describe(`claims ${run}`, () => {
    test(`18.22 at 1280px a row shows the file in a 200px box in mist 14px, the name in the free width and the marks in a 364px box with 16px between marks, the three parts on one line sharing one baseline, with 12px marks, 20px between parts, 12px of padding above and below, a 1px rule above each row and one under the last row, and no row gap is read at this width (${run})`, async ({
      page,
    }) => {
      await open(page, run, 1280);
      const file = `${ROW} .claim__file`;
      expect((await box(page, file)).width).toBeCloseTo(200, 0);
      expect(await css(page, file, "font-size")).toBe("14px");
      expect(await css(page, file, "color")).toBe(MIST);
      expect(await css(page, file, "font-family")).toContain("JetBrains Mono");
      const marks = await box(page, `${ROW} .claim__marks`);
      expect(marks.width).toBeCloseTo(364, 0);
      expect(await css(page, `${ROW} .claim__marks`, "column-gap")).toBe("16px");
      const name = await box(page, `${ROW} .claim__name`);
      const fileBox = await box(page, file);
      expect(name.left - fileBox.right).toBeCloseTo(20, 0);
      expect(marks.left - name.right).toBeCloseTo(20, 0);
      expect(name.width).toBeGreaterThan(200);
      const fileY = await baseline(page, file);
      const nameY = await baseline(page, `${ROW} .claim__name`);
      const idY = await baseline(page, `${ROW} .claim__id`);
      expect(Math.abs(fileY - nameY)).toBeLessThanOrEqual(1);
      expect(Math.abs(fileY - idY)).toBeLessThanOrEqual(1);
      expect(await css(page, ROW, "column-gap")).toBe("20px");
      expect(await css(page, ROW, "padding-top")).toBe("12px");
      expect(await css(page, ROW, "padding-bottom")).toBe("12px");
      expect(await css(page, ROW, "border-top-width")).toBe("1px");
      expect(await css(page, ROW, "border-top-color")).toBe(RULE);
      const last = `${ROW}:last-child`;
      expect(await css(page, last, "border-bottom-width")).toBe("1px");
      expect(await css(page, last, "border-bottom-color")).toBe(RULE);
      expect(await css(page, ROW, "border-bottom-width")).toBe("0px");
      expect(await css(page, `${ROW} .claim__mark`, "width")).toBe("12px");
      expect(await css(page, `${ROW} .claim__mark`, "height")).toBe("12px");
      // One line: the three parts start at the same row.
      const tops = await page
        .locator(`${ROW}:first-child > *`)
        .evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().top)));
      expect(tops).toHaveLength(3);
      expect(new Set(tops).size).toBe(1);
    });

    test(`18.22 at 768px the file and the name share the first line, the marks are under the name in the second column, and the row gap between those two lines is 4px (${run})`, async ({
      page,
    }) => {
      await open(page, run, 768);
      const file = await box(page, `${ROW} .claim__file`);
      const name = await box(page, `${ROW} .claim__name`);
      const marks = await box(page, `${ROW} .claim__marks`);
      expect(Math.abs(file.top - name.top)).toBeLessThanOrEqual(8);
      expect(
        Math.abs(
          (await baseline(page, `${ROW} .claim__file`)) -
            (await baseline(page, `${ROW} .claim__name`)),
        ),
      ).toBeLessThanOrEqual(1);
      expect(marks.left).toBeCloseTo(name.left, 0);
      expect(marks.top).toBeGreaterThanOrEqual(name.bottom);
      expect(px(await css(page, ROW, "row-gap"))).toBe(4);
      expect(marks.top - name.bottom).toBeCloseTo(4, 0);
    });

    test(`18.22 the outcome colours and weights: a held mark is verdigris and its id bone-dim; a not-held outcome is ember, with its id bold when no test caught it; a not-checked or not-in-the-spec outcome is mist, mark and id (${run})`, async ({
      page,
    }) => {
      await open(page, run, 1280);
      await forceAllOutcomes(page);
      const expected = {
        held: [VERDIGRIS, BONE_DIM, "400"],
        "not-held-others": [EMBER, EMBER, "400"],
        "not-held-none": [EMBER, EMBER, "700"],
        unchecked: [MIST, MIST, "400"],
        unknown: [MIST, MIST, "400"],
      } as const;
      for (const outcome of OUTCOMES) {
        const item = `${ROW} .claim__item[data-outcome="${outcome}"]`;
        const [mark, id, weight] = expected[outcome];
        expect(await css(page, `${item} .claim__mark`, "color"), outcome).toBe(mark);
        expect(await css(page, `${item} .claim__id`, "color"), outcome).toBe(id);
        expect(await css(page, `${item} .claim__id`, "font-weight"), outcome).toBe(weight);
      }
    });

    test(`18.19 the legend lines of the claims block are data font 14px in bone-dim, 8px between a mark and its text and 24px between two entries (${run})`, async ({
      page,
    }) => {
      await open(page, run, 1280);
      const list = ".claims__legend";
      expect(await css(page, list, "font-size")).toBe("14px");
      expect(await css(page, list, "color")).toBe(BONE_DIM);
      expect(await css(page, list, "font-family")).toContain("JetBrains Mono");
      expect(await css(page, list, "column-gap")).toBe("24px");
      expect(await css(page, `${list} > li`, "column-gap")).toBe("8px");
      expect(await css(page, `${list} .claim__mark`, "width")).toBe("12px");
    });

    test(`18.31 the five claim marks differ in shape and not only in colour (${run})`, async ({
      page,
    }) => {
      await open(page, run, 1280);
      await forceAllOutcomes(page);
      const shapes: string[] = [];
      for (const outcome of OUTCOMES) {
        const mark = `${ROW} .claim__item[data-outcome="${outcome}"] .claim__mark`;
        const shape = await page
          .locator(mark)
          .first()
          .evaluate((el) => {
            const s = getComputedStyle(el);
            const before = getComputedStyle(el, "::before");
            return JSON.stringify([
              s.borderTopStyle,
              s.borderTopWidth,
              s.borderTopLeftRadius,
              s.backgroundColor === "rgba(0, 0, 0, 0)" ? "none" : "filled",
              before.content,
              before.transform,
            ]);
          });
        shapes.push(shape);
      }
      expect(new Set(shapes).size).toBe(5);
    });

    test(`18.26 under 768px the three parts of a row stack, each on its own line (${run})`, async ({
      page,
    }) => {
      await open(page, run, 375);
      const file = await box(page, `${ROW} .claim__file`);
      const name = await box(page, `${ROW} .claim__name`);
      const marks = await box(page, `${ROW} .claim__marks`);
      expect(name.top).toBeGreaterThanOrEqual(file.bottom);
      expect(marks.top).toBeGreaterThanOrEqual(name.bottom);
      expect(file.left).toBeCloseTo(name.left, 0);
      expect(marks.left).toBeCloseTo(name.left, 0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        375,
      );
    });
  });
}
