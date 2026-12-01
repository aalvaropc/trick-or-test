import { expect, type Page, test } from "@playwright/test";
import { installOriginGuard } from "./helpers/origin-guard.js";

const ORIGIN = "http://127.0.0.1:4173";
const NARROW = { width: 375, height: 812 } as const;
const JUST_NARROW = { width: 767, height: 800 } as const;
const JUST_WIDE = { width: 768, height: 800 } as const;
const MIDDLE = { width: 900, height: 800 } as const;
const WIDE = { width: 1280, height: 800 } as const;
const BONE = "rgb(233, 226, 208)";
const BONE_DIM = "rgb(185, 179, 166)";
const MIST = "rgb(122, 134, 153)";
const RULE = "rgb(42, 47, 56)";
const PLATE = "rgb(16, 18, 24)";

async function open(page: Page, size: { width: number; height: number }): Promise<void> {
  await page.setViewportSize(size);
  await page.goto("/#/");
  await page.reload();
  await expect(page.locator("h1.page__title")).toBeVisible();
  await expect(page.locator(".coverage")).toBeVisible();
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

test("12.26 the Before and After rows show an 80px label column beside the groups, and the label above them narrow", async ({
  page,
}) => {
  const foreign = installOriginGuard(page, ORIGIN);

  await open(page, WIDE);
  expect(await page.locator(".coverage > .coverage__panel").count()).toBe(1);
  expect(
    await page
      .locator(".coverage__panel")
      .evaluate((el) => [...el.children].map((c) => c.className)),
  ).toEqual(["coverage__row", "coverage__row", "coverage__caption"]);
  expect(await css(page, ".coverage__panel", "padding")).toBe("20px 22px");
  expect(await css(page, ".coverage__panel", "background-color")).toBe(PLATE);
  expect(await css(page, ".coverage__panel", "border-top-width")).toBe("1px");
  expect(await css(page, ".coverage__panel", "border-top-color")).toBe(RULE);
  expect(await css(page, ".coverage__row-label", "color")).toBe(MIST);
  expect(await css(page, ".coverage__row-label", "font-size")).toBe("14px");
  expect(await css(page, ".coverage__row-label", "font-family")).toContain("JetBrains");
  const labels = await boxes(page, ".coverage__row-label");
  const groups = await boxes(page, ".coverage__groups");
  const rows = await boxes(page, ".coverage__row");
  expect(labels).toHaveLength(2);
  for (const [i, label] of labels.entries()) {
    const groupsBox = groups[i];
    const row = rows[i];
    if (groupsBox === undefined || row === undefined) throw new Error("missing row box");
    expect(label.width, `row ${i}`).toBeCloseTo(80, 0);
    expect(groupsBox.left - label.left, `row ${i}`).toBeCloseTo(80, 0);
    expect(label.right, `row ${i}`).toBeLessThanOrEqual(groupsBox.left + 0.5);
    expect(Math.abs(groupsBox.top - row.top), `row ${i}`).toBeLessThan(1);
  }

  for (const size of [NARROW, JUST_NARROW]) {
    await open(page, size);
    const where = `${size.width}`;
    expect(await css(page, ".coverage__panel", "padding"), where).toBe("20px 14px");
    const narrowLabels = await boxes(page, ".coverage__row-label");
    const narrowGroups = await boxes(page, ".coverage__groups");
    for (const [i, label] of narrowLabels.entries()) {
      const groupsBox = narrowGroups[i];
      if (groupsBox === undefined) throw new Error("missing groups box");
      expect(label.bottom, `${where} row ${i}`).toBeLessThanOrEqual(groupsBox.top + 0.5);
      expect(Math.abs(label.left - groupsBox.left), `${where} row ${i}`).toBeLessThan(1);
    }
  }
  expect(foreign).toEqual([]);
});

test("12.27 Seals are 20px with the stated gaps, all Seals of a row are on one line at 1280px, and no group splits", async ({
  page,
}) => {
  const foreign = installOriginGuard(page, ORIGIN);

  await open(page, WIDE);
  const seals = await boxes(page, ".coverage__seal svg");
  expect(seals.length).toBeGreaterThan(0);
  for (const seal of seals) {
    expect(seal.width).toBeCloseTo(20, 1);
    expect(seal.height).toBeCloseTo(20, 1);
  }

  const rowCount = await page.locator(".coverage__row").count();
  expect(rowCount).toBe(2);
  for (let r = 0; r < rowCount; r++) {
    const row = page.locator(".coverage__row").nth(r);
    const rowSeals = await row
      .locator(".coverage__seal")
      .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().top));
    expect(rowSeals.length, `row ${r}`).toBeGreaterThan(0);
    expect(new Set(rowSeals.map(Math.round)).size, `row ${r} is on one line`).toBe(1);
  }

  for (const group of await page.locator(".coverage__group").all()) {
    const list = await group.locator(".coverage__seal").evaluateAll((els) =>
      els.map((el) => {
        const r = el.getBoundingClientRect();
        return { left: r.left, right: r.right, width: r.width };
      }),
    );
    for (let i = 1; i < list.length; i++) {
      const prev = list[i - 1];
      const next = list[i];
      if (prev === undefined || next === undefined) throw new Error("missing seal");
      expect(next.left - prev.right).toBeCloseTo(3, 1);
      expect(next.width).toBeCloseTo(20, 1);
    }
  }
  for (const rowIndex of [0, 1]) {
    const row = page.locator(".coverage__row").nth(rowIndex);
    const groupBoxes = await row.locator(".coverage__group").evaluateAll((els) =>
      els.map((el) => {
        const r = el.getBoundingClientRect();
        return { left: r.left, right: r.right };
      }),
    );
    for (let i = 1; i < groupBoxes.length; i++) {
      const prev = groupBoxes[i - 1];
      const next = groupBoxes[i];
      if (prev === undefined || next === undefined) throw new Error("missing group");
      expect(next.left - prev.right, `row ${rowIndex} group ${i}`).toBeCloseTo(14, 1);
    }
  }

  expect(await css(page, ".coverage__group", "break-inside")).toBe("avoid");
  expect(await css(page, ".coverage__requirement", "color")).toBe(MIST);
  expect(await css(page, ".coverage__requirement", "font-size")).toBe("14px");
  expect(await css(page, ".coverage__requirement", "font-family")).toContain("JetBrains");
  const firstSeals = await box(page, ".coverage__group .coverage__seals");
  const firstRequirement = await box(page, ".coverage__group .coverage__requirement");
  expect(firstRequirement.top).toBeGreaterThanOrEqual(firstSeals.bottom - 0.5);

  const hidden = page.locator(".coverage__criterion").first();
  expect(await hidden.textContent()).toMatch(/\S/);
  const hiddenBox = await box(page, ".coverage__criterion");
  expect(hiddenBox.width).toBeLessThanOrEqual(1);
  expect(hiddenBox.height).toBeLessThanOrEqual(1);
  expect(await css(page, ".coverage__criterion", "position")).toBe("absolute");
  expect(await css(page, ".coverage__criterion", "clip-path")).not.toBe("none");
  expect(await hidden.evaluate((el) => el.getAttribute("aria-hidden"))).toBeNull();
  expect(await hidden.evaluate((el) => el.getAttribute("hidden"))).toBeNull();

  for (const size of [MIDDLE, NARROW]) {
    await open(page, size);
    const where = `${size.width}`;
    for (const group of await page.locator(".coverage__group").all()) {
      const tops = await group
        .locator(".coverage__seal")
        .evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().top)));
      expect(new Set(tops).size, `${where}: no group splits`).toBe(1);
    }
  }
  expect(foreign).toEqual([]);
});

