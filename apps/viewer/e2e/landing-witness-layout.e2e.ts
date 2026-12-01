import { expect, type Page, test } from "@playwright/test";
import { installOriginGuard } from "./helpers/origin-guard.js";

const ORIGIN = "http://127.0.0.1:4173";
const NARROW = { width: 375, height: 812 } as const;
const MIDDLE = { width: 900, height: 800 } as const;
const WIDE = { width: 1280, height: 800 } as const;
const BONE = "rgb(233, 226, 208)";
const BONE_DIM = "rgb(185, 179, 166)";
const MIST = "rgb(122, 134, 153)";
const RULE = "rgb(42, 47, 56)";
const INK = "rgb(12, 14, 18)";
const PLATE = "rgb(16, 18, 24)";
const EMBER = "rgb(229, 72, 77)";

async function open(page: Page, size: { width: number; height: number }): Promise<void> {
  await page.setViewportSize(size);
  await page.goto("/#/");
  await page.reload();
  await expect(page.locator("h1.page__title")).toBeVisible();
  await expect(page.locator(".witness")).toBeVisible();
  await page.waitForLoadState("networkidle");
}
function css(page: Page, selector: string, property: string): Promise<string> {
  return page
    .locator(selector)
    .first()
    .evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), property);
}
async function box(page: Page, selector: string) {
  const found = await page.locator(selector).first().boundingBox();
  if (found === null) throw new Error(`no box for ${selector}`);
  return {
    top: found.y,
    bottom: found.y + found.height,
    left: found.x,
    right: found.x + found.width,
    width: found.width,
    height: found.height,
  };
}
const px = (value: string): number => Number.parseFloat(value);

test("12.22 One input two answers starts with its heading then two columns wide, stacks narrower", async ({
  page,
}) => {
  const foreign = installOriginGuard(page, ORIGIN);
  for (const [size, headingSize] of [
    [WIDE, "44px"],
    [NARROW, "30px"],
  ] as const) {
    await open(page, size);
    const where = `${size.width}`;
    const kids = await page
      .locator(".witness")
      .evaluate((el) => [...el.children].map((c) => `${c.tagName.toLowerCase()}.${c.className}`));
    expect(kids, where).toEqual([
      "h2.witness__title",
      "p.witness__opening",
      "div.witness__columns",
    ]);
    expect(await css(page, ".witness__title", "font-size"), where).toBe(headingSize);
    expect(await css(page, ".witness__title", "font-weight"), where).toBe("400");
    expect(await css(page, ".witness__title", "font-family"), where).toContain("IM Fell");
    expect(await css(page, ".witness__title", "color"), where).toBe(BONE);
    expect(px(await css(page, ".witness__title", "line-height")), where).toBeCloseTo(
      px(headingSize) * 1.08,
      1,
    );
    const order = await page
      .locator(".witness__columns")
      .evaluate((el) => [...el.children].map((c) => c.className));
    expect(order, where).toEqual(["witness__input", "witness__right"]);
  }

  await open(page, WIDE);
  const input = await box(page, ".witness__input");
  const right = await box(page, ".witness__right");
  expect(input.width).toBeCloseTo(380, 0);
  expect(right.left - input.right).toBeCloseTo(24, 0);
  expect(Math.abs(right.top - input.top)).toBeLessThan(1);
  expect(await css(page, ".witness__input", "background-color")).toBe(INK);
  expect(await css(page, ".witness__input", "border-top-width")).toBe("1px");
  expect(await css(page, ".witness__input", "border-top-color")).toBe(RULE);
  expect(await css(page, ".witness__input", "border-top-left-radius")).toBe("4px");
  expect(await css(page, ".witness__input", "padding")).toBe("20px 22px");
  expect(await css(page, ".witness__input .witness__label", "color")).toBe(MIST);
  expect(await css(page, ".witness__input .witness__label", "font-size")).toBe("14px");
  expect(await css(page, ".witness__input .witness__code", "font-size")).toBe("14px");
  expect(await css(page, ".witness__input .witness__code", "font-family")).toContain("JetBrains");
  expect(await css(page, ".witness__panel", "background-color")).toBe(PLATE);
  expect(await css(page, ".witness__panel", "border-top-width")).toBe("1px");
  expect(await css(page, ".witness__panel", "padding")).toBe("20px 22px");
  expect(
    await page.locator(".witness__panel .witness__note").count(),
    "the confirmation line is inside the Panel",
  ).toBe(1);
  const panel = await box(page, ".witness__panel");
  const why = await box(page, ".witness__why");
  expect(why.top - panel.bottom).toBeCloseTo(24, 0);
  expect(Math.abs(why.left - panel.left)).toBeLessThan(1);

  for (const size of [MIDDLE, NARROW]) {
    await open(page, size);
    const where = `${size.width}`;
    expect(await css(page, ".witness__columns", "flex-direction"), where).toBe("column");
    const a = await box(page, ".witness__input");
    const b = await box(page, ".witness__right");
    expect(a.bottom, where).toBeLessThanOrEqual(b.top);
    expect(Math.abs(a.left - b.left), where).toBeLessThan(1);
    expect(Math.abs(a.width - b.width), where).toBeLessThan(1);
  }
  expect(foreign).toEqual([]);
});

