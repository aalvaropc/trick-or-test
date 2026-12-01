import { expect, type Page, test } from "@playwright/test";
import { installOriginGuard } from "./helpers/origin-guard.js";

const ORIGIN = "http://127.0.0.1:4173";
const NARROW = { width: 375, height: 812 } as const;
const JUST_NARROW = { width: 767, height: 800 } as const;
const JUST_WIDE = { width: 768, height: 800 } as const;
const WIDE = { width: 1280, height: 800 } as const;
const BONE = "rgb(233, 226, 208)";
const BONE_DIM = "rgb(185, 179, 166)";
const MIST = "rgb(122, 134, 153)";
const RULE = "rgb(42, 47, 56)";

async function open(page: Page, size: { width: number; height: number }): Promise<void> {
  await page.setViewportSize(size);
  await page.goto("/#/");
  await page.reload();
  await expect(page.locator("h1.page__title")).toBeVisible();
  await expect(page.locator(".load-run")).toBeVisible();
  await expect(page.locator(".built")).toBeVisible();
  await page.waitForLoadState("networkidle");
}
function css(page: Page, selector: string, property: string): Promise<string> {
  return page
    .locator(selector)
    .first()
    .evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), property);
}
type Box = {
  top: number;
  bottom: number;
  left: number;
  right: number;
  width: number;
  height: number;
};
async function boxes(page: Page, selector: string): Promise<Box[]> {
  return page.locator(selector).evaluateAll((els) =>
    els.map((el) => {
      const r = el.getBoundingClientRect();
      return {
        top: r.top,
        bottom: r.bottom,
        left: r.left,
        right: r.right,
        width: r.width,
        height: r.height,
      };
    }),
  );
}
async function box(page: Page, selector: string): Promise<Box> {
  const found = (await boxes(page, selector))[0];
  if (found === undefined) throw new Error(`no box for ${selector}`);
  return found;
}
const px = (value: string): number => Number.parseFloat(value);

test("12.29 Built inside Kiro entries are equal columns wide and stack narrower, each link holds only its link text and its description sits outside it", async ({
  page,
}) => {
  const foreign = installOriginGuard(page, ORIGIN);

  for (const size of [WIDE, JUST_WIDE]) {
    await open(page, size);
    const where = `${size.width}`;
    const entries = await boxes(page, ".built__entry");
    expect(entries.length, where).toBeGreaterThan(1);
    for (let i = 1; i < entries.length; i++) {
      const prev = entries[i - 1] as Box;
      const next = entries[i] as Box;
      expect(Math.abs(next.top - prev.top), where).toBeLessThan(1);
      expect(next.left - prev.right, where).toBeCloseTo(24, 1);
      expect(Math.abs(next.width - prev.width), where).toBeLessThan(1);
    }
  }

  await open(page, WIDE);
  expect(await css(page, ".built__entry", "border-top-width")).toBe("1px");
  expect(await css(page, ".built__entry", "border-top-color")).toBe(RULE);
  expect(await css(page, ".built__entry", "padding-top")).toBe("14px");
  expect(await css(page, ".built__entry", "padding-bottom")).toBe("14px");
  expect(await css(page, ".built__entry a", "font-weight")).toBe("600");
  expect(await css(page, ".built__description", "font-size")).toBe("14px");
  expect(await css(page, ".built__description", "color")).toBe(BONE_DIM);
  const first = page.locator(".built__entry").first();
  expect(await first.locator("a").evaluate((el) => el.children.length)).toBe(0);
  expect(await first.locator("a p, a .built__description").count()).toBe(0);
  expect(await first.locator("> .built__description").count()).toBe(1);
  expect(await first.locator(".built__description").evaluate((el) => el.children.length)).toBe(0);
  const link = await box(page, ".built__entry a");
  const description = await box(page, ".built__description");
  expect(description.top).toBeGreaterThanOrEqual(link.bottom - 0.5);

  for (const size of [JUST_NARROW, NARROW]) {
    await open(page, size);
    const where = `${size.width}`;
    const entries = await boxes(page, ".built__entry");
    for (let i = 1; i < entries.length; i++) {
      const prev = entries[i - 1] as Box;
      const next = entries[i] as Box;
      expect(next.top, where).toBeGreaterThanOrEqual(prev.bottom - 0.5);
      expect(Math.abs(next.left - prev.left), where).toBeLessThan(1);
      expect(Math.abs(next.width - prev.width), where).toBeLessThan(1);
    }
  }
  expect(foreign).toEqual([]);
});