test("12.28 the three facts are equal columns of 32px gap wide and stack narrower than 768px", async ({
  page,
}) => {
  const foreign = installOriginGuard(page, ORIGIN);

  for (const size of [WIDE, JUST_WIDE]) {
    await open(page, size);
    const where = `${size.width}`;
    const facts = await boxes(page, ".coverage__fact");
    expect(facts, where).toHaveLength(3);
    const [a, b, c] = facts as [Box, Box, Box];
    expect(Math.abs(a.top - b.top), where).toBeLessThan(1);
    expect(Math.abs(b.top - c.top), where).toBeLessThan(1);
    expect(b.left - a.right, where).toBeCloseTo(32, 1);
    expect(c.left - b.right, where).toBeCloseTo(32, 1);
    expect(Math.abs(a.width - b.width), where).toBeLessThan(1);
    expect(Math.abs(b.width - c.width), where).toBeLessThan(1);
  }

  await open(page, WIDE);
  expect(await css(page, ".coverage__fact", "border-top-width")).toBe("1px");
  expect(await css(page, ".coverage__fact", "border-top-color")).toBe(RULE);
  expect(await css(page, ".coverage__fact", "padding-top")).toBe("14px");
  expect(await css(page, ".coverage__fact", "padding-bottom")).toBe("14px");
  expect(await css(page, ".coverage__fact-heading", "font-family")).toContain("IM Fell");
  expect(await css(page, ".coverage__fact-heading", "font-size")).toBe("24px");
  expect(Number.parseFloat(await css(page, ".coverage__fact-heading", "line-height"))).toBeCloseTo(
    28.8,
    1,
  );
  expect(await css(page, ".coverage__fact-heading", "color")).toBe(BONE);
  expect(await css(page, ".coverage__fact-line", "color")).toBe(BONE_DIM);
  expect(await css(page, ".coverage__code", "font-size")).toBe("14px");
  expect(await css(page, ".coverage__code", "font-family")).toContain("JetBrains");

  for (const size of [JUST_NARROW, NARROW]) {
    await open(page, size);
    const where = `${size.width}`;
    const facts = await boxes(page, ".coverage__fact");
    expect(facts, where).toHaveLength(3);
    for (let i = 1; i < facts.length; i++) {
      const prev = facts[i - 1];
      const next = facts[i];
      if (prev === undefined || next === undefined) throw new Error("missing fact");
      expect(next.top, where).toBeGreaterThanOrEqual(prev.bottom - 0.5);
      expect(Math.abs(next.left - prev.left), where).toBeLessThan(1);
      expect(Math.abs(next.width - prev.width), where).toBeLessThan(1);
    }
  }
  expect(foreign).toEqual([]);
});