test("12.23 the table right-aligns values and the fourth column is as narrow as its content", async ({
  page,
}) => {
  const foreign = installOriginGuard(page, ORIGIN);
  await open(page, WIDE);
  await expect(page.locator(".witness__table")).toHaveCount(1);
  expect(await css(page, ".witness__table", "font-family")).toContain("JetBrains");
  expect(await css(page, ".witness__table", "font-size")).toBe("14px");
  expect(await css(page, ".witness__table", "font-variant-numeric")).toContain("tabular-nums");
  const rows = page.locator(".witness__table tbody tr");
  const count = await rows.count();
  expect(count).toBeGreaterThan(0);
  let differing = 0;
  for (let i = 0; i < count; i++) {
    const row = rows.nth(i);
    const where = `row ${i}`;
    const style = (cell: number, property: string) =>
      row
        .locator("th, td")
        .nth(cell)
        .evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), property);
    expect(await style(0, "text-align"), where).toBe("left");
    expect(await style(1, "text-align"), where).toBe("right");
    expect(await style(2, "text-align"), where).toBe("right");
    expect(await style(1, "border-bottom-width"), where).toBe("1px");
    expect(await style(1, "border-bottom-color"), where).toBe(RULE);
    const differs = (await row.locator("td").nth(1).getAttribute("data-differs")) === "true";
    const mark = (await row.locator("td").nth(2).textContent()) === "≠";
    expect(mark, where).toBe(differs);
    if (differs) {
      differing += 1;
      expect(await style(2, "color"), where).toBe(EMBER);
      expect(Number(await style(2, "font-weight")), where).toBeGreaterThanOrEqual(700);
      expect(await style(3, "color"), where).toBe(EMBER);
      expect(Number(await style(3, "font-weight")), where).toBeGreaterThanOrEqual(700);
      const bug = await row.locator("td").nth(1).boundingBox();
      const sign = await row.locator("td").nth(2).boundingBox();
      if (bug === null || sign === null) throw new Error("no cell box");
      expect(Math.abs(sign.x - (bug.x + bug.width)), where).toBeLessThan(1);
      expect(sign.width, where).toBeLessThan(40);
    } else {
      expect(await style(1, "color"), where).toBe(BONE);
      expect(await style(2, "color"), where).toBe(BONE);
    }
  }
  expect(differing).toBeGreaterThan(0);
  expect(await css(page, ".witness__differs", "width")).not.toBe("32px");
  expect(foreign).toEqual([]);
});

