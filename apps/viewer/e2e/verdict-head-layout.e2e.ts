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
const VERDIGRIS = "rgb(76, 195, 138)";
const EMBER = "rgb(229, 72, 77)";
const RULE = "rgb(42, 47, 56)";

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

for (const run of RUNS) {
  for (const size of SIZES) {
    const where = `${run} ${size.width}`;
    test.describe(where, () => {
      test.beforeEach(async ({ page }) => {
        await open(page, run, size.width, size.height);
      });

      test(`18.1 the page frame is at most 1280px wide with the side and bottom padding of the requirement (${where})`, async ({
        page,
      }) => {
        const frame = await box(page, ".page[data-screen='verdict']");
        expect(frame.width).toBeLessThanOrEqual(1280);
        const side = size.width >= 1024 ? 48 : size.width >= 768 ? 24 : 16;
        const bottom = size.width >= 768 ? 96 : 56;
        const sel = ".page[data-screen='verdict']";
        expect(px(await css(page, sel, "padding-left"))).toBe(side);
        expect(px(await css(page, sel, "padding-right"))).toBe(side);
        expect(px(await css(page, sel, "padding-bottom"))).toBe(bottom);
        if (size.width >= 1280) expect(frame.width).toBe(1280);
      });

      test(`18.2 the h1 is display font, weight 400, clamp(36px, 4.2vw, 54px), line height 1.06 (${where})`, async ({
        page,
      }) => {
        const h1 = "h1.page__title";
        expect(await css(page, h1, "font-family")).toContain("IM Fell English");
        expect(await css(page, h1, "font-weight")).toBe("400");
        const expected = Math.min(54, Math.max(36, size.width * 0.042));
        expect(px(await css(page, h1, "font-size"))).toBeCloseTo(expected, 1);
        expect(px(await css(page, h1, "line-height"))).toBeCloseTo(expected * 1.06, 1);
        expect(await css(page, h1, "color")).toBe(BONE);
        if (size.width === 1280) expect((await box(page, h1)).height).toBeLessThanOrEqual(58);
      });

      test(`18.3 the run line is 14px data font in mist, 10px under the h1, with the spec name in bone and bold (${where})`, async ({
        page,
      }) => {
        const line = "p.verdict__run-line";
        expect(await css(page, line, "font-size")).toBe("14px");
        expect(await css(page, line, "font-family")).toContain("JetBrains Mono");
        expect(await css(page, line, "color")).toBe(MIST);
        const h1 = await box(page, "h1.page__title");
        const l = await box(page, line);
        expect(l.top - h1.bottom).toBeCloseTo(10, 0);
        const name = ".verdict__spec-name";
        expect(await css(page, name, "color")).toBe(BONE);
        expect(await css(page, name, "font-weight")).toBe("700");
      });

      test(`18.7 the Lead is 18px with line height 1.5 in bone-dim, 22px above the Figures from 1024px (${where})`, async ({
        page,
      }) => {
        const lead = "p.verdict__lead";
        expect(await css(page, lead, "font-size")).toBe("18px");
        expect(px(await css(page, lead, "line-height"))).toBeCloseTo(27, 1);
        expect(await css(page, lead, "color")).toBe(BONE_DIM);
        if (size.width >= 1024) {
          const l = await box(page, lead);
          const f = await box(page, ".verdict__figures");
          expect(f.top - l.bottom).toBeCloseTo(22, 0);
        }
      });

      test(`18.8 the Figures are two columns from 768px and one under, with a 24px gap, rules and padding (${where})`, async ({
        page,
      }) => {
        const dl = ".verdict__figures";
        const columns = (await css(page, dl, "grid-template-columns")).split(" ");
        expect(columns).toHaveLength(size.width >= 768 ? 2 : 1);
        expect(px(await css(page, dl, "column-gap"))).toBe(24);
        expect(await css(page, dl, "border-top-width")).toBe("1px");
        expect(await css(page, dl, "border-top-color")).toBe(RULE);
        const entry = `${dl} > div`;
        expect(await css(page, entry, "border-bottom-width")).toBe("1px");
        expect(await css(page, entry, "border-bottom-color")).toBe(RULE);
        expect(await css(page, entry, "padding-top")).toBe("14px");
        expect(await css(page, entry, "padding-bottom")).toBe("14px");
        expect(await css(page, entry, "padding-right")).toBe("16px");
      });

      test(`18.9 label 14px mist, number 30px bold line height 1.1, caption 14px bone-dim 8px from its number (${where})`, async ({
        page,
      }) => {
        const dt = ".verdict__figures dt";
        expect(await css(page, dt, "font-size")).toBe("14px");
        expect(await css(page, dt, "color")).toBe(MIST);
        expect(await css(page, dt, "font-family")).toContain("JetBrains Mono");
        const number = ".verdict__figures > div:not([data-wide='true']) .verdict__figure-number";
        expect(await css(page, number, "font-size")).toBe("30px");
        expect(await css(page, number, "font-weight")).toBe("700");
        expect(px(await css(page, number, "line-height"))).toBeCloseTo(33, 1);
        expect(await css(page, number, "font-family")).toContain("JetBrains Mono");
        const caption = ".verdict__figures .verdict__figure-caption";
        expect(await css(page, caption, "font-size")).toBe("14px");
        expect(await css(page, caption, "color")).toBe(BONE_DIM);
        const note = ".verdict__figures .verdict__figure-note";
        expect(await css(page, note, "font-size")).toBe("14px");
        expect(await css(page, note, "color")).toBe(BONE_DIM);
        const gap = await page
          .locator(".verdict__figures .verdict__figure-value:has(.verdict__figure-caption)")
          .first()
          .evaluate((el) => {
            const n = el.querySelector(".verdict__figure-number")?.getBoundingClientRect();
            const c = el.querySelector(".verdict__figure-caption")?.getBoundingClientRect();
            return n === undefined || c === undefined ? -1 : c.left - n.right;
          });
        expect(gap).toBeCloseTo(8, 0);
      });

      test(`18.10 the number colours by tone, and 0 of got through is bone (${where})`, async ({
        page,
      }) => {
        const caught = '[data-testid="headline-killed"]';
        const through = '[data-testid="headline-surviving"]';
        expect(await css(page, caught, "color")).toBe(VERDIGRIS);
        const gotThrough = Number.parseInt((await page.locator(through).textContent()) ?? "", 10);
        expect(await css(page, through, "color")).toBe(gotThrough === 0 ? BONE : EMBER);
        const plain = ".verdict__figure-number[data-tone='plain']";
        expect(await css(page, plain, "color")).toBe(BONE);
      });

      test(`18.11 the killed entry spans the full width with 20px numbers (${where})`, async ({
        page,
      }) => {
        const entry = ".verdict__figures > div[data-wide='true']";
        const dl = await box(page, ".verdict__figures");
        const e = await box(page, entry);
        expect(e.width).toBeGreaterThan(dl.width - 16 - 1);
        expect(e.left).toBeCloseTo(dl.left, 0);
        const number = `${entry} .verdict__figure-number`;
        expect(await css(page, number, "font-size")).toBe("20px");
        expect(await css(page, number, "font-weight")).toBe("700");
        expect(await css(page, number, "color")).toBe(BONE);
      });
    });
  }
}
