import { expect, type Page, test } from "@playwright/test";
import { NAMED_MUTANT_ID } from "./helpers/routes.js";

const NARROW = { width: 375, height: 812 } as const;
const MID = { width: 768, height: 812 } as const;
const WIDE = { width: 1280, height: 800 } as const;
const BONE = "rgb(233, 226, 208)";
const RULE = "rgb(42, 47, 56)";

interface Target {
  readonly name: string;
  readonly screen: string;
  readonly route: string;
  /** The screen shows a current link when a Run is open. */
  readonly current: boolean;
}

const TARGETS: readonly Target[] = [
  { name: "verdict", screen: "verdict", route: "#/verdict", current: true },
  { name: "specimen", screen: "specimen", route: `#/mutant/${NAMED_MUTANT_ID}`, current: false },
  { name: "hunt", screen: "hunt", route: "#/hunt", current: true },
  { name: "plain", screen: "plain", route: "#/plain", current: true },
  { name: "landing", screen: "landing", route: "#/", current: false },
  { name: "bestiary", screen: "bestiary", route: "#/bestiary", current: true },
];

const HEADER = ".page__header";

/** Opens the demo Run, then moves to the route by hash, so the Run stays open. */
async function openWithRun(page: Page, target: Target, size: { width: number; height: number }) {
  await page.setViewportSize(size);
  await page.goto("/#/demo/before");
  await expect(page.locator(".page[data-screen='verdict'] h1.page__title")).toBeVisible();
  await page.evaluate((route) => {
    window.location.hash = route;
  }, target.route);
  await expect(page.locator(`.page[data-screen='${target.screen}'] h1.page__title`)).toBeVisible();
  await page.waitForLoadState("networkidle");
}

async function openWithoutRun(page: Page, size: { width: number; height: number }) {
  await page.setViewportSize(size);
  await page.goto("/#/");
  await page.reload();
  await expect(page.locator(".page[data-screen='landing'] h1.page__title")).toBeVisible();
  await page.waitForLoadState("networkidle");
}

interface Rect {
  readonly top: number;
  readonly bottom: number;
  readonly left: number;
  readonly right: number;
  readonly height: number;
}

interface Bar {
  readonly header: Rect;
  readonly mark: Rect;
  readonly markLink: Rect | null;
  readonly nav: Rect;
  readonly links: readonly Rect[];
  readonly rows: readonly number[];
  readonly ruleRow: number;
  readonly ruleBottom: number;
  readonly title: Rect;
}

/** Reads the mark, the links, the rows and the rule only (Requirement 19, criterion 16). */
function readBar(page: Page): Promise<Bar> {
  return page.evaluate(() => {
    const rect = (el: Element | null): Rect | null => {
      if (el === null) return null;
      const r = el.getBoundingClientRect();
      return {
        top: r.top + window.scrollY,
        bottom: r.bottom + window.scrollY,
        left: r.left,
        right: r.right,
        height: r.height,
      };
    };
    const need = (el: Rect | null): Rect => {
      if (el === null) throw new Error("missing element");
      return el;
    };
    const header = document.querySelector(".page__header");
    if (header === null) throw new Error("no header");
    const rows = getComputedStyle(header)
      .gridTemplateRows.split(" ")
      .map((v) => Number.parseFloat(v));
    const areas = getComputedStyle(header).gridTemplateAreas;
    const names = areas
      .split('"')
      .filter((_, i) => i % 2 === 1)
      .map((row) => row.trim().split(/\s+/)[0]);
    const ruleRow = names.indexOf("rule");
    const headerRect = need(rect(header));
    const ruleBottom =
      headerRect.top + rows.slice(0, ruleRow + 1).reduce((sum, value) => sum + value, 0);
    return {
      header: headerRect,
      mark: need(rect(document.querySelector(".page__mark"))),
      markLink: rect(document.querySelector(".page__mark a")),
      nav: need(rect(document.querySelector(".page__nav"))),
      links: [...document.querySelectorAll(".page__nav > a")].map((a) => need(rect(a))),
      rows,
      ruleRow,
      ruleBottom,
      title: need(rect(document.querySelector(".page__title"))),
    };
  });
}

function style(page: Page, selector: string, property: string, pseudo?: string): Promise<string> {
  return page
    .locator(selector)
    .first()
    .evaluate((el, [p, ps]) => getComputedStyle(el, ps || null).getPropertyValue(p ?? ""), [
      property,
      pseudo ?? "",
    ] as const);
}

