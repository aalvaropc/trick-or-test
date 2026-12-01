import { expect, type Page, test } from "@playwright/test";
import { installOriginGuard } from "./helpers/origin-guard.js";

const ORIGIN = "http://127.0.0.1:4173";
const NARROW = { width: 375, height: 812 } as const;
const WIDE = { width: 1280, height: 800 } as const;
const SIZES = [WIDE, NARROW] as const;

const PLEX = "IBM Plex Sans";
const MONO = "JetBrains Mono";
const DISPLAY = "IM Fell English";

const LANDING = ".page[data-screen='landing']";
const STEPS = ["1 · Broken", "2 · Unnoticed", "3 · Caught"] as const;

/** Plex elements of the design's face table with the weight each one has. */
const PLEX_ELEMENTS: ReadonlyArray<readonly [string, string]> = [
  [".landing__intro", "400"],
  [".replay__line", "400"],
  [".replay__story", "400"],
  [".replay__caption", "400"],
  [".replay__legend", "400"],
  [".witness__opening", "400"],
  [".witness__note", "400"],
  [".witness__why-paragraph", "400"],
  [".coverage__line", "400"],
  [".coverage__caption", "400"],
  [".coverage__fact-line", "400"],
  [".built__opening", "400"],
  [".built__description", "400"],
  [".load-run__sentence", "400"],
  [".load-run__privacy", "400"],
  [".load-run__files", "400"],
  [".drop-zone > p", "400"],
  [".landing__provenance", "400"],
  [".landing__end-row summary", "400"],
  [".replay__main", "600"],
  [".built__entry a", "600"],
  [".file-picker .button", "600"],
];
/** Read only once the font licences are open. */
const OPENED_PLEX: ReadonlyArray<readonly [string, string]> = [
  [".landing__end-row details > p", "400"],
];

const MONO_ELEMENTS = [
  ".landing__eyebrow",
  ".page__nav",
  ".replay__toggle",
  ".replay__criterion-id",
  ".replay__footer",
  ".witness__label",
  ".coverage__row-label",
] as const;
const DISPLAY_ELEMENTS = [
  ".page__title",
  ".replay__heading",
  ".witness__title",
  ".coverage__heading",
  ".built__title",
  ".load-run__title",
] as const;

async function open(page: Page, size: { width: number; height: number }): Promise<void> {
  await page.setViewportSize(size);
  await page.goto("/#/");
  await page.reload();
  await expect(page.locator("h1.page__title")).toBeVisible();
  await expect(page.locator(".replay")).toBeVisible();
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => window.scrollTo(0, 0));
}

async function toStep(page: Page, label: string): Promise<void> {
  const toggle = page.getByRole("button", { name: label, exact: true });
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
}

