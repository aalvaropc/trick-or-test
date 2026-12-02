import { expect, type Page, test } from "@playwright/test";
import { installOriginGuard } from "./helpers/origin-guard.js";

const ORIGIN = "http://127.0.0.1:4173";
const NARROW = { width: 375, height: 812 } as const;
const WIDE = { width: 1280, height: 800 } as const;
const SIZES = [WIDE, NARROW] as const;
const RUNS = ["before", "after"] as const;

const PLEX = "IBM Plex Sans";
const MONO = "JetBrains Mono";
const DISPLAY = "IM Fell English";

const VERDICT = ".page[data-screen='verdict']";

/** The table "Prose classes of the Verdict", with the weight of each one. */
const PROSE: ReadonlyArray<readonly [string, string]> = [
  [".verdict__lead", "400"],
  [".verdict__figure-caption", "400"],
  [".verdict__figure-note", "400"],
  [".verdict__card-note", "400"],
  [".verdict__card-cta", "600"],
  [".verdict__card-bug", "400"],
  [".verdict__block-line", "400"],
  [".checks__arrow", "400"],
  [".checks__caption", "400"],
  [".checks__note", "400"],
  [".claims__sentence", "400"],
  [".seal__reason", "400"],
  [".claim__name", "400"],
  [".stray-row__kind", "400"],
  [".strays__note", "400"],
  [".verdict__foot-note", "400"],
  [".verdict__foot-files", "400"],
];

const DISPLAY_ELEMENTS = [
  "h1.page__title",
  ".verdict__block-heading",
  ".promise-group__title",
  ".stray-row__species",
  ".verdict__card-text",
] as const;
const MONO_ELEMENTS = [
  ".verdict__run-line",
  ".verdict__figure-label",
  ".verdict__figure-number",
  ".verdict__card-state",
  ".verdict__card-where",
  ".verdict__proof",
  ".checks__number",
  ".promise-group__number",
  ".promise-group__counts",
  ".seal__set-aside",
  ".seal__aside .seal__label",
  ".claim__file",
  ".claim__id",
  ".claims__legend",
  ".stray-row__count",
  ".stray-row__through-line",
  ".verdict__foot-tools",
] as const;

async function open(
  page: Page,
  run: (typeof RUNS)[number],
  size: { width: number; height: number },
): Promise<void> {
  await page.setViewportSize(size);
  await page.goto(`/#/demo/${run}`);
  await page.reload();
  await expect(page.locator(`${VERDICT} h1.page__title`)).toBeVisible();
  await expect(page.locator(`${VERDICT} .claims .claim`).first()).toBeAttached();
  await expect(page.locator(`${VERDICT} .strays .stray-row`).first()).toBeAttached();
  await page.waitForLoadState("networkidle");
}

async function openAllDetails(page: Page): Promise<void> {
  await page.evaluate(() => {
    for (const d of document.querySelectorAll("details")) d.open = true;
  });
}

