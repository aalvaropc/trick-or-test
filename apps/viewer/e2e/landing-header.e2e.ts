import { expect, test } from "@playwright/test";
import { installOriginGuard } from "./helpers/origin-guard.js";

const ORIGIN = "http://127.0.0.1:4173";

const NARROW = { width: 375, height: 812 } as const;
const MID = { width: 768, height: 812 } as const;
const WIDE = { width: 1280, height: 800 } as const;

const BONE = "rgb(233, 226, 208)";
const BONE_DIM = "rgb(185, 179, 166)";
const MIST = "rgb(122, 134, 153)";
const RULE = "rgb(42, 47, 56)";

const HEADER = ".page[data-screen='landing'] .page__header";

interface Box {
  readonly top: number;
  readonly bottom: number;
  readonly left: number;
  readonly right: number;
}

async function open(
  page: import("@playwright/test").Page,
  size: { width: number; height: number },
): Promise<void> {
  await page.setViewportSize(size);
  await page.goto("/#/");
  await page.reload();
  await expect(page.locator("h1.page__title")).toBeVisible();
  await page.waitForLoadState("networkidle");
}

async function box(page: import("@playwright/test").Page, selector: string): Promise<Box> {
  const found = await page.locator(selector).first().boundingBox();
  if (found === null) throw new Error(`no box for ${selector}`);
  return {
    top: found.y,
    bottom: found.y + found.height,
    left: found.x,
    right: found.x + found.width,
  };
}

function css(page: import("@playwright/test").Page, selector: string, property: string) {
  return page
    .locator(selector)
    .first()
    .evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), property);
}

async function rowHeight(page: import("@playwright/test").Page): Promise<number> {
  const rows = await css(page, HEADER, "grid-template-rows");
  return Number.parseFloat(rows.split(" ")[0] ?? "");
}

test("12.1 the header row shows the mark and the nav on one row at the stated heights", async ({
  page,
}) => {
  const foreign = installOriginGuard(page, ORIGIN);

  for (const [size, minRow, markSize] of [
    [WIDE, 64, "24px"],
    [MID, 64, "24px"],
    [NARROW, 56, "24px"],
  ] as const) {
    await open(page, size);
    const label = `${size.width}`;

    const children = await page
      .locator(HEADER)
      .evaluate((el) => Array.from(el.children).map((c) => c.className));
    expect(children, label).toEqual([
      "page__mark",
      "landing__eyebrow",
      "page__title",
      "page__nav",
      "landing__intro",
    ]);

    const mark = await box(page, `${HEADER} .page__mark`);
    const nav = await box(page, `${HEADER} .page__nav`);
    expect(mark.right, label).toBeLessThanOrEqual(nav.left);
    expect(Math.abs((mark.top + mark.bottom) / 2 - (nav.top + nav.bottom) / 2), label).toBeLessThan(
      2,
    );
    expect(await rowHeight(page), label).toBeGreaterThanOrEqual(minRow);

    expect(await css(page, `${HEADER} .page__mark`, "font-size"), label).toBe(markSize);
    expect(await css(page, `${HEADER} .page__mark`, "text-transform"), label).toBe("none");
    expect(await css(page, `${HEADER} .page__mark`, "font-family"), label).toContain(
      "IM Fell English",
    );
    expect(await css(page, `${HEADER} .page__mark`, "color"), label).toBe(BONE);

    // One rule under the row, and only one.
    expect(await css(page, HEADER, "border-bottom-width"), label).toBe("0px");
    const rule = await page
      .locator(HEADER)
      .evaluate((el) => getComputedStyle(el, "::before").getPropertyValue("border-top-width"));
    expect(rule, label).toBe("1px");
    const ruleColor = await page
      .locator(HEADER)
      .evaluate((el) => getComputedStyle(el, "::before").getPropertyValue("border-top-color"));
    expect(ruleColor, label).toBe(RULE);
  }

  expect(foreign).toEqual([]);
});

test("12.2 the eyebrow, h1 and lede stack under the header row in order with the stated gaps", async ({
  page,
}) => {
  const foreign = installOriginGuard(page, ORIGIN);

  for (const [size, above, gap, h1Size, ledeSize] of [
    [WIDE, 28, 12, "60px", "18px"],
    [MID, 28, 12, "40px", "18px"],
    [NARROW, 16, 8, "40px", "16px"],
  ] as const) {
    await open(page, size);
    const label = `${size.width}`;

    const header = await box(page, HEADER);
    const eyebrow = await box(page, `${HEADER} .landing__eyebrow`);
    const title = await box(page, `${HEADER} .page__title`);
    const lede = await box(page, `${HEADER} .landing__intro`);
    const row = await rowHeight(page);

    // The rule is one pixel high, directly under the row.
    expect(eyebrow.top - (header.top + row + 1), label).toBeCloseTo(above, 0);
    expect(title.top - eyebrow.bottom, label).toBeCloseTo(gap, 0);
    expect(lede.top - title.bottom, label).toBeCloseTo(gap, 0);

    // One column: same left edge, in order, lede at the full column width.
    expect(title.left, label).toBeCloseTo(eyebrow.left, 0);
    expect(lede.left, label).toBeCloseTo(eyebrow.left, 0);
    expect(lede.right, label).toBeCloseTo(header.right, 0);

    expect(await css(page, `${HEADER} .landing__eyebrow`, "text-transform"), label).toBe(
      "uppercase",
    );
    expect(await css(page, `${HEADER} .landing__eyebrow`, "letter-spacing"), label).toBe("1.12px");
    expect(await css(page, `${HEADER} .landing__eyebrow`, "font-size"), label).toBe("14px");
    expect(await css(page, `${HEADER} .landing__eyebrow`, "color"), label).toBe(MIST);

    const h1 = `${HEADER} .page__title`;
    expect(await css(page, h1, "font-size"), label).toBe(h1Size);
    expect(await css(page, h1, "font-weight"), label).toBe("400");
    expect(Number.parseFloat(await css(page, h1, "line-height")), label).toBeCloseTo(
      Number.parseFloat(h1Size) * 1.04,
      2,
    );
    expect(await css(page, h1, "font-family"), label).toContain("IM Fell English");
    expect(await css(page, h1, "color"), label).toBe(BONE);

    const intro = `${HEADER} .landing__intro`;
    expect(await css(page, intro, "font-size"), label).toBe(ledeSize);
    expect(Number.parseFloat(await css(page, intro, "line-height")), label).toBeCloseTo(
      Number.parseFloat(ledeSize) * 1.5,
      2,
    );
    expect(await css(page, intro, "color"), label).toBe(BONE_DIM);
  }

  expect(foreign).toEqual([]);
});

test("12.32 side padding and content width: 48px wide, 16px narrow, content at most 1280px", async ({
  page,
}) => {
  const foreign = installOriginGuard(page, ORIGIN);

  for (const [size, pad] of [
    [WIDE, 48],
    [MID, 48],
    [NARROW, 16],
  ] as const) {
    await open(page, size);
    const label = `${size.width}`;
    const sel = ".page[data-screen='landing']";

    expect(await css(page, sel, "padding-left"), label).toBe(`${pad}px`);
    expect(await css(page, sel, "padding-right"), label).toBe(`${pad}px`);

    const page_ = await box(page, sel);
    const content = page_.right - page_.left - pad * 2;
    expect(content, label).toBeLessThanOrEqual(1280);
    expect(page_.right, label).toBeLessThanOrEqual(size.width);
  }

  expect(foreign).toEqual([]);
});