/** The first family (quotes removed) and the weight, or undefined when the element is absent. */
async function face(
  page: Page,
  selector: string,
): Promise<{ family: string; weight: string } | undefined> {
  const target = page.locator(`${LANDING} ${selector}`).first();
  if ((await page.locator(`${LANDING} ${selector}`).count()) === 0) return undefined;
  return target.evaluate((el) => {
    const style = getComputedStyle(el);
    const first = style.fontFamily.split(",")[0] ?? "";
    return { family: first.trim().replace(/["']/g, ""), weight: style.fontWeight };
  });
}

test("8.2 the prose elements use IBM Plex Sans and every other element keeps its face", async ({
  page,
}) => {
  const foreign = installOriginGuard(page, ORIGIN);
  for (const size of SIZES) {
    await open(page, size);
    const seen = new Set<string>();

    for (const label of STEPS) {
      await toStep(page, label);
      const caught = label === STEPS[2];
      const where = `${size.width} ${label}`;
      for (const [selector, weight] of PLEX_ELEMENTS) {
        const found = await face(page, selector);
        if (found === undefined) continue;
        seen.add(selector);
        // The Replay button is 600 on every Step. The Caught line keeps its declared 700.
        const expected = caught && selector === ".replay__line" ? "700" : weight;
        expect(found, `${where} ${selector}`).toEqual({ family: PLEX, weight: expected });
      }
      for (const selector of MONO_ELEMENTS) {
        const found = await face(page, selector);
        if (found === undefined) continue;
        expect(found.family, `${where} ${selector}`).toBe(MONO);
      }
      for (const selector of DISPLAY_ELEMENTS) {
        const found = await face(page, selector);
        if (found === undefined) continue;
        expect(found.family, `${where} ${selector}`).toBe(DISPLAY);
      }
      // Read after the click to a Step: the new label (mono) and the Caught Replay.
      const newLabel = await face(page, ".replay__new-label");
      if (newLabel !== undefined) expect(newLabel.family, `${where} new-label`).toBe(MONO);
      if (caught) {
        const line = await face(page, ".replay__line");
        expect(line, "caught line").toEqual({ family: PLEX, weight: "700" });
        const main = await face(page, ".replay__main");
        expect(main, "caught main").toEqual({ family: PLEX, weight: "600" });
      }
    }

    for (const [selector] of PLEX_ELEMENTS) {
      expect(seen.has(selector), `${size.width} ${selector} is on the page`).toBe(true);
    }

    await page.locator(`${LANDING} .landing__end-row summary`).click();
    for (const [selector, weight] of OPENED_PLEX) {
      expect(await face(page, selector), `${size.width} ${selector}`).toEqual({
        family: PLEX,
        weight,
      });
    }
    const licence = await face(page, "[data-licence='ibm-plex-sans']");
    expect(licence?.family, `${size.width} third licence text`).toBe(MONO);
    const licenceHeading = await face(page, ".landing__end-row details h2");
    expect(licenceHeading?.family, `${size.width} licence heading`).toBe(DISPLAY);
  }
  expect(foreign).toEqual([]);
});

test("8.5 the faces of weight 400 and 600 load from the page's own origin and no other weight is requested", async ({
  context,
}) => {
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
    await page.goto("/#/");
    await expect(page.locator("h1.page__title")).toBeVisible();
    await expect(page.locator(".replay")).toBeVisible();
    await page.waitForLoadState("networkidle");

    const where = `${size.width}`;
    expect(requests.length, where).toBe(2);
    expect(
      requests.every((url) => url.endsWith(".woff2")),
      where,
    ).toBe(true);
    expect(
      requests.filter((url) => /latin-400-/.test(url)),
      where,
    ).toHaveLength(1);
    expect(
      requests.filter((url) => /latin-600-/.test(url)),
      where,
    ).toHaveLength(1);
    for (const url of requests) {
      const parsed = new URL(url);
      expect(parsed.origin, where).toBe(ORIGIN);
      expect(parsed.pathname.startsWith("/trick-or-test/assets/"), `${where} ${url}`).toBe(true);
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
});

test("8.6 with the IBM Plex Sans files blocked the prose stays visible and no route is wider than its viewport", async ({
  page,
}) => {
  await page.route(/ibm-plex-sans.*\.woff2?(\?.*)?$/i, (route) => route.abort());
  for (const size of [NARROW, WIDE]) {
    await open(page, size);
    for (const [selector] of PLEX_ELEMENTS) {
      for (const label of STEPS) {
        await toStep(page, label);
        const locator = page.locator(`${LANDING} ${selector}`).first();
        if ((await page.locator(`${LANDING} ${selector}`).count()) === 0) continue;
        const where = `${size.width} ${label} ${selector}`;
        await expect(locator, where).toBeVisible();
        const box = await locator.boundingBox();
        expect(box?.width ?? 0, where).toBeGreaterThan(0);
        expect(box?.height ?? 0, where).toBeGreaterThan(0);
        expect((await face(page, selector))?.family, where).toBe(PLEX);
      }
    }
    const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(scrollWidth, `${size.width}`).toBeLessThanOrEqual(size.width);
  }
});
