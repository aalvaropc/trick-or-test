import { expect, type Locator, type Page, test } from "@playwright/test";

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

const PLAIN = ".page[data-screen='plain']";

async function open(page: Page, run: (typeof RUNS)[number], width: number, height: number) {
  await page.setViewportSize({ width, height });
  await page.goto(`/#/demo/${run}`);
  await expect(page.locator(".page[data-screen='verdict'] h1.page__title")).toBeVisible();
  await page.evaluate(() => {
    window.location.hash = "#/plain";
  });
  await expect(page.locator(`${PLAIN} h1.page__title`)).toBeVisible();
  await expect(page.locator(`${PLAIN} .table-scroll tbody tr`).first()).toBeVisible();
  await page.waitForLoadState("networkidle");
}

const style = (loc: Locator, property: string): Promise<string> =>
  loc.evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), property);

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
    test.describe(`plain ${where}`, () => {
      test.beforeEach(async ({ page }) => {
        await open(page, run, size.width, size.height);
      });

      test(`34.1 the head and the side padding are those of the Verdict: frame at most 1280px, 48, 24 and 16px, the bar and the h1 size (${where})`, async ({
        page,
      }) => {
        const frame = page.locator(PLAIN);
        expect((await rect(frame)).width).toBeLessThanOrEqual(1280);
        const padding = wide ? 48 : narrow ? 16 : 24;
        expect(px(await style(frame, "padding-left"))).toBe(padding);
        expect(px(await style(frame, "padding-right"))).toBe(padding);
        expect(await page.locator(`${PLAIN} .page__nav a`).count()).toBeGreaterThan(0);
        const h1 = page.locator(`${PLAIN} h1.page__title`);
        expect(await style(h1, "font-family")).toContain("IM Fell English");
        const expected = Math.min(54, Math.max(36, (size.width * 4.2) / 100));
        expect(px(await style(h1, "font-size"))).toBeCloseTo(expected, 1);
        expect(px(await style(h1, "line-height"))).toBeCloseTo(expected * 1.06, 1);
      });

      test(`34.2 the document order of the head is the h1, then the lead, then the counts, then the table (${where})`, async ({
        page,
      }) => {
        const order = await page.evaluate(() => {
          const root = document.querySelector(".page[data-screen='plain']");
          const pick = (s: string) => root?.querySelector(s);
          const nodes = [
            pick("h1.page__title"),
            pick(".plain__lead"),
            pick(".state-counts"),
            pick(".table-scroll"),
          ];
          return nodes.map((n, i) =>
            i === 0 || nodes[i - 1] === null || n === null || n === undefined
              ? true
              : Boolean(
                  (nodes[i - 1] as Element).compareDocumentPosition(n) &
                    Node.DOCUMENT_POSITION_FOLLOWING,
                ),
          );
        });
        expect(order).toEqual([true, true, true, true]);
      });

      test(`34.2 the lead is 18px with line height 1.5 in bone-dim (${where})`, async ({
        page,
      }) => {
        const lead = page.locator(`${PLAIN} .plain__lead`);
        expect(px(await style(lead, "font-size"))).toBe(18);
        expect(px(await style(lead, "line-height"))).toBe(27);
        expect(await style(lead, "color")).toBe(BONE_DIM);
      });

      if (wide) {
        test(`34.3 at 1280px the five counts are on one row, each number is data font, weight 700, 26px, beside its 14px label on one baseline (${where})`, async ({
          page,
        }) => {
          const items = page.locator(`${PLAIN} .state-counts > div`);
          expect(await items.count()).toBe(5);
          const tops = new Set<number>();
          for (let i = 0; i < 5; i += 1) {
            const item = items.nth(i);
            tops.add(Math.round((await rect(item)).top));
            const dd = item.locator("dd");
            const dt = item.locator("dt");
            expect(await style(dd, "font-family")).toContain("JetBrains Mono");
            expect(Number(await style(dd, "font-weight"))).toBe(700);
            expect(px(await style(dd, "font-size"))).toBe(26);
            expect(await style(dt, "font-family")).toContain("JetBrains Mono");
            expect(px(await style(dt, "font-size"))).toBe(14);
            expect(await style(item, "align-items")).toBe("baseline");
            const a = await rect(dd);
            const b = await rect(dt);
            // The number comes first, the label sits beside it and the boxes overlap vertically.
            expect(b.left).toBeGreaterThanOrEqual(a.right - 0.5);
            expect(Math.min(a.bottom, b.bottom)).toBeGreaterThan(Math.max(a.top, b.top));
            // One baseline: the bottoms of the two text lines differ by less than the size gap.
            const baselines = await item.evaluate((el) => {
              const probe = (child: Element) => {
                const span = document.createElement("span");
                span.style.cssText =
                  "display:inline-block;width:0;height:0;vertical-align:baseline";
                child.appendChild(span);
                const y = span.getBoundingClientRect().bottom;
                span.remove();
                return y;
              };
              return [
                probe(el.querySelector("dd") as Element),
                probe(el.querySelector("dt") as Element),
              ];
            });
            expect(Math.abs((baselines[0] ?? 0) - (baselines[1] ?? 1))).toBeLessThan(1);
          }
          expect(tops.size).toBe(1);
        });
      }

      test(`34.4 the table is inside .table-scroll in the data font at 14px, the header rule is 1px mist, the buttons are bone, bold, underlined, at least 44px high, left-aligned, never wrapping, and body rows have a 1px rule line (${where})`, async ({
        page,
      }) => {
        const table = page.locator(`${PLAIN} .table-scroll > table`);
        expect(await table.count()).toBe(1);
        expect(await style(table, "font-family")).toContain("JetBrains Mono");
        expect(px(await style(table, "font-size"))).toBe(14);
        const headers = page.locator(`${PLAIN} .table-scroll thead th`);
        expect(await headers.count()).toBe(7);
        for (let i = 0; i < 7; i += 1) {
          const th = headers.nth(i);
          expect(await style(th, "border-bottom-width")).toBe("1px");
          expect(await style(th, "border-bottom-style")).toBe("solid");
          expect(await style(th, "border-bottom-color")).toBe(MIST);
          const button = th.locator("button");
          expect(await style(button, "color")).toBe(BONE);
          expect(Number(await style(button, "font-weight"))).toBeGreaterThanOrEqual(700);
          expect(await style(button, "text-decoration-line")).toContain("underline");
          expect(await style(button, "text-align")).toMatch(/^(left|start)$/);
          expect(await style(button, "white-space")).toBe("nowrap");
          expect((await rect(button)).height).toBeGreaterThanOrEqual(44);
          const lines = await button.evaluate((el) => el.getClientRects().length);
          expect(lines).toBe(1);
        }
        const cells = page.locator(`${PLAIN} .table-scroll tbody tr`).first().locator("td").first();
        expect(await style(cells, "border-bottom-width")).toBe("1px");
        expect(await style(cells, "border-bottom-color")).toBe(RULE);
      });

      test(`34.5 Status, Promise and File and line do not wrap, the Bug cell shows its id whole, and each th is at least as wide as its button label (${where})`, async ({
        page,
      }) => {
        const rows = page.locator(`${PLAIN} .table-scroll tbody tr`);
        const count = await rows.count();
        expect(count).toBeGreaterThan(0);
        for (let r = 0; r < count; r += 1) {
          const tds = rows.nth(r).locator("td");
          for (const index of [3, 4, 5]) {
            expect(await style(tds.nth(index), "white-space")).toBe("nowrap");
          }
          const link = tds.nth(0).locator("a");
          const id = (await link.textContent()) ?? "";
          expect(id.length).toBeGreaterThanOrEqual(2);
          expect(await link.evaluate((el) => el.getClientRects().length)).toBe(1);
          expect(await style(tds.nth(0), "white-space")).toBe("nowrap");
        }
        const headers = page.locator(`${PLAIN} .table-scroll thead th`);
        for (let i = 0; i < 7; i += 1) {
          const th = await rect(headers.nth(i));
          const button = await rect(headers.nth(i).locator("button"));
          expect(th.width).toBeGreaterThanOrEqual(button.width - 0.5);
        }
      });

      test(`34.6 the Result of a survived or in-the-dark row is ember and bold and every other row is bone at weight 400 (${where})`, async ({
        page,
      }) => {
        const cells = page.locator(`${PLAIN} .table-scroll tbody tr td:nth-child(3)`);
        const count = await cells.count();
        expect(count).toBeGreaterThan(0);
        let hot = 0;
        for (let i = 0; i < count; i += 1) {
          const cell = cells.nth(i);
          const state = await cell.getAttribute("data-state");
          const hotState = state === "survivor" || state === "in-the-dark";
          if (hotState) hot += 1;
          expect(await style(cell, "color")).toBe(hotState ? EMBER : BONE);
          expect(Number(await style(cell, "font-weight"))).toBe(hotState ? 700 : 400);
        }
        if (run === "before") expect(hot).toBeGreaterThan(0);
      });

      if (wide) {
        test(`34.7 at 1280px the scrollWidth of .table-scroll is at most its clientWidth (${where})`, async ({
          page,
        }) => {
          const box = await page
            .locator(`${PLAIN} .table-scroll`)
            .evaluate((el) => [el.scrollWidth, el.clientWidth]);
          expect(box[0]).toBeLessThanOrEqual(box[1] ?? 0);
        });
      }

      if (size.width === 375) {
        test(`34.8 at 375px the page scrollWidth is at most 375, every element outside .table-scroll ends at or before 375px, and .table-scroll scrolls horizontally (${where})`, async ({
          page,
        }) => {
          expect(
            await page.evaluate(() => document.documentElement.scrollWidth),
          ).toBeLessThanOrEqual(375);
          const outside = await page.evaluate(() =>
            [
              ...document.querySelectorAll(
                ".page[data-screen='plain'], .page[data-screen='plain'] *",
              ),
            ]
              .filter((el) => el.closest(".table-scroll") === null || el.matches(".table-scroll"))
              .map((el) => [
                el.className.toString() || el.tagName,
                el.getBoundingClientRect().right,
              ])
              .filter(([, right]) => (right as number) > 375),
          );
          expect(outside).toEqual([]);
          const box = await page.locator(`${PLAIN} .table-scroll`).evaluate((el) => {
            el.scrollLeft = 40;
            return [el.scrollWidth, el.clientWidth, el.scrollLeft];
          });
          expect(box[0]).toBeGreaterThan(box[1] ?? 0);
          expect(box[2]).toBeGreaterThan(0);
        });
      }

      test(`34.9 scrollWidth is at most the viewport width with every details closed and with every details open (${where})`, async ({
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
        test(`34.10 the computed transition-duration is 0s and animation-name is none on every element ${reduced ? "with" : "without"} reduced motion (${where})`, async ({
          page,
        }) => {
          await page.emulateMedia({ reducedMotion: reduced ? "reduce" : "no-preference" });
          const bad = await page.locator(`${PLAIN}, ${PLAIN} *`).evaluateAll((els) =>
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
