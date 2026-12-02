import { expect, type Locator, type Page, test } from "@playwright/test";

const SIZES = [
  { width: 375, height: 812 },
  { width: 768, height: 812 },
  { width: 1280, height: 800 },
] as const;
const RUNS = ["before", "after"] as const;

const BONE_DIM = "rgb(185, 179, 166)";
const MIST = "rgb(122, 134, 153)";
const EMBER = "rgb(229, 72, 77)";
const RULE = "rgb(42, 47, 56)";

const HUNT = ".page[data-screen='hunt']";

async function open(page: Page, run: (typeof RUNS)[number], width: number, height: number) {
  await page.setViewportSize({ width, height });
  await page.goto(`/#/demo/${run}`);
  await expect(page.locator(".page[data-screen='verdict'] h1.page__title")).toBeVisible();
  await page.evaluate(() => {
    window.location.hash = "#/hunt";
  });
  await expect(page.locator(`${HUNT} h1.page__title`)).toBeVisible();
  await expect(page.locator(`${HUNT} .hunt__entry`).first()).toBeVisible();
  await page.waitForLoadState("networkidle");
}

const style = (loc: Locator, property: string, pseudo?: string): Promise<string> =>
  loc.evaluate((el, [p, ps]) => getComputedStyle(el, ps).getPropertyValue(p), [
    property,
    pseudo,
  ] as [string, string | undefined]);

