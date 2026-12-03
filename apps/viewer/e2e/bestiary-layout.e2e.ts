import { expect, type Page, test } from "@playwright/test";
import { collectProblems } from "./helpers/collectors.js";
import { installOriginGuard } from "./helpers/origin-guard.js";

const ORIGIN = "http://127.0.0.1:4173";
const SCREEN = ".page[data-screen='bestiary']";

interface Size {
  readonly width: number;
  readonly height: number;
}

const SIZES: readonly Size[] = [
  { width: 375, height: 812 },
  { width: 768, height: 1024 },
  { width: 1280, height: 800 },
];

const STATES = [
  { name: "with the before run", run: true },
  { name: "with no run", run: false },
] as const;

/** The self-check of 64.6: a message when a measure is off by more than the tolerance. */
const measureMismatch = (
  label: string,
  actual: number,
  expected: number,
  tolerance = 0.5,
): string | undefined =>
  Math.abs(actual - expected) <= tolerance
    ? undefined
    : `${label}: expected ${expected}, read ${actual}`;

async function openBestiary(page: Page, run: boolean, size: Size): Promise<void> {
  await page.setViewportSize(size);
  if (run) {
    await page.goto("/#/demo/before");
    await expect(page.locator(".page[data-screen='verdict'] h1.page__title")).toBeVisible();
    await page.evaluate(() => {
      window.location.hash = "#/bestiary";
    });
  } else {
    await page.goto("/#/bestiary");
  }
  await expect(page.locator(`${SCREEN} h1.page__title`)).toBeVisible();
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => document.fonts.ready);
}

interface Box {
  readonly top: number;
  readonly bottom: number;
  readonly left: number;
  readonly right: number;
  readonly width: number;
  readonly height: number;
}

/** The boxes of every element that a selector matches, in page coordinates. */
function boxes(page: Page, selector: string): Promise<Box[]> {
  return page.evaluate(
    (sel) =>
      [...document.querySelectorAll(sel)].map((el) => {
        const r = el.getBoundingClientRect();
        return {
          top: r.top + window.scrollY,
          bottom: r.bottom + window.scrollY,
          left: r.left,
          right: r.right,
          width: r.width,
          height: r.height,
        };
      }),
    selector,
  );
}

async function box(page: Page, selector: string): Promise<Box> {
  const found = (await boxes(page, selector))[0];
  if (found === undefined) throw new Error(`no box for ${selector}`);
  return found;
}

