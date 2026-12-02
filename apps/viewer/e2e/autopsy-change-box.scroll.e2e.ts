import { expect, type Page, test } from "@playwright/test";
import { NAMED_MUTANT_ID } from "./helpers/routes.js";

const SIZES = [
  { width: 375, height: 812 },
  { width: 1280, height: 800 },
] as const;
const RUNS = ["before", "after"] as const;

/** StrykerJS empties the body of `priceCart` (src/price.ts, lines 45 to 55): a change on several lines. */
const BLOCK_MUTANT_ID = "82220b97cf01940fa9ba9dd8165d48fa";
const MUTANTS = [
  { name: "several lines", id: BLOCK_MUTANT_ID },
  { name: "one line", id: NAMED_MUTANT_ID },
] as const;

const INK = "rgb(12, 14, 18)";
const EMBER = "rgb(229, 72, 77)";
const MIST = "rgb(122, 134, 153)";

const SPECIMEN = ".page[data-screen='specimen']";
const BOX = `${SPECIMEN} .specimen__change-box`;

async function open(
  page: Page,
  run: (typeof RUNS)[number],
  width: number,
  height: number,
  id: string,
) {
  await page.setViewportSize({ width, height });
  await page.goto(`/#/demo/${run}`);
  await expect(page.locator(".page[data-screen='verdict'] h1.page__title")).toBeVisible();
  await page.evaluate((mutant) => {
    window.location.hash = `#/mutant/${mutant}`;
  }, id);
  await expect(page.locator(`${BOX} .specimen__change-row`).first()).toBeVisible();
  await page.waitForLoadState("networkidle");
}

for (const run of RUNS) {
  for (const size of SIZES) {
    for (const mutant of MUTANTS) {
      const where = `${run} ${size.width} ${mutant.name}`;

      test(`27.4 an added row has the ink background and an ember + sign, other rows do not, and the two words are mist (${where})`, async ({
        page,
      }) => {
        await open(page, run, size.width, size.height, mutant.id);
        const rows = await page.locator(`${BOX} .specimen__change-row`).evaluateAll((els) =>
          els.map((el) => ({
            sign: el.querySelector(".specimen__change-sign")?.textContent ?? "",
            dataSign: el.getAttribute("data-sign"),
            background: getComputedStyle(el).backgroundColor,
            signColour: getComputedStyle(el.querySelector(".specimen__change-sign") as Element)
              .color,
          })),
        );
        const added = rows.filter((r) => r.sign === "+");
        expect(added.length).toBeGreaterThan(0);
        for (const row of rows) expect(row.dataSign).toBe(row.sign);
        for (const row of added) {
          expect(row.background).toBe(INK);
          expect(row.signColour).toBe(EMBER);
        }
        for (const row of rows.filter((r) => r.sign !== "+")) {
          expect(row.background).not.toBe(INK);
        }
        const states = page.locator(`${BOX} .specimen__change-state`);
        await expect(states).toHaveText(["the original", "with the bug"]);
        for (const colour of await states.evaluateAll((els) =>
          els.map((el) => getComputedStyle(el).color),
        )) {
          expect(colour).toBe(MIST);
        }
      });

      test(`24.12 the rows scroll together: every row is as wide as the widest line, no line cell scrolls and the page does not scroll sideways (${where})`, async ({
        page,
      }) => {
        await open(page, run, size.width, size.height, mutant.id);
        const shape = await page.locator(`${BOX} .specimen__change-rows`).evaluate((el) => ({
          overflowX: getComputedStyle(el).overflowX,
          client: el.clientWidth,
          body: (el.querySelector("tbody") as HTMLElement).getBoundingClientRect().width,
          rows: [...el.querySelectorAll(".specimen__change-row")].map(
            (r) => r.getBoundingClientRect().width,
          ),
          cells: [...el.querySelectorAll<HTMLElement>(".specimen__change-line")].map((c) => ({
            scroll: c.scrollWidth,
            client: c.clientWidth,
          })),
        }));
        expect(shape.overflowX).toBe("auto");
        expect(shape.body).toBeGreaterThanOrEqual(shape.client - 1);
        for (const width of shape.rows) expect(Math.abs(width - shape.body)).toBeLessThanOrEqual(1);
        for (const cell of shape.cells) expect(cell.scroll).toBeLessThanOrEqual(cell.client + 1);
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
          size.width,
        );
      });
    }

    test(`24.4 24.12 a change on several lines keeps its indentation, and scrolling moves every line together and not the label (${run} ${size.width})`, async ({
      page,
    }) => {
      await open(page, run, size.width, size.height, BLOCK_MUTANT_ID);
      const removed = page.locator(`${BOX} .specimen__change-row[data-sign="-"] code`);
      expect(await removed.count()).toBe(11);
      const texts = await removed.allTextContents();
      expect(texts[0]?.startsWith("export function priceCart(")).toBe(true);
      for (const text of texts.slice(1, -1)) expect(text.startsWith("  ")).toBe(true);
      expect(texts.at(-1)).toBe("}");

      const scroller = page.locator(`${BOX} .specimen__change-rows`);
      const labelBefore = await page
        .locator(`${BOX} .specimen__where`)
        .evaluate((el) => el.getBoundingClientRect().left);
      const lefts = async () =>
        page
          .locator(`${BOX} .specimen__change-row`)
          .evaluateAll((els) =>
            els.map((el) => (el.querySelector("code") as Element).getBoundingClientRect().left),
          );
      const scrolls = await scroller.evaluate((el) => el.scrollWidth > el.clientWidth);
      if (size.width < 768) expect(scrolls).toBe(true);
      await scroller.evaluate((el) => {
        el.scrollLeft = el.scrollWidth;
      });
      const after = await lefts();
      for (const left of after) expect(Math.abs(left - (after[0] ?? 0))).toBeLessThanOrEqual(1);
      const labelAfter = await page
        .locator(`${BOX} .specimen__where`)
        .evaluate((el) => el.getBoundingClientRect().left);
      expect(labelAfter).toBe(labelBefore);
    });
  }
}
