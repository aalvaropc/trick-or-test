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
const EMBER = "rgb(229, 72, 77)";
const RULE = "rgb(42, 47, 56)";

async function open(page: Page, run: (typeof RUNS)[number], width: number, height: number) {
  await page.setViewportSize({ width, height });
  await page.goto(`/#/demo/${run}`);
  await expect(page.locator(".page[data-screen='verdict'] h1.page__title")).toBeVisible();
  await expect(page.locator(".seal-grid")).toBeVisible();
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
const SUMMARY = "details.promise-group > summary";

for (const run of RUNS) {
  for (const size of SIZES) {
    const where = `${run} ${size.width}`;
    test.describe(where, () => {
      test.beforeEach(async ({ page }) => {
        await open(page, run, size.width, size.height);
      });

      test(`18.17 each block starts 80px under the one before, the heading is clamp(28px, 3.1vw, 40px), the line 18px bone-dim 8px under it, the content 16px under the line (${where})`, async ({
        page,
      }) => {
        const area = await box(page, ".verdict__area");
        const checks = await box(page, ".checks");
        const promises = await box(page, ".promises");
        expect(checks.top - area.bottom).toBeCloseTo(80, 0);
        expect(promises.top - checks.bottom).toBeCloseTo(80, 0);
        const expected = Math.min(40, Math.max(28, 0.031 * size.width));
        for (const block of [".checks", ".promises"]) {
          const heading = `${block} h2.verdict__block-heading`;
          const line = `${block} .verdict__block-line`;
          expect(px(await css(page, heading, "font-size"))).toBeCloseTo(expected, 1);
          expect(px(await css(page, heading, "line-height"))).toBeCloseTo(expected * 1.1, 1);
          expect(await css(page, heading, "font-weight")).toBe("400");
          expect(await css(page, heading, "color")).toBe(BONE);
          expect(await css(page, heading, "font-family")).toContain("IM Fell English");
          expect(await css(page, line, "font-size")).toBe("18px");
          expect(px(await css(page, line, "line-height"))).toBeCloseTo(27, 1);
          expect(await css(page, line, "color")).toBe(BONE_DIM);
          const h = await box(page, heading);
          const l = await box(page, line);
          expect(l.top - h.bottom).toBeCloseTo(8, 0);
        }
        const line = await box(page, ".checks .verdict__block-line");
        const band = await box(page, ".checks__band");
        expect(band.top - line.bottom).toBeCloseTo(16, 0);
        const pLine = await box(page, ".promises .verdict__block-line");
        const legend = await box(page, ".promises__legend");
        expect(legend.top - pLine.bottom).toBeCloseTo(16, 0);
      });

      if (size.width === 1280) {
        test(`18.18 at 1280px the four numbers of the band share one row in one bordered band with 26px bold numbers (${where})`, async ({
          page,
        }) => {
          const band = ".checks__band";
          expect(await css(page, band, "border-top-width")).toBe("1px");
          expect(await css(page, band, "border-top-color")).toBe(RULE);
          expect(await css(page, band, "border-top-left-radius")).toBe("4px");
          const tops = await page
            .locator(`${band} > li`)
            .evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().top)));
          expect(tops).toHaveLength(4);
          expect(new Set(tops).size).toBe(1);
          const item = `${band} > li`;
          expect(await css(page, item, "padding-top")).toBe("14px");
          expect(await css(page, item, "padding-bottom")).toBe("14px");
          expect(await css(page, item, "padding-left")).toBe("18px");
          expect(await css(page, item, "padding-right")).toBe("18px");
          const number = `${band} .checks__number`;
          expect(await css(page, number, "font-size")).toBe("26px");
          expect(await css(page, number, "font-weight")).toBe("700");
          expect(px(await css(page, number, "line-height"))).toBeCloseTo(28.6, 1);
          const caption = `${band} .checks__caption`;
          expect(await css(page, caption, "font-size")).toBe("14px");
          expect(await css(page, caption, "color")).toBe(BONE_DIM);
        });

        test(`18.20 at 1280px the Seals of a group with up to 12 promises are on one line, and a larger group wraps inside its own box (${where})`, async ({
          page,
        }) => {
          const tops = await page
            .locator(".promise-group__seals")
            .evaluateAll((boxes) =>
              boxes.map((b) =>
                [...b.querySelectorAll("svg")].map((s) =>
                  Math.round(s.getBoundingClientRect().top),
                ),
              ),
            );
          for (const group of tops) {
            expect(group.length).toBeLessThanOrEqual(12);
            expect(new Set(group).size).toBe(1);
          }
          await page.evaluate(() => {
            const seals = document.querySelector(".promise-group__seals");
            const svg = seals?.querySelector("svg");
            if (seals === null || svg === null || svg === undefined) return;
            for (let i = 0; i < 40; i += 1) seals.appendChild(svg.cloneNode(true));
          });
          const seals = await box(page, ".promise-group__seals");
          const summary = await box(page, SUMMARY);
          expect(seals.right).toBeLessThanOrEqual(summary.right + 0.5);
          expect(seals.height).toBeGreaterThanOrEqual(2 * 18 + 3);
          const scroll = await page.evaluate(() => document.documentElement.scrollWidth);
          expect(scroll).toBeLessThanOrEqual(size.width);
        });
      }

      test(`18.19 the groups are columns of at least 520px with a 40px gap from 1024px and one column under, a summary is at least 56px high with 6px of padding, a 1px rule above and 14px between its parts, and the stated sizes and colours (${where})`, async ({
        page,
      }) => {
        const tracks = (await css(page, ".seal-grid", "grid-template-columns")).split(" ");
        if (size.width >= 1024) {
          expect(tracks.length).toBeGreaterThanOrEqual(2);
          for (const track of tracks) expect(px(track)).toBeGreaterThanOrEqual(520);
          expect(px(await css(page, ".seal-grid", "column-gap"))).toBe(40);
        } else {
          expect(tracks).toHaveLength(1);
        }
        expect((await box(page, SUMMARY)).height).toBeGreaterThanOrEqual(56);
        expect(await css(page, SUMMARY, "padding-top")).toBe("6px");
        expect(await css(page, SUMMARY, "padding-bottom")).toBe("6px");
        expect(await css(page, SUMMARY, "border-top-width")).toBe("1px");
        expect(await css(page, SUMMARY, "border-top-color")).toBe(RULE);
        expect(await css(page, SUMMARY, "column-gap")).toBe("14px");
        const number = ".promise-group__number";
        expect(await css(page, number, "font-size")).toBe("14px");
        expect(await css(page, number, "color")).toBe(MIST);
        expect(await css(page, number, "font-family")).toContain("JetBrains Mono");
        const title = ".promise-group__title";
        expect(await css(page, title, "font-size")).toBe("22px");
        expect(px(await css(page, title, "line-height"))).toBeCloseTo(26.4, 1);
        expect(await css(page, title, "font-family")).toContain("IM Fell English");
        const svg = ".promise-group__seals svg";
        expect(await css(page, svg, "width")).toBe("18px");
        expect(await css(page, svg, "height")).toBe("18px");
        expect(await css(page, ".promise-group__seals", "column-gap")).toBe("3px");
        const counts = ".promise-group__counts";
        expect(await css(page, counts, "font-size")).toBe("14px");
        expect(await css(page, counts, "font-family")).toContain("JetBrains Mono");
        const unguarded = page.locator(".promise-group__unguarded").first();
        if ((await unguarded.count()) > 0) {
          expect(await unguarded.evaluate((el) => getComputedStyle(el).color)).toBe(EMBER);
          expect(await unguarded.evaluate((el) => getComputedStyle(el).fontWeight)).toBe("700");
        }
      });

      test(`18.19 the chevron is the pseudo-element before the number, 8px by 8px, with a 2px right and a 2px bottom border in mist, turned 45 degrees, pointing right while the details is closed and down while it is open, with no transition and no animation (${where})`, async ({
        page,
      }) => {
        const first = await page.evaluate(
          () => document.querySelector(".promise-group > summary")?.firstElementChild?.className,
        );
        expect(first).toBe("promise-group__number");
        const read = async () => {
          const style = (p: string) => css(page, SUMMARY, p, "::before");
          const open = await page
            .locator("details.promise-group")
            .first()
            .evaluate((el) => (el as HTMLDetailsElement).open);
          return { open, transform: await style("transform"), style };
        };
        for (let step = 0; step < 2; step += 1) {
          const state = await read();
          expect(await state.style("width")).toBe("8px");
          expect(await state.style("height")).toBe("8px");
          expect(await state.style("border-right-width")).toBe("2px");
          expect(await state.style("border-bottom-width")).toBe("2px");
          expect(await state.style("border-right-color")).toBe(MIST);
          expect(await state.style("border-bottom-color")).toBe(MIST);
          expect(await state.style("border-top-width")).toBe("0px");
          expect(await state.style("border-left-width")).toBe("0px");
          expect(await state.style("transition-duration")).toBe("0s");
          expect(await state.style("animation-name")).toBe("none");
          const [a, b] = state.transform
            .replace(/^matrix\(|\)$/g, "")
            .split(",")
            .map((v) => Number.parseFloat(v));
          expect(Math.abs(a ?? 0)).toBeCloseTo(Math.SQRT1_2, 3);
          // closed points right (rotate -45deg), open points down (rotate 45deg)
          if (state.open) expect(b).toBeGreaterThan(0);
          else expect(b).toBeLessThan(0);
          await page.locator(SUMMARY).first().click();
        }
      });

      test(`18.19 the legend lines of the promises block are data font 14px in bone-dim, 8px between a mark and its text and 24px between two entries (${where})`, async ({
        page,
      }) => {
        const list = ".promises__legend";
        expect(await css(page, list, "font-size")).toBe("14px");
        expect(await css(page, list, "color")).toBe(BONE_DIM);
        expect(await css(page, list, "font-family")).toContain("JetBrains Mono");
        expect(await css(page, list, "column-gap")).toBe("24px");
        expect(await css(page, `${list} > li`, "column-gap")).toBe("8px");
        expect(await css(page, `${list} .seal__drawing`, "width")).toBe("18px");
      });

      test(`18.21 a promise row has the stated padding, a 20px Seal, a 34px id box, an 18px text and the status word at the right with its colours (${where})`, async ({
        page,
      }) => {
        await page.evaluate(() => {
          for (const d of document.querySelectorAll("details")) d.open = true;
        });
        const row = "li.seal";
        expect(await css(page, row, "padding-top")).toBe("12px");
        expect(await css(page, row, "padding-bottom")).toBe("12px");
        expect(await css(page, row, "padding-left")).toBe("26px");
        expect(await css(page, row, "border-top-width")).toBe("1px");
        expect(await css(page, row, "border-top-color")).toBe(RULE);
        expect(await css(page, `${row} > svg.seal__drawing`, "width")).toBe("20px");
        expect(await css(page, `${row} > svg.seal__drawing`, "height")).toBe("20px");
        const id = `${row} > h3.seal__criterion`;
        expect((await box(page, id)).width).toBeCloseTo(34, 0);
        expect(await css(page, id, "font-size")).toBe("14px");
        expect(await css(page, id, "font-weight")).toBe("700");
        expect(await css(page, id, "font-family")).toContain("JetBrains Mono");
        const text = `${row} .seal__text`;
        expect(await css(page, text, "font-size")).toBe("18px");
        expect(await css(page, text, "font-family")).toContain("IM Fell English");
        const label = `${row} p.seal__label`;
        expect(await css(page, label, "font-size")).toBe("14px");
        expect(await css(page, label, "font-family")).toContain("JetBrains Mono");
        const rowBox = await box(page, row);
        const labelBox = await box(page, label);
        expect(rowBox.right - labelBox.right).toBeLessThanOrEqual(2);
        const colours = {
          unguarded: [EMBER, "700"],
          skipped: [MIST, "400"],
          unattacked: [MIST, "400"],
          guarded: [BONE_DIM, "400"],
        } as const;
        for (const [status, [colour, weight]] of Object.entries(colours)) {
          const word = page.locator(`p.seal__label[data-status="${status}"]`).first();
          if ((await word.count()) === 0) continue;
          expect(await word.evaluate((el) => getComputedStyle(el).color)).toBe(colour);
          expect(await word.evaluate((el) => getComputedStyle(el).fontWeight)).toBe(weight);
        }
      });
    });
  }
}