const rect = (loc: Locator) =>
  loc.evaluate((el) => {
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

const px = (value: string) => Number.parseFloat(value);

for (const run of RUNS) {
  for (const size of SIZES) {
    const where = `${run} ${size.width}`;
    const narrow = size.width < 768;
    const wide = size.width >= 1024;
    test.describe(`history ${where}`, () => {
      test.beforeEach(async ({ page }) => {
        await open(page, run, size.width, size.height);
      });

      test(`32.1 the head is the head of the Verdict: frame at most 1280px, side padding 48, 24 and 16px, the bar of Requirement 17 (${where})`, async ({
        page,
      }) => {
        const frame = page.locator(HUNT);
        expect((await rect(frame)).width).toBeLessThanOrEqual(1280);
        const padding = wide ? 48 : narrow ? 16 : 24;
        expect(px(await style(frame, "padding-left"))).toBe(padding);
        expect(px(await style(frame, "padding-right"))).toBe(padding);
        const links = page.locator(`${HUNT} .page__nav a`);
        expect(await links.count()).toBeGreaterThan(0);
        const h1 = page.locator(`${HUNT} h1.page__title`);
        expect(await style(h1, "font-family")).toContain("IM Fell English");
        const expected = Math.min(54, Math.max(36, (size.width * 4.2) / 100));
        expect(px(await style(h1, "font-size"))).toBeCloseTo(expected, 1);
      });

      test(`32.2 the lead is 18px with line height 1.5 in bone-dim, 10px under the h1; the legend is data font 14px in bone-dim with 8px between a Seal and its word and 24px between entries; the foot is 16px bone-dim and 32px under the last row (${where})`, async ({
        page,
      }) => {
        const lead = page.locator(`${HUNT} .hunt__lead`);
        expect(px(await style(lead, "font-size"))).toBe(18);
        expect(px(await style(lead, "line-height"))).toBe(27);
        expect(await style(lead, "color")).toBe(BONE_DIM);
        const h1 = await rect(page.locator(`${HUNT} h1.page__title`));
        expect((await rect(lead)).top - h1.bottom).toBeCloseTo(10, 0);

        const legend = page.locator(`${HUNT} .hunt__legend`);
        expect(await style(legend, "font-family")).toContain("JetBrains Mono");
        expect(px(await style(legend, "font-size"))).toBe(14);
        expect(await style(legend, "color")).toBe(BONE_DIM);
        expect(px(await style(legend, "column-gap"))).toBe(24);
        const entry = page.locator(`${HUNT} .hunt__legend-entry`).first();
        expect(px(await style(entry, "column-gap"))).toBe(8);
        expect(await style(page.locator(`${HUNT} .hunt__legend-grouped`), "color")).toBe(MIST);

        const note = page.locator(`${HUNT} .hunt__foot-note`);
        expect(px(await style(note, "font-size"))).toBe(16);
        expect(await style(note, "color")).toBe(BONE_DIM);
        const last = await rect(page.locator(`${HUNT} .hunt__entry`).last());
        expect((await rect(note)).top - last.bottom).toBeCloseTo(32, 0);
      });

      test(`32.3 a row has two columns of 216px and the rest from 768px, or stacks with 12px between (${where})`, async ({
        page,
      }) => {
        const rows = page.locator(`${HUNT} .hunt__entry`);
        const first = rows.first();
        expect(await style(first, "border-top-width")).toBe("1px");
        expect(await style(first, "border-top-color")).toBe(RULE);
        expect(px(await style(first, "padding-top"))).toBe(20);
        expect(px(await style(first, "padding-bottom"))).toBe(20);
        const last = rows.last();
        expect(await style(last, "border-bottom-width")).toBe("1px");
        expect(await style(last, "border-bottom-color")).toBe(RULE);
        const columns = (await style(first, "grid-template-columns")).split(" ").map(px);
        const runColumn = await rect(first.locator(".hunt__run-column"));
        const detail = await rect(first.locator(".hunt__detail"));
        if (narrow) {
          expect(columns).toHaveLength(1);
          expect(detail.top - runColumn.bottom).toBeCloseTo(12, 0);
        } else {
          expect(columns).toHaveLength(2);
          expect(columns[0]).toBe(216);
          expect(px(await style(first, "column-gap"))).toBe(32);
          expect(runColumn.width).toBe(216);
          expect(detail.left - runColumn.right).toBeCloseTo(32, 0);
        }
      });

      test(`32.4 the Run column is data font 14px, Run N bold, the time bone-dim and the commit mist, and the time fits on one line (${where})`, async ({
        page,
      }) => {
        const column = page.locator(`${HUNT} .hunt__run-column`).first();
        expect(await style(column, "font-family")).toContain("JetBrains Mono");
        expect(px(await style(column, "font-size"))).toBe(14);
        expect(
          Number(await style(column.locator("p").first(), "font-weight")),
        ).toBeGreaterThanOrEqual(700);
        const time = column.locator("time");
        expect(await style(time, "color")).toBe(BONE_DIM);
        expect(await time.evaluate((el) => el.getClientRects().length)).toBe(1);
        expect(await style(column.locator("p").last(), "color")).toBe(MIST);
        expect(await style(column.locator(".hunt__commit"), "color")).toBe(MIST);
      });

      test(`32.5 Seals are 18px with 3px between two and 14px between groups, the numbers are data font 14px in mist, one line at 1280px, no group splits (${where})`, async ({
        page,
      }) => {
        const strips = page.locator(`${HUNT} .hunt__seals`);
        expect(await strips.count()).toBeGreaterThan(0);
        const sizes = await page.locator(`${HUNT} .hunt__seal-group svg`).evaluateAll((els) =>
          els.map((el) => {
            const r = el.getBoundingClientRect();
            return [r.width, r.height];
          }),
        );
        for (const [w, h] of sizes) {
          expect(w).toBe(18);
          expect(h).toBe(18);
        }
        const strip = strips.first();
        expect(px(await style(strip, "column-gap"))).toBe(14);
        expect(
          px(await style(strip.locator(".hunt__seal-group > span").first(), "column-gap")),
        ).toBe(3);
        const number = strip.locator(".hunt__seal-number").first();
        expect(await style(number, "font-family")).toContain("JetBrains Mono");
        expect(px(await style(number, "font-size"))).toBe(14);
        expect(await style(number, "color")).toBe(MIST);

        const tops = await strips.evaluateAll((els) =>
          els.map((el) => [
            ...new Set([...el.querySelectorAll("svg")].map((s) => s.getBoundingClientRect().top)),
          ]),
        );
        if (wide) {
          for (const lines of tops) expect(lines).toHaveLength(1);
        }
        const split = await page.locator(`${HUNT} .hunt__seal-group`).evaluateAll(
          (els) =>
            els.filter((el) => {
              const t = new Set(
                [...el.querySelectorAll("svg")].map((s) => s.getBoundingClientRect().top),
              );
              return t.size > 1;
            }).length,
        );
        expect(split).toBe(0);
      });

      test(`32.6 the Coverage line and the Result line are data font 14px bone-dim with 10px between parts, the sentences are 16px, and the unguarded and got-through parts are ember and bold (${where})`, async ({
        page,
      }) => {
        const first = page.locator(`${HUNT} .hunt__entry`).first();
        expect(px(await style(first.locator(".hunt__detail"), "row-gap"))).toBe(10);
        for (const selector of [".hunt__coverage", ".hunt__survivors"]) {
          const line = page.locator(`${HUNT} ${selector}`).first();
          expect(await style(line, "font-family")).toContain("JetBrains Mono");
          expect(px(await style(line, "font-size"))).toBe(14);
          expect(await style(line, "color")).toBe(BONE_DIM);
        }
        for (const selector of [".hunt__newly-caught", ".hunt__newly-guarded"]) {
          const sentences = page.locator(`${HUNT} ${selector}`);
          for (let i = 0; i < (await sentences.count()); i += 1) {
            expect(px(await style(sentences.nth(i), "font-size"))).toBe(16);
          }
        }
        if (run === "before") {
          const through = page.locator(`${HUNT} .hunt__through[data-got-through='some']`);
          expect(await through.count()).toBeGreaterThan(0);
          expect(await style(through.first(), "color")).toBe(EMBER);
          expect(Number(await style(through.first(), "font-weight"))).toBeGreaterThanOrEqual(700);
        }
        const unguarded = page.locator(`${HUNT} .hunt__unguarded`);
        for (let i = 0; i < (await unguarded.count()); i += 1) {
          expect(await style(unguarded.nth(i), "color")).toBe(EMBER);
          expect(Number(await style(unguarded.nth(i), "font-weight"))).toBeGreaterThanOrEqual(700);
        }
      });

      test(`32.7 creatures are 48px in a wrapping row, each link at least 44px high, and a summary is at least 44px high, 14px data font and underlined (${where})`, async ({
        page,
      }) => {
        const lists = page.locator(`${HUNT} .hunt__killed`);
        for (let i = 0; i < (await lists.count()); i += 1) {
          expect(await style(lists.nth(i), "flex-wrap")).toBe("wrap");
        }
        const svgs = await page
          .locator(`${HUNT} .hunt__killed .creature svg`)
          .evaluateAll((els) =>
            els.map((el) => [el.getBoundingClientRect().width, el.getBoundingClientRect().height]),
          );
        for (const [w, h] of svgs) {
          expect(w).toBe(48);
          expect(h).toBe(48);
        }
        const links = await page
          .locator(`${HUNT} .hunt__killed a`)
          .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().height));
        for (const h of links) expect(h).toBeGreaterThanOrEqual(44);
        const summaries = page.locator(`${HUNT} .hunt__entry summary`);
        for (let i = 0; i < (await summaries.count()); i += 1) {
          const s = summaries.nth(i);
          expect((await rect(s)).height).toBeGreaterThanOrEqual(44);
          expect(px(await style(s, "font-size"))).toBe(14);
          expect(await style(s, "font-family")).toContain("JetBrains Mono");
          expect(await style(s, "text-decoration-line")).toContain("underline");
        }
      });

      test(`32.10 scrollWidth is at most the viewport width with every details closed and with every details open (${where})`, async ({
        page,
      }) => {
        const width = () => page.evaluate(() => document.documentElement.scrollWidth);
        expect(await width()).toBeLessThanOrEqual(size.width);
        await page.evaluate(() => {
          for (const d of document.querySelectorAll("details")) d.open = true;
        });
        expect(await width()).toBeLessThanOrEqual(size.width);
      });

      for (const reduced of [false, true]) {
        test(`32.11 the computed transition-duration is 0s and animation-name is none on every element ${reduced ? "with" : "without"} reduced motion (${where})`, async ({
          page,
        }) => {
          await page.emulateMedia({ reducedMotion: reduced ? "reduce" : "no-preference" });
          const bad = await page.locator(`${HUNT}, ${HUNT} *`).evaluateAll((els) =>
            els
              .map((el) => {
                const s = getComputedStyle(el);
                return [
                  el.className.toString() || el.tagName,
                  s.transitionDuration,
                  s.animationName,
                ];
              })
              .filter(([, t, a]) => !/^(0s)(, 0s)*$/.test(t ?? "") || a !== "none"),
          );
          expect(bad).toEqual([]);
        });
      }
    });
  }
}