/** The gap between two neighbouring links of the four-link bar (57.8). */
const expectedGap = (target: Target, width: number): number =>
  width < 480 ? (target.screen === "landing" ? 16 : 20) : 28;

test.describe("the bar with a Run open", () => {
  for (const target of TARGETS) {
    test(`17.1 the mark and the nav share one row from 768px (${target.name})`, async ({
      page,
    }) => {
      for (const size of [MID, WIDE]) {
        await openWithRun(page, target, size);
        const bar = await readBar(page);
        const label = `${target.name} ${size.width}`;
        expect(bar.mark.right, label).toBeLessThanOrEqual(bar.nav.left);
        expect(
          Math.abs((bar.mark.top + bar.mark.bottom) / 2 - (bar.nav.top + bar.nav.bottom) / 2),
          label,
        ).toBeLessThan(2);
        expect(bar.rows[0], label).toBeGreaterThanOrEqual(64);
      }
    });

    test(`17.1 under 768px, while the mark and the links share one row, that row is at least 56px (${target.name})`, async ({
      page,
    }) => {
      await openWithRun(page, target, { width: 600, height: 812 });
      const bar = await readBar(page);
      expect(Math.abs(bar.mark.top - bar.nav.top) < bar.mark.height).toBe(true);
      expect(bar.rows[0]).toBeGreaterThanOrEqual(56);
    });

    test(`17.1 at 375px with four links the mark and the nav are on two rows of 44px each (${target.name})`, async ({
      page,
    }) => {
      await openWithRun(page, target, NARROW);
      const bar = await readBar(page);
      expect(bar.rows[0]).toBe(44);
      expect(bar.rows[1]).toBe(44);
      expect(bar.ruleRow).toBe(2);
      expect(bar.mark.bottom).toBeLessThanOrEqual(bar.nav.top + 0.5);
    });

    test(`17.2 one 1px rule in the rule colour sits directly under the bar (${target.name})`, async ({
      page,
    }) => {
      for (const size of [NARROW, MID, WIDE]) {
        await openWithRun(page, target, size);
        const bar = await readBar(page);
        const label = `${target.name} ${size.width}`;
        expect(bar.rows[bar.ruleRow], label).toBe(1);
        expect(bar.ruleBottom - (bar.rows[bar.ruleRow] ?? 0), label).toBeCloseTo(
          bar.header.top + bar.rows.slice(0, bar.ruleRow).reduce((a, b) => a + b, 0),
          1,
        );
        expect(await style(page, HEADER, "content", "::before"), label).toBe('""');
        expect(await style(page, HEADER, "grid-row-start", "::before"), label).toBe("rule");
        expect(await style(page, HEADER, "border-top-width", "::before"), label).toBe("1px");
        expect(await style(page, HEADER, "border-top-style", "::before"), label).toBe("solid");
        expect(await style(page, HEADER, "border-top-color", "::before"), label).toBe(RULE);
        for (const side of ["top", "right", "bottom", "left"]) {
          expect(await style(page, HEADER, `border-${side}-width`), label).toBe("0px");
        }
        expect(bar.title.top, label).toBeGreaterThanOrEqual(bar.ruleBottom);
      }
    });

    test(`17.3 padding-top and margin-top are 0 on the page frame, the header and the row (${target.name})`, async ({
      page,
    }) => {
      for (const size of [NARROW, MID, WIDE]) {
        await openWithRun(page, target, size);
        if (target.screen === "landing") {
          // The Landing keeps Requirement 12; only the margins are read there.
          expect(await style(page, ".page", "margin-top")).toBe("0px");
          continue;
        }
        for (const selector of [".page", HEADER, ".page__mark"]) {
          const label = `${target.name} ${size.width} ${selector}`;
          expect(await style(page, selector, "padding-top"), label).toBe("0px");
          expect(await style(page, selector, "margin-top"), label).toBe("0px");
        }
        const bar = await readBar(page);
        expect(bar.header.top).toBe(0);
      }
    });

    test(`17.4 the mark link is display font, 24px, weight 400, underlined only on hover (${target.name})`, async ({
      page,
    }) => {
      if (target.screen === "landing") return; // the mark is text only there (13.6)
      for (const size of [NARROW, WIDE]) {
        await openWithRun(page, target, size);
        const link = ".page__mark a";
        const label = `${target.name} ${size.width}`;
        expect(await style(page, link, "font-family"), label).toContain("IM Fell English");
        expect(await style(page, link, "font-size"), label).toBe("24px");
        expect(await style(page, link, "font-weight"), label).toBe("400");
        expect(await style(page, link, "text-transform"), label).toBe("none");
        expect(await style(page, link, "letter-spacing"), label).toBe("normal");
        expect(await style(page, link, "color"), label).toBe(BONE);
        expect((await readBar(page)).markLink?.height ?? 0, label).toBeGreaterThanOrEqual(44);
        expect(await style(page, link, "text-decoration-line"), label).toBe("none");
        await page.locator(link).hover();
        expect(await style(page, link, "text-decoration-line"), label).toBe("underline");
        expect(await style(page, link, "text-decoration-thickness"), label).toBe("2px");
        await page.mouse.move(0, 700);
      }
    });

    test(`17.5 the nav links are 14px data font, at least 44px high, 28px apart, underlined at rest (${target.name})`, async ({
      page,
    }) => {
      for (const size of [NARROW, WIDE]) {
        await openWithRun(page, target, size);
        const bar = await readBar(page);
        const label = `${target.name} ${size.width}`;
        expect(bar.links, label).toHaveLength(4);
        for (const link of bar.links) expect(link.height, label).toBeGreaterThanOrEqual(44);
        for (let i = 1; i < bar.links.length; i += 1) {
          const gap = (bar.links[i]?.left ?? 0) - (bar.links[i - 1]?.right ?? 0);
          expect(gap, label).toBeCloseTo(expectedGap(target, size.width), 0);
        }
        const plain = ".page__nav > a:nth-child(3)";
        if (target.screen !== "landing") {
          // The Landing keeps its own committed link size (Groups 1 and 2).
          expect(await style(page, plain, "font-size"), label).toBe("14px");
          expect(await style(page, plain, "font-family"), label).toContain("JetBrains Mono");
        }
        expect(await style(page, plain, "color"), label).toBe(BONE);
        const verdict = ".page__nav > a:first-child";
        if (target.screen !== "verdict") {
          expect(await style(page, verdict, "text-decoration-line"), label).toBe("underline");
        }
        const history = ".page__nav > a:nth-child(2)";
        if (target.screen !== "hunt") {
          expect(await style(page, history, "text-decoration-line"), label).toBe("underline");
          await page.locator(history).hover();
          expect(await style(page, history, "text-decoration-thickness"), label).toBe("2px");
          await page.mouse.move(0, 700);
        }
      }
    });

    test(`17.6 the current link is weight 700, has no underline and a 2px bone bottom border (${target.name})`, async ({
      page,
    }) => {
      await openWithRun(page, target, WIDE);
      const current = ".page__nav > a[aria-current='page']";
      if (!target.current) {
        await expect(page.locator(current)).toHaveCount(0);
        return;
      }
      await expect(page.locator(current)).toHaveCount(1);
      expect(await style(page, current, "font-weight")).toBe("700");
      expect(await style(page, current, "text-decoration-line")).toBe("none");
      expect(await style(page, current, "border-bottom-width")).toBe("2px");
      expect(await style(page, current, "border-bottom-style")).toBe("solid");
      expect(await style(page, current, "border-bottom-color")).toBe(BONE);
      const bar = await readBar(page);
      for (const link of bar.links) expect(link.height).toBeGreaterThanOrEqual(44);
    });

    test(`17.7 at 375px the header down to the rule is at most 100px tall (${target.name})`, async ({
      page,
    }) => {
      await openWithRun(page, target, NARROW);
      const bar = await readBar(page);
      expect(bar.ruleBottom - bar.header.top).toBeLessThanOrEqual(100);
      for (const link of bar.links) expect(link.height).toBeGreaterThanOrEqual(44);
    });

    test(`17.11 no transition and no animation on the header (${target.name})`, async ({
      page,
    }) => {
      for (const motion of ["no-preference", "reduce"] as const) {
        await page.emulateMedia({ reducedMotion: motion });
        await openWithRun(page, target, WIDE);
        const found = await page.evaluate(() => {
          const els = [
            document.querySelector(".page__header"),
            document.querySelector(".page__mark"),
            document.querySelector(".page__mark a"),
            document.querySelector(".page__nav"),
            ...document.querySelectorAll(".page__nav > a"),
          ];
          const out: string[][] = [];
          for (const el of els) {
            if (el === null) continue;
            for (const pseudo of [null, "::before"]) {
              const s = getComputedStyle(el, pseudo);
              out.push([s.transitionDuration, s.animationName]);
            }
          }
          return out;
        });
        for (const [duration, name] of found) {
          expect(duration, motion).toBe("0s");
          expect(name, motion).toBe("none");
        }
      }
    });

    test(`57.8 from 560px the mark and the four links share one row, under it they wrap, and at 375px the four links keep one line (${target.name})`, async ({
      page,
    }) => {
      await openWithRun(page, target, { width: 560, height: 812 });
      let bar = await readBar(page);
      expect(bar.mark.right, "560").toBeLessThanOrEqual(bar.nav.left);
      expect(
        Math.abs((bar.mark.top + bar.mark.bottom) / 2 - (bar.nav.top + bar.nav.bottom) / 2),
        "560",
      ).toBeLessThan(2);
      expect(new Set(bar.links.map((l) => Math.round(l.top))).size, "560").toBe(1);
      for (const width of [559, 375]) {
        await openWithRun(page, target, { width, height: 812 });
        bar = await readBar(page);
        expect(bar.mark.bottom, `${width}`).toBeLessThanOrEqual(bar.nav.top + 0.5);
        expect(new Set(bar.links.map((l) => Math.round(l.top))).size, `${width}`).toBe(1);
        expect(Math.max(...bar.links.map((l) => l.right)), `${width}`).toBeLessThanOrEqual(width);
      }
    });
  }

  test("17.8 on the Verdict only, the h1 starts 28px under the rule from 768px and 16px under it below", async ({
    page,
  }) => {
    const verdict = TARGETS[0];
    if (verdict === undefined) throw new Error("no verdict target");
    for (const [size, gap] of [
      [WIDE, 28],
      [MID, 28],
      [NARROW, 16],
    ] as const) {
      await openWithRun(page, verdict, size);
      const bar = await readBar(page);
      expect(bar.title.top - bar.ruleBottom, `${size.width}`).toBeCloseTo(gap, 0);
    }
  });

  test("17.10 the Landing with a Run shows four links and its header is at most 100px tall at 375px", async ({
    page,
  }) => {
    const landing = TARGETS[4];
    if (landing === undefined) throw new Error("no landing target");
    await openWithRun(page, landing, NARROW);
    const bar = await readBar(page);
    expect(bar.links).toHaveLength(4);
    expect(bar.ruleBottom - bar.header.top).toBeLessThanOrEqual(100);
    await openWithRun(page, landing, WIDE);
    expect((await readBar(page)).links).toHaveLength(4);
  });
});