/** The first family (quotes removed) and the weight, or undefined when the element is absent. */
async function face(
  page: Page,
  selector: string,
): Promise<{ family: string; weight: string } | undefined> {
  const where = `${VERDICT} ${selector}`;
  if ((await page.locator(where).count()) === 0) return undefined;
  return page
    .locator(where)
    .first()
    .evaluate((el) => {
      const style = getComputedStyle(el);
      const first = style.fontFamily.split(",")[0] ?? "";
      return { family: first.trim().replace(/["']/g, ""), weight: style.fontWeight };
    });
}

test("18.33 every prose class of the table has the computed first family IBM Plex Sans and weight 400 (600 for verdict__card-cta), and the titles, numbers, labels, ids, file names, status words and the tools line keep IM Fell English or JetBrains Mono", async ({
  page,
}) => {
  const foreign = installOriginGuard(page, ORIGIN);
  for (const size of SIZES) {
    const seen = new Set<string>();
    for (const run of RUNS) {
      await open(page, run, size);
      await openAllDetails(page);
      const where = `${size.width} ${run}`;
      for (const [selector, weight] of PROSE) {
        const found = await face(page, selector);
        if (found === undefined) continue;
        seen.add(selector);
        expect(found, `${where} ${selector}`).toEqual({ family: PLEX, weight });
      }
      for (const selector of DISPLAY_ELEMENTS) {
        const found = await face(page, selector);
        if (found === undefined) continue;
        expect(found.family, `${where} ${selector}`).toBe(DISPLAY);
      }
      for (const selector of MONO_ELEMENTS) {
        const found = await face(page, selector);
        if (found === undefined) continue;
        expect(found.family, `${where} ${selector}`).toBe(MONO);
      }
      // The Card is drawn in both runs.
      expect(await page.locator(`${VERDICT} .verdict__card`).count(), `${where} card`).toBe(1);
    }
    for (const [selector] of PROSE) {
      expect(seen.has(selector), `${size.width} ${selector} is on the page`).toBe(true);
    }
  }
  expect(foreign).toEqual([]);
});

test("18.33 seal__text keeps IM Fell English", async ({ page }) => {
  for (const run of RUNS) {
    await open(page, run, WIDE);
    await openAllDetails(page);
    expect(await page.locator(`${VERDICT} .seal__text`).count(), run).toBeGreaterThan(0);
    const found = await face(page, ".seal__text");
    expect(found?.family, run).toBe(DISPLAY);
  }
});

test("8.3 only latin-400 and latin-600 of IBM Plex Sans are requested and loaded, from the page origin", async ({
  context,
}) => {
  for (const run of RUNS) {
    for (const size of SIZES) {
      const page = await context.newPage();
      const foreign = installOriginGuard(page, ORIGIN);
      const requests: string[] = [];
      const statuses = new Map<string, number>();
      page.on("request", (request) => {
        if (/ibm-plex-sans/i.test(request.url())) requests.push(request.url());
      });
      page.on("response", (response) => {
        if (/ibm-plex-sans/i.test(response.url())) statuses.set(response.url(), response.status());
      });
      await page.setViewportSize(size);
      await page.goto(`/#/demo/${run}`);
      await expect(page.locator(`${VERDICT} h1.page__title`)).toBeVisible();
      await page.waitForLoadState("networkidle");

      const where = `${run} ${size.width}`;
      expect(requests.length, where).toBe(2);
      expect(
        requests.filter((url) => /latin-400-.*\.woff2$/.test(url)),
        where,
      ).toHaveLength(1);
      expect(
        requests.filter((url) => /latin-600-.*\.woff2$/.test(url)),
        where,
      ).toHaveLength(1);
      for (const url of requests) {
        const parsed = new URL(url);
        expect(parsed.origin, where).toBe(ORIGIN);
        expect(statuses.get(url), `${where} ${url}`).toBe(200);
      }
      const faces = await page.evaluate(async () => {
        await document.fonts.ready;
        return Array.from(document.fonts)
          .filter((f) => f.family.replace(/["']/g, "") === "IBM Plex Sans")
          .map((f) => ({ weight: f.weight, status: f.status }))
          .sort((a, b) => a.weight.localeCompare(b.weight));
      });
      expect(faces, where).toEqual([
        { weight: "400", status: "loaded" },
        { weight: "600", status: "loaded" },
      ]);
      expect(foreign, where).toEqual([]);
      await page.close();
    }
  }
});

test("18.34 the computed font-variant-ligatures of the screen root and of a claim name is none", async ({
  page,
}) => {
  for (const run of RUNS) {
    await open(page, run, WIDE);
    const root = await page
      .locator(VERDICT)
      .first()
      .evaluate((el) => getComputedStyle(el).fontVariantLigatures);
    expect(root, `${run} root`).toBe("none");
    const name = await page
      .locator(`${VERDICT} .claim__name`)
      .first()
      .evaluate((el) => getComputedStyle(el).fontVariantLigatures);
    expect(name, `${run} claim name`).toBe("none");
  }
});

test("8.6 with the two Plex files blocked every prose element is visible and no route is wider than its viewport at 375 and 1280", async ({
  page,
}) => {
  await page.route(/ibm-plex-sans.*\.woff2?(\?.*)?$/i, (route) => route.abort());
  for (const size of [NARROW, WIDE]) {
    for (const run of RUNS) {
      await open(page, run, size);
      await openAllDetails(page);
      for (const [selector] of PROSE) {
        const matches = page.locator(`${VERDICT} ${selector}`);
        if ((await matches.count()) === 0) continue;
        const where = `${size.width} ${run} ${selector}`;
        const first = matches.first();
        await expect(first, where).toBeVisible();
        const box = await first.boundingBox();
        expect(box?.width ?? 0, where).toBeGreaterThan(0);
        expect(box?.height ?? 0, where).toBeGreaterThan(0);
        expect((await face(page, selector))?.family, where).toBe(PLEX);
      }
      const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
      expect(scrollWidth, `${size.width} ${run}`).toBeLessThanOrEqual(size.width);
    }
  }
});