test("12.30 Load your own run is one Panel, two columns wide and one column narrower (grid placement of the five flat children)", async ({
  page,
}) => {
  const foreign = installOriginGuard(page, ORIGIN);

  await open(page, WIDE);
  expect(await page.locator(".load-run").count()).toBe(1);
  expect(await css(page, ".load-run", "padding")).toBe("40px");
  expect(await css(page, ".load-run", "border-top-left-radius")).toBe("4px");
  expect(await css(page, ".load-run", "display")).toBe("grid");
  expect(await css(page, ".load-run", "column-gap")).toBe("48px");
  expect(await css(page, ".load-run__title", "font-family")).toContain("IM Fell");
  expect(await css(page, ".load-run__title", "font-size")).toBe("38px");
  expect(px(await css(page, ".load-run__title", "line-height"))).toBeCloseTo(41.8, 1);
  expect(await css(page, ".load-run__title", "color")).toBe(BONE);
  expect(await page.locator(".load-run").evaluate((el) => el.children.length)).toBe(5);

  const title = await box(page, ".load-run__title");
  const sentence = await box(page, ".load-run__sentence");
  const zone = await box(page, ".load-run > .drop-zone");
  const privacy = await box(page, ".load-run__privacy");
  const files = await box(page, ".load-run__files");
  expect(title.right).toBeLessThanOrEqual(zone.left - 47);
  expect(sentence.right).toBeLessThanOrEqual(zone.left - 47);
  expect(Math.abs(title.left - sentence.left)).toBeLessThan(1);
  expect(Math.abs(privacy.left - zone.left)).toBeLessThan(1);
  expect(Math.abs(files.left - zone.left)).toBeLessThan(1);
  expect(privacy.top).toBeGreaterThanOrEqual(zone.bottom - 0.5);
  expect(files.top).toBeGreaterThanOrEqual(privacy.bottom - 0.5);
  expect(sentence.top).toBeGreaterThanOrEqual(title.bottom - 0.5);
  const pairMiddle = (title.top + sentence.bottom) / 2;
  const zoneMiddle = (zone.top + zone.bottom) / 2;
  expect(Math.abs(pairMiddle - zoneMiddle)).toBeLessThan(2);

  await open(page, JUST_WIDE);
  expect(await css(page, ".load-run", "column-gap")).toBe("48px");
  expect((await box(page, ".load-run__title")).right).toBeLessThan(
    (await box(page, ".load-run > .drop-zone")).left,
  );

  for (const size of [JUST_NARROW, NARROW]) {
    await open(page, size);
    const where = `${size.width}`;
    expect(await css(page, ".load-run", "padding"), where).toBe("20px");
    expect(await css(page, ".load-run", "row-gap"), where).toBe("20px");
    expect(await css(page, ".load-run__title", "font-size"), where).toBe("28px");
    const list = await page
      .locator(".load-run")
      .evaluate((el) => [...el.children].map((c) => c.getBoundingClientRect()));
    for (let i = 1; i < list.length; i++) {
      const prev = list[i - 1];
      const next = list[i];
      if (prev === undefined || next === undefined) throw new Error("missing child");
      expect(next.top - prev.bottom, `${where} child ${i}`).toBeCloseTo(20, 1);
      expect(Math.abs(next.left - prev.left), `${where} child ${i}`).toBeLessThan(1);
    }
  }
  expect(foreign).toEqual([]);
});

test("12.31 the provenance line and Font licences share one row with a rule above", async ({
  page,
}) => {
  const foreign = installOriginGuard(page, ORIGIN);

  await open(page, WIDE);
  const row = await box(page, ".landing__end-row");
  const line = await box(page, ".landing__provenance");
  const licences = await box(page, ".landing__end-row details");
  expect(Math.abs(line.top - licences.top)).toBeLessThan(2);
  expect(line.left).toBeLessThan(licences.left);
  expect(licences.right).toBeCloseTo(row.right, 0);
  expect(await css(page, ".landing__end-row", "border-top-width")).toBe("1px");
  expect(await css(page, ".landing__end-row", "border-top-color")).toBe(RULE);
  expect(await css(page, ".landing__end-row", "padding-top")).toBe("18px");
  expect(await css(page, ".landing__end-row", "font-size")).toBe("14px");
  expect(await css(page, ".landing__end-row", "color")).toBe(MIST);
  expect(await css(page, ".landing__provenance", "color")).toBe(MIST);
  const load = await box(page, ".load-run");
  expect(row.top - load.bottom).toBeCloseTo(48, 1);

  for (const size of [JUST_NARROW, NARROW]) {
    await open(page, size);
    const where = `${size.width}`;
    const stacked = await box(page, ".landing__provenance");
    const stackedLicences = await box(page, ".landing__end-row details");
    expect(stackedLicences.top - stacked.bottom, where).toBeCloseTo(8, 1);
    expect(Math.abs(stackedLicences.left - stacked.left), where).toBeLessThan(1);
    const narrowRow = await box(page, ".landing__end-row");
    const narrowLoad = await box(page, ".load-run");
    expect(narrowRow.top - narrowLoad.bottom, where).toBeCloseTo(40, 1);
  }
  expect(foreign).toEqual([]);
});