test("12.24 the opening line is one text in one element at the stated size, and its numbers have no element, font or colour of their own", async ({
  page,
}) => {
  const foreign = installOriginGuard(page, ORIGIN);
  for (const [size, fontSize] of [
    [WIDE, "18px"],
    [NARROW, "16px"],
  ] as const) {
    await open(page, size);
    const where = `${size.width}`;
    const opening = page.locator(".witness > .witness__opening");
    await expect(opening, where).toHaveCount(1);
    expect(await opening.evaluate((el) => el.tagName), where).toBe("P");
    expect(await opening.evaluate((el) => el.children.length), where).toBe(0);
    expect(await css(page, ".witness__opening", "font-size"), where).toBe(fontSize);
    expect(px(await css(page, ".witness__opening", "line-height")), where).toBeCloseTo(
      px(fontSize) * 1.5,
      1,
    );
    expect(await css(page, ".witness__opening", "color"), where).toBe(BONE_DIM);
    expect(await css(page, ".witness__opening", "font-weight"), where).toBe("400");
  }
  expect(await page.locator(".witness__number").count()).toBe(0);
  expect(foreign).toEqual([]);
});

test("12.25 Why nobody noticed sizes, the quoted-line box, and two paragraphs of one text each", async ({
  page,
}) => {
  const foreign = installOriginGuard(page, ORIGIN);
  for (const [size, claimSize] of [
    [WIDE, "24px"],
    [NARROW, "22px"],
  ] as const) {
    await open(page, size);
    const where = `${size.width}`;
    expect(await css(page, ".witness__subtitle", "font-family"), where).toContain("JetBrains");
    expect(await css(page, ".witness__subtitle", "font-size"), where).toBe("14px");
    expect(await css(page, ".witness__subtitle", "color"), where).toBe(MIST);
    const claim = page.locator(".witness__why .witness__claim");
    await expect(claim, where).toHaveCount(1);
    expect(await claim.evaluate((el) => el.children.length), where).toBe(0);
    expect(await css(page, ".witness__claim", "font-family"), where).toContain("IM Fell");
    expect(await css(page, ".witness__claim", "font-size"), where).toBe(claimSize);
    expect(px(await css(page, ".witness__claim", "line-height")), where).toBeCloseTo(
      px(claimSize) * 1.25,
      1,
    );
    expect(await css(page, ".witness__claim", "color"), where).toBe(BONE);
  }

  await open(page, WIDE);
  const quoted = ".witness__why .witness__code";
  expect(await css(page, quoted, "background-color")).toBe(INK);
  expect(await css(page, quoted, "border-top-width")).toBe("1px");
  expect(await css(page, quoted, "border-top-color")).toBe(RULE);
  expect(await css(page, quoted, "border-top-left-radius")).toBe("4px");
  expect(await css(page, quoted, "padding")).toBe("10px 14px");
  expect(await css(page, quoted, "font-size")).toBe("14px");
  expect(await css(page, quoted, "font-family")).toContain("JetBrains");

  const paragraphs = page.locator(".witness__why .witness__why-paragraph");
  await expect(paragraphs).toHaveCount(2);
  for (let i = 0; i < 2; i++) {
    expect(await paragraphs.nth(i).evaluate((el) => el.tagName)).toBe("P");
    expect(await paragraphs.nth(i).evaluate((el) => el.children.length)).toBe(0);
  }
  expect(await paragraphs.nth(1).textContent()).toContain("-100");

  const links = page.locator(".witness__links a");
  await expect(links).toHaveCount(3);
  const boxes = [];
  for (let i = 0; i < 3; i++) {
    const found = await links.nth(i).boundingBox();
    if (found === null) throw new Error("no link box");
    expect(found.height).toBeGreaterThanOrEqual(44);
    boxes.push(found);
  }
  for (let i = 1; i < 3; i++) {
    const [a, b] = [boxes[i - 1], boxes[i]];
    if (a === undefined || b === undefined) throw new Error("no link box");
    if (Math.abs(a.y - b.y) < 1) expect(b.x - (a.x + a.width)).toBeCloseTo(20, 0);
  }
  expect(foreign).toEqual([]);
});