test.describe("the bar without a Run", () => {
  test("17.1 under 768px, two links and the mark share one row of at least 56px", async ({
    page,
  }) => {
    await openWithoutRun(page, NARROW);
    const bar = await readBar(page);
    expect(bar.links).toHaveLength(2);
    expect(bar.rows[0]).toBeGreaterThanOrEqual(56);
    expect(bar.mark.right).toBeLessThanOrEqual(bar.nav.left);
    expect(bar.ruleBottom - bar.header.top).toBeLessThanOrEqual(100);
  });

  test("57.8 without a Run the Bestiary shows the mark and two links on one row at 375px, 28px apart", async ({
    page,
  }) => {
    for (const size of [NARROW, MID]) {
      await page.setViewportSize(size);
      await page.goto("/#/bestiary");
      await page.reload();
      await expect(page.locator(".page[data-screen='bestiary'] h1.page__title")).toBeVisible();
      const bar = await readBar(page);
      const label = `${size.width}`;
      expect(bar.links.length, label).toBe(2);
      expect(bar.mark.right, label).toBeLessThanOrEqual(bar.nav.left);
      expect(
        Math.abs((bar.mark.top + bar.mark.bottom) / 2 - (bar.nav.top + bar.nav.bottom) / 2),
        label,
      ).toBeLessThan(2);
      expect(bar.rows[0], label).toBeGreaterThanOrEqual(size.width < 768 ? 56 : 64);
      const gap = (bar.links[1]?.left ?? 0) - (bar.links[0]?.right ?? 0);
      expect(gap, label).toBeCloseTo(28, 0);
    }
  });
});