test("12.32 the block gaps, the bottom space, the block heading sizes and the line under a block heading", async ({
  page,
}) => {
  const foreign = installOriginGuard(page, ORIGIN);

  for (const [size, gap, bottom, headingSize, lineSize, below] of [
    [WIDE, 96, 96, "44px", "18px", 28],
    [NARROW, 72, 56, "30px", "16px", 20],
  ] as const) {
    await open(page, size);
    const where = `${size.width}`;
    const blocks = [".witness", ".coverage", ".built", ".load-run"];
    for (let i = 1; i < blocks.length; i++) {
      const prev = await box(page, blocks[i - 1] as string);
      const next = await box(page, blocks[i] as string);
      expect(next.top - prev.bottom, `${where} ${blocks[i]}`).toBeCloseTo(gap, 1);
    }
    const replay = await box(page, ".replay");
    expect((await box(page, ".witness")).top - replay.bottom, where).toBeCloseTo(gap, 1);

    const main = await box(page, ".page__main");
    const row = await box(page, ".landing__end-row");
    expect(main.bottom - row.bottom, where).toBeCloseTo(bottom, 1);

    for (const heading of [".witness__title", ".coverage__heading", ".built__title"]) {
      expect(await css(page, heading, "font-size"), `${where} ${heading}`).toBe(headingSize);
      expect(await css(page, heading, "font-family"), where).toContain("IM Fell");
      expect(await css(page, heading, "font-weight"), where).toBe("400");
      expect(await css(page, heading, "color"), where).toBe(BONE);
      expect(px(await css(page, heading, "line-height")), where).toBeCloseTo(
        px(headingSize) * 1.08,
        1,
      );
    }
    for (const line of [".witness__opening", ".coverage__line", ".built__opening"]) {
      expect(await css(page, line, "font-size"), `${where} ${line}`).toBe(lineSize);
      expect(await css(page, line, "color"), where).toBe(BONE_DIM);
      expect(px(await css(page, line, "line-height")), where).toBeCloseTo(px(lineSize) * 1.5, 1);
    }
    const pairs: [string, string, string][] = [
      [".witness__title", ".witness__opening", ".witness__columns"],
      [".coverage__heading", ".coverage__line", ".coverage__panel"],
      [".built__title", ".built__opening", ".built__entries"],
    ];
    for (const [heading, line, content] of pairs) {
      const h = await box(page, heading);
      const l = await box(page, line);
      const c = await box(page, content);
      expect(l.top - h.bottom, `${where} ${heading}`).toBeCloseTo(10, 1);
      expect(c.top - l.bottom, `${where} ${content}`).toBeCloseTo(below, 1);
    }
  }

  await open(page, { width: 1024, height: 800 });
  const size = px(await css(page, ".witness__title", "font-size"));
  expect(size).toBeGreaterThanOrEqual(30);
  expect(size).toBeLessThanOrEqual(44);
  expect(size).toBeCloseTo((1024 * 3.4375) / 100, 1);
  expect(foreign).toEqual([]);
});

test("12.33 the full page height is at most 4000px at 1280x800 and at most 6800px at 375x812 on every Step", async ({
  page,
}) => {
  const foreign = installOriginGuard(page, ORIGIN);

  for (const [size, limit] of [
    [WIDE, 4000],
    [NARROW, 6800],
  ] as const) {
    await open(page, size);
    for (const label of ["1 · Broken", "2 · Unnoticed", "3 · Caught"]) {
      await page.getByRole("button", { name: label, exact: true }).click();
      await expect(
        page.getByRole("button", { name: label, exact: true }),
        `${size.width} ${label}`,
      ).toHaveAttribute("aria-pressed", "true");
      const height = (await box(page, ".page")).height;
      expect(height, `${size.width} ${label}`).toBeLessThanOrEqual(limit);
    }
  }
  expect(foreign).toEqual([]);
});
