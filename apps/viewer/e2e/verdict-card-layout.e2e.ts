import { expect, type Page, test } from "@playwright/test";

const SIZES = [
  { width: 375, height: 812 },
  { width: 768, height: 812 },
  { width: 1280, height: 800 },
] as const;
const RUNS = ["before", "after"] as const;

const BONE = "rgb(233, 226, 208)";
const BONE_DIM = "rgb(185, 179, 166)";
const MIST = "rgb(122, 134, 153)";
const INK = "rgb(12, 14, 18)";
const EMBER = "rgb(229, 72, 77)";
const VERDIGRIS = "rgb(76, 195, 138)";
const RULE = "rgb(42, 47, 56)";
const PLATE = "rgb(16, 18, 24)";

async function open(page: Page, run: (typeof RUNS)[number], width: number, height: number) {
  await page.setViewportSize({ width, height });
  await page.goto(`/#/demo/${run}`);
  await expect(page.locator(".page[data-screen='verdict'] h1.page__title")).toBeVisible();
  await expect(page.locator(".verdict__figures")).toBeVisible();
  await page.waitForLoadState("networkidle");
}

function css(page: Page, selector: string, property: string): Promise<string> {
  return page
    .locator(selector)
    .first()
    .evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), property);
}

function box(page: Page, selector: string) {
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

const px = (value: string) => Number.parseFloat(value);
const CARD = "article.verdict__card";

for (const run of RUNS) {
  for (const size of SIZES) {
    const where = `${run} ${size.width}`;
    test.describe(where, () => {
      test.beforeEach(async ({ page }) => {
        await open(page, run, size.width, size.height);
        await expect(page.locator(CARD)).toHaveCount(1);
      });

      test(`18.4 from 1024px two columns in the ratio 1 to 1.3 with a 48px column gap, a 28px row gap and a card at least 520px wide, one column under (${where})`, async ({
        page,
      }) => {
        const area = ".verdict__area";
        const columns = (await css(page, area, "grid-template-columns")).split(" ");
        expect(px(await css(page, area, "row-gap"))).toBe(28);
        expect(px(await css(page, area, "margin-top"))).toBe(24);
        if (size.width >= 1024) {
          expect(columns).toHaveLength(2);
          expect(px(await css(page, area, "column-gap"))).toBe(48);
          const left = await box(page, ".verdict__left");
          const card = await box(page, CARD);
          expect(card.width).toBeGreaterThanOrEqual(520);
          expect(card.width / left.width).toBeCloseTo(1.3, 1);
        } else {
          expect(columns).toHaveLength(1);
        }
      });

      test(`18.5 without a card the left column takes the full width (${where})`, async ({
        page,
      }) => {
        await page.evaluate(() => {
          document.querySelector("article.verdict__card")?.remove();
          document.querySelector(".verdict__area")?.removeAttribute("data-card");
        });
        const area = await box(page, ".verdict__area");
        const left = await box(page, ".verdict__left");
        expect(left.width).toBeCloseTo(area.width, 0);
        expect(left.left).toBeCloseTo(area.left, 0);
      });

      test(`18.6 the document order is run line, card, Lead, Figures, and the wide layout puts the card at the right (${where})`, async ({
        page,
      }) => {
        const tops = [];
        for (const selector of [
          "p.verdict__run-line",
          CARD,
          "p.verdict__lead",
          "dl.verdict__figures",
        ]) {
          tops.push(await box(page, selector));
        }
        const order = await page.evaluate(() => {
          const all = Array.from(
            document.querySelectorAll(
              "p.verdict__run-line, article.verdict__card, p.verdict__lead, dl.verdict__figures",
            ),
          );
          return all.map(
            (el) => el.tagName.toLowerCase() + (el.className ? `.${el.className}` : ""),
          );
        });
        expect(order).toEqual([
          "p.verdict__run-line",
          "article.verdict__card",
          "p.verdict__lead",
          "dl.verdict__figures",
        ]);
        const [, card, lead, figures] = tops;
        if (size.width >= 1024) {
          expect(card?.left).toBeGreaterThan(lead?.right ?? 0);
          expect(card?.top).toBeCloseTo(lead?.top ?? 0, 0);
          expect(figures?.top).toBeGreaterThan(lead?.bottom ?? 0);
        } else {
          expect(card?.bottom).toBeLessThanOrEqual((lead?.top ?? 0) + 1);
        }
      });

      test(`18.12 the card is a panel with a 1px rule border, 4px radius, plate background and 20px of padding (${where})`, async ({
        page,
      }) => {
        expect(await css(page, CARD, "border-top-width")).toBe("1px");
        expect(await css(page, CARD, "border-top-color")).toBe(RULE);
        expect(await css(page, CARD, "border-top-left-radius")).toBe("4px");
        expect(await css(page, CARD, "background-color")).toBe(PLATE);
        for (const side of ["top", "right", "bottom", "left"]) {
          expect(await css(page, CARD, `padding-${side}`)).toBe("20px");
        }
        const plate = await box(page, ".verdict__card-plate");
        const body = await box(page, ".verdict__card-body");
        if (size.width >= 768) {
          expect(body.left).toBeGreaterThan(plate.right);
          expect(body.left - plate.right).toBeCloseTo(24, 0);
          expect(px(await css(page, CARD, "column-gap"))).toBe(24);
          expect(px(await css(page, CARD, "row-gap"))).toBe(16);
        }
      });

      test(`18.13 the creature frame is a double frame, the svg is 200px, the state text is 14px centred, the link is a 48px bone button (${where})`, async ({
        page,
      }) => {
        const outer = `${CARD} .specimen__plate`;
        expect(await css(page, outer, "border-top-width")).toBe("1px");
        expect(await css(page, outer, "border-top-color")).toBe(RULE);
        expect(await css(page, outer, "padding-top")).toBe("4px");
        expect(await css(page, outer, "background-color")).toBe(INK);
        const inner = `${outer} .creature`;
        expect(await css(page, inner, "border-top-width")).toBe("1px");
        expect(await css(page, inner, "border-top-color")).toBe(RULE);
        expect(await css(page, inner, "padding-top")).toBe("8px");
        const svg = await box(page, `${outer} svg`);
        expect(svg.width).toBe(200);
        expect(svg.height).toBe(200);
        const state = ".verdict__card-state";
        expect(await css(page, state, "font-size")).toBe("14px");
        expect(await css(page, state, "text-align")).toBe("center");
        const cta = ".verdict__card-cta";
        const link = await box(page, cta);
        const part = await box(page, ".verdict__card-plate");
        expect(link.height).toBe(48);
        expect(link.width).toBeCloseTo(part.width, 0);
        expect(await css(page, cta, "background-color")).toBe(BONE);
        expect(await css(page, cta, "color")).toBe(INK);
        expect(await css(page, cta, "font-weight")).toBe("600");
        expect(await css(page, cta, "border-top-left-radius")).toBe("4px");
      });

      test(`18.14 the card head, the note, the Criterion_Text at 22px and the list of the three parts (${where})`, async ({
        page,
      }) => {
        const seal = await box(page, ".verdict__card-head .seal__drawing");
        expect(seal.width).toBe(28);
        expect(seal.height).toBe(28);
        const id = ".verdict__card-id";
        expect(await css(page, id, "font-weight")).toBe("700");
        const status = await page.locator(id).first().getAttribute("data-status");
        expect(await css(page, id, "color")).toBe(status === "guarded" ? VERDIGRIS : EMBER);
        expect(await css(page, ".verdict__card-req", "color")).toBe(MIST);
        const text = ".verdict__card-text";
        expect(await css(page, text, "font-family")).toContain("IM Fell English");
        expect(await css(page, text, "font-size")).toBe("22px");
        expect(px(await css(page, text, "line-height"))).toBeCloseTo(27.72, 1);
        const note = ".verdict__card-note";
        if ((await page.locator(note).count()) > 0) {
          expect(await css(page, note, "font-size")).toBe("14px");
          expect(await css(page, note, "color")).toBe(BONE_DIM);
        }
        const list = ".verdict__card-facts";
        expect(await css(page, list, "border-top-width")).toBe("1px");
        expect(await css(page, list, "border-top-color")).toBe(RULE);
        expect(px(await css(page, list, "row-gap"))).toBe(12);
        const term = `${list} dt`;
        expect(await css(page, term, "font-family")).toContain("JetBrains Mono");
        expect(await css(page, term, "font-size")).toBe("14px");
        expect(await css(page, term, "color")).toBe(MIST);
        const terms = await page.locator(term).allTextContents();
        expect(terms.slice(0, 3)).toEqual(["The bug", "The proof", "Tests that failed"]);
      });

      test(`18.15 the proof table is 14px with right-aligned values and ember bold Bug gives values (${where})`, async ({
        page,
      }) => {
        const table = ".verdict__proof";
        expect(await css(page, table, "font-size")).toBe("14px");
        expect(await css(page, table, "font-family")).toContain("JetBrains Mono");
        expect(await css(page, table, "font-variant-numeric")).toContain("tabular-nums");
        expect(await css(page, `${table} tbody th`, "text-align")).toBe("left");
        expect(await css(page, `${table} tbody td`, "text-align")).toBe("right");
        expect(await css(page, `${table} tbody tr`, "border-top-width")).toBe("1px");
        expect(await css(page, `${table} tbody tr`, "border-top-color")).toBe(RULE);
        const bug = `${table} td.verdict__proof-bug`;
        expect(await css(page, bug, "color")).toBe(EMBER);
        expect(await css(page, bug, "font-weight")).toBe("700");
      });

      test(`18.26 under 768px the card parts stack in the document order (${where})`, async ({
        page,
      }) => {
        const plate = await box(page, ".verdict__card-plate");
        const body = await box(page, ".verdict__card-body");
        if (size.width < 768) {
          expect(body.top).toBeGreaterThanOrEqual(plate.bottom);
          expect(Math.abs(body.left - plate.left)).toBeLessThan(1);
          expect(plate.width).toBeGreaterThan(size.width - 100);
        } else {
          expect(body.left).toBeGreaterThanOrEqual(plate.right);
        }
        const doc = await page.evaluate(() => {
          const plateEl = document.querySelector(".verdict__card-plate");
          const bodyEl = document.querySelector(".verdict__card-body");
          return (
            plateEl !== null &&
            bodyEl !== null &&
            (plateEl.compareDocumentPosition(bodyEl) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0
          );
        });
        expect(doc).toBe(true);
      });
    });
  }
}