function firstFamily(page: Page, selector: string): Promise<string> {
  return page
    .locator(selector)
    .first()
    .evaluate((el) =>
      (getComputedStyle(el).fontFamily.split(",")[0] ?? "").trim().replace(/["']/g, ""),
    );
}

for (const state of STATES) {
  for (const size of SIZES) {
    const where = `${state.name} at ${size.width}`;

    test(`64.2 the route draws the Bestiary with its h1, its tab title and its bar (${where})`, async ({
      page,
    }) => {
      await openBestiary(page, state.run, size);
      expect(await page.locator(".page").getAttribute("data-screen")).toBe("bestiary");
      await expect(page.locator("h1")).toHaveCount(1);
      await expect(page.locator("h1")).toHaveText("Seven species, four states");
      expect(await page.title()).toBe("Bestiary - Trick or Test");
      const links = page.locator(".page__nav > a");
      await expect(links).toHaveText(
        state.run ? ["Verdict", "History", "Plain view", "Bestiary"] : ["Plain view", "Bestiary"],
      );
      const current = page.locator(".page__nav > a[aria-current='page']");
      await expect(current).toHaveCount(1);
      await expect(current).toHaveText("Bestiary");
      expect(await current.getAttribute("href")).toBe("#/bestiary");
    });

    test(`61.11 no horizontal scroll and no element past the right edge (${where})`, async ({
      page,
    }) => {
      await openBestiary(page, state.run, size);
      const measured = await page.evaluate(() => {
        const width = document.documentElement.clientWidth;
        const over = [...document.querySelectorAll("body *")]
          .filter((el) => el.getBoundingClientRect().right > width + 0.5)
          .slice(0, 5)
          .map((el) => `${el.tagName}.${String(el.getAttribute("class"))}`);
        return { scrollWidth: document.documentElement.scrollWidth, width, over };
      });
      expect(measured.scrollWidth).toBeLessThanOrEqual(size.width);
      expect(measured.over).toEqual([]);
    });

    test(`64.2 no error in the console and no failed or foreign request (${where})`, async ({
      page,
    }) => {
      const problems = collectProblems(page);
      const foreign = installOriginGuard(page, ORIGIN);
      await openBestiary(page, state.run, size);
      await page.mouse.wheel(0, 20000);
      await page.waitForLoadState("networkidle");
      expect(problems.consoleErrors).toEqual([]);
      expect(problems.pageErrors).toEqual([]);
      expect(problems.failedRequests).toEqual([]);
      expect(problems.badResponses).toEqual([]);
      expect(foreign).toEqual([]);
    });

    test(`64.3 the layout of the Reading block, the entries, the cards and the grid (${where})`, async ({
      page,
    }) => {
      await openBestiary(page, state.run, size);
      const wide = size.width >= 1024;
      // Reading one creature: two columns from 1024 px, one under it (61.5).
      const figure = await box(page, `${SCREEN} .bestiary__figure`);
      const key = await box(page, `${SCREEN} .bestiary__key`);
      if (wide) {
        expect(figure.right).toBeLessThanOrEqual(key.left);
        expect(measureMismatch("reading tops", key.top, figure.top, 1)).toBeUndefined();
      } else {
        expect(key.top).toBeGreaterThanOrEqual(figure.bottom);
      }
      // The Reading plate is 320 px, and shrinks with a narrower page (61.4).
      const reading = await box(page, `${SCREEN} .bestiary__art .creature svg`);
      if (size.width >= 768) {
        expect(measureMismatch("reading plate", reading.width, 320)).toBeUndefined();
      } else {
        expect(reading.width).toBeLessThanOrEqual(320);
        expect(reading.width).toBeGreaterThanOrEqual(300);
      }
      expect(measureMismatch("reading square", reading.height, reading.width)).toBeUndefined();
      // Every Species plate and State plate is 200 px (61.4).
      const plates = await boxes(
        page,
        `${SCREEN} .bestiary__entry .creature svg, ${SCREEN} .bestiary__card .creature svg`,
      );
      expect(plates).toHaveLength(11);
      for (const plate of plates) {
        expect(measureMismatch("plate width", plate.width, 200)).toBeUndefined();
        expect(measureMismatch("plate height", plate.height, 200)).toBeUndefined();
      }
      // An entry: plate and text side by side from 768 px, stacked under it (61.6).
      const entryPlates = await boxes(page, `${SCREEN} .bestiary__entry > .bestiary__plate`);
      const entryTexts = await boxes(page, `${SCREEN} .bestiary__entry > .bestiary__entry-text`);
      expect(entryPlates).toHaveLength(7);
      entryPlates.forEach((plate, i) => {
        const text = entryTexts[i];
        if (text === undefined) throw new Error("no entry text");
        if (size.width >= 768) expect(plate.right).toBeLessThanOrEqual(text.left);
        else expect(text.top).toBeGreaterThanOrEqual(plate.bottom);
      });
      // The four cards: four on one row from 1100 px, two from 640 px, one under it (61.9).
      const cards = await boxes(page, `${SCREEN} .bestiary__card`);
      expect(cards).toHaveLength(4);
      const rows = new Set(cards.map((c) => Math.round(c.top))).size;
      expect(rows).toBe(size.width >= 1100 ? 1 : size.width >= 640 ? 2 : 4);
      // The 28 small drawings are 48 px (60.7).
      const small = await boxes(page, `${SCREEN} .bestiary__grid td .creature svg`);
      expect(small).toHaveLength(28);
      for (const drawing of small) {
        expect(measureMismatch("small width", drawing.width, 48)).toBeUndefined();
        expect(measureMismatch("small height", drawing.height, 48)).toBeUndefined();
      }
    });

    test(`61.12 the Bestiary carries no transition and no animation (${where})`, async ({
      page,
    }) => {
      for (const motion of ["no-preference", "reduce"] as const) {
        await page.emulateMedia({ reducedMotion: motion });
        await openBestiary(page, state.run, size);
        const moving = await page.evaluate(() => {
          const out: string[] = [];
          for (const el of document.querySelectorAll(".page, .page *")) {
            const s = getComputedStyle(el);
            if (s.transitionDuration !== "0s" || s.animationName !== "none") {
              out.push(`${el.tagName}.${String(el.getAttribute("class"))}`);
            }
          }
          return out;
        });
        expect(moving, motion).toEqual([]);
      }
    });
  }
}

test("61.14 the prose classes use IBM Plex Sans, the titles IM Fell English, the data JetBrains Mono, and no ligature", async ({
  page,
}) => {
  await openBestiary(page, true, { width: 1280, height: 800 });
  for (const selector of [
    ".bestiary__lede",
    ".bestiary__line",
    ".bestiary__key-text",
    ".bestiary__kind",
    ".bestiary__fact-text",
    ".bestiary__means",
  ]) {
    expect(await firstFamily(page, `${SCREEN} ${selector}`), selector).toBe("IBM Plex Sans");
  }
  for (const selector of ["h1", ".bestiary__heading", ".bestiary__name", ".bestiary__promise"]) {
    expect(await firstFamily(page, `${SCREEN} ${selector}`), selector).toBe("IM Fell English");
  }
  for (const selector of [
    ".bestiary__fact dt",
    ".bestiary__count",
    ".bestiary__chip",
    ".bestiary__state",
  ]) {
    expect(await firstFamily(page, `${SCREEN} ${selector}`), selector).toBe("JetBrains Mono");
  }
  const counts = page.locator(`${SCREEN} .bestiary__count`).first();
  expect(await counts.evaluate((el) => getComputedStyle(el).fontSize)).toBe("14px");
  expect(
    await page.locator(SCREEN).evaluate((el) => getComputedStyle(el).fontVariantLigatures),
  ).toBe("none");
});

test("64.4 with no run the page shows no Run content, and with the before run it shows it", async ({
  page,
}) => {
  const terms = () => page.locator(`${SCREEN} .bestiary__fact dt`).allTextContents();
  await openBestiary(page, false, { width: 1280, height: 800 });
  await expect(page.locator(`${SCREEN} main a[href^="#/mutant/"]`)).toHaveCount(0);
  await expect(page.locator(`${SCREEN} [data-glyph]`)).toHaveCount(0);
  for (const term of ["In this run", "Example", "Breaks"])
    expect(await terms()).not.toContain(term);

  await openBestiary(page, true, { width: 1280, height: 800 });
  await expect(page.locator(`${SCREEN} main a[href^="#/mutant/"]`)).toHaveCount(7);
  expect((await terms()).filter((t) => t === "In this run")).toHaveLength(11);
  expect((await terms()).filter((t) => t === "Example")).toHaveLength(7);
  await expect(page.locator(`${SCREEN} .bestiary__art [data-glyph]`)).toHaveText("7.4");
});

test("64.6 the self-check reports a measure that differs by one", () => {
  expect(measureMismatch("plate width", 199, 200)).toBe("plate width: expected 200, read 199");
  expect(measureMismatch("small width", 49, 48)).toBeDefined();
  expect(measureMismatch("cards", 27, 28)).toBeDefined();
  expect(measureMismatch("plate width", 200, 200)).toBeUndefined();
});
