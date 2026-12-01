import { expect, type Page, test } from "@playwright/test";
import { installOriginGuard } from "./helpers/origin-guard.js";

const ORIGIN = "http://127.0.0.1:4173";
const NARROW = { width: 375, height: 812 } as const;
const WIDE = { width: 1280, height: 800 } as const;
const STEPS = [
  { name: "Broken", label: "1 · Broken" },
  { name: "Unnoticed", label: "2 · Unnoticed" },
  { name: "Caught", label: "3 · Caught" },
] as const;
const BONE = "rgb(233, 226, 208)";
const BONE_DIM = "rgb(185, 179, 166)";
const MIST = "rgb(122, 134, 153)";
const RULE = "rgb(42, 47, 56)";
const INK = "rgb(12, 14, 18)";
const EMBER = "rgb(229, 72, 77)";
const VERDIGRIS = "rgb(76, 195, 138)";

interface Box {
  readonly top: number;
  readonly bottom: number;
  readonly left: number;
  readonly right: number;
  readonly width: number;
  readonly height: number;
}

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
async function box(page: Page, selector: string): Promise<Box> {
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
function css(page: Page, selector: string, property: string): Promise<string> {
  return page
    .locator(selector)
    .first()
    .evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), property);
}
const px = (value: string): number => Number.parseFloat(value);

test("12.8 the promise and the marks panel are side by side at 1265px (721px available) and at 1280px (736px available), with a 28px gap, and stacked with a 24px gap, measured from the bottom of the promise to the top of the marks panel, below the width where the 708px row no longer fits", async ({
  page,
}) => {
  const foreign = installOriginGuard(page, ORIGIN);
  for (const width of [1265, 1280]) {
    await open(page, { width, height: 800 });
    for (const step of STEPS) {
      await toStep(page, step.label);
      const where = `${width} ${step.name}`;
      const promise = await box(page, ".replay__promise");
      const marks = await box(page, ".replay__marks-panel");
      expect(marks.left - promise.right, where).toBeCloseTo(28, 0);
      expect(Math.abs(marks.top - promise.top), where).toBeLessThan(1);
      expect(promise.width, where).toBeGreaterThanOrEqual(400);
      expect(marks.width, where).toBeGreaterThanOrEqual(280);
    }
  }
  for (const width of [375, 768, 1100, 1200]) {
    await open(page, { width, height: 800 });
    for (const step of STEPS) {
      await toStep(page, step.label);
      const where = `${width} ${step.name}`;
      const promise = await box(page, ".replay__promise");
      const marks = await box(page, ".replay__marks-panel");
      expect(marks.top - promise.bottom, where).toBeCloseTo(24, 0);
    }
  }
  expect(foreign).toEqual([]);
});

test("12.15 the heading colours Nobody noticed. only, and the Caught line is one verdigris bold text under data-step caught", async ({
  page,
}) => {
  const foreign = installOriginGuard(page, ORIGIN);
  for (const [size, headingSize] of [
    [WIDE, "28px"],
    [NARROW, "24px"],
  ] as const) {
    await open(page, size);
    for (const step of STEPS) {
      await toStep(page, step.label);
      const where = `${size.width} ${step.name}`;
      await expect(page.locator(".replay"), where).toHaveAttribute(
        "data-step",
        step.name.toLowerCase(),
      );
      expect(await css(page, ".replay__heading", "font-size"), where).toBe(headingSize);
      expect(px(await css(page, ".replay__heading", "line-height")), where).toBeCloseTo(
        px(headingSize) * 1.15,
        1,
      );
      expect(await css(page, ".replay__heading", "font-family"), where).toContain("IM Fell");
      expect(await css(page, ".replay__heading", "color"), where).toBe(BONE);
      const emphasis = page.locator(".replay__heading-emphasis");
      if (step.name === "Unnoticed") {
        await expect(emphasis, where).toHaveCount(1);
        await expect(emphasis, where).toHaveText("Nobody noticed.");
        expect(await css(page, ".replay__heading-emphasis", "color"), where).toBe(EMBER);
      } else {
        await expect(emphasis, where).toHaveCount(0);
      }
      const line = page.locator(".replay__line");
      expect(await line.evaluate((el) => el.children.length), where).toBe(0);
      if (step.name === "Caught") {
        expect(await css(page, ".replay__line", "color"), where).toBe(VERDIGRIS);
        expect(
          Number(await css(page, ".replay__line", "font-weight")),
          where,
        ).toBeGreaterThanOrEqual(700);
      } else {
        expect(await css(page, ".replay__line", "color"), where).toBe(BONE_DIM);
        expect(Number(await css(page, ".replay__line", "font-weight")), where).toBeLessThan(700);
      }
    }
  }
  expect(foreign).toEqual([]);
});

test("12.16 the id is alone in its element, the Criterion_Text has the font, size and colour of its paragraph, the source box holds the label and the wrapping line, and Removed: is one text in one element", async ({
  page,
}) => {
  const foreign = installOriginGuard(page, ORIGIN);
  await open(page, WIDE);
  const id = page.locator(".replay__criterion-id");
  await expect(id).toHaveCount(1);
  expect(await id.evaluate((el) => el.children.length)).toBe(0);
  expect(await id.evaluate((el) => el.parentElement?.className)).toBe("replay__criterion-text");
  expect(await id.evaluate((el) => /^\d+\.\d+$/.test(el.textContent ?? ""))).toBe(true);
  expect(await css(page, ".replay__criterion-id", "font-family")).toContain("JetBrains Mono");
  expect(await css(page, ".replay__criterion-id", "font-size")).toBe("16px");
  expect(Number(await css(page, ".replay__criterion-id", "font-weight"))).toBeGreaterThanOrEqual(
    700,
  );
  const paragraph = {
    family: await css(page, ".replay__criterion-text", "font-family"),
    size: await css(page, ".replay__criterion-text", "font-size"),
    color: await css(page, ".replay__criterion-text", "color"),
    line: await css(page, ".replay__criterion-text", "line-height"),
  };
  expect(paragraph.family).toContain("IM Fell");
  expect(paragraph.size).toBe("22px");
  expect(px(paragraph.line)).toBeCloseTo(22 * 1.26, 1);
  const inner = await page.locator(".replay__criterion-text").evaluate((p) =>
    [
      ...p.querySelectorAll(
        ":scope > span:not(.replay__criterion-id), :scope > span:not(.replay__criterion-id) span",
      ),
    ]
      .filter((el) => el.tagName === "SPAN" && el.closest("code") === null)
      .map((el) => {
        const s = getComputedStyle(el);
        return { family: s.fontFamily, size: s.fontSize, color: s.color };
      }),
  );
  expect(inner.length).toBeGreaterThan(0);
  for (const part of inner) {
    expect(part.family).toBe(paragraph.family);
    expect(part.size).toBe(paragraph.size);
    expect(part.color).toBe(paragraph.color);
  }
  expect(await css(page, ".replay__promise-label", "color")).toBe(MIST);
  expect(await css(page, ".replay__promise-label", "font-size")).toBe("14px");
  expect(await css(page, ".replay__story", "color")).toBe(BONE_DIM);

  const codebox = ".replay__codebox";
  expect(await css(page, codebox, "background-color")).toBe(INK);
  expect(await css(page, codebox, "border-top-color")).toBe(RULE);
  expect(await css(page, codebox, "border-top-width")).toBe("1px");
  expect(await css(page, codebox, "border-top-left-radius")).toBe("4px");
  expect(await css(page, codebox, "padding-top")).toBe("10px");
  expect(await css(page, codebox, "padding-left")).toBe("12px");
  expect(await css(page, codebox, "padding-right")).toBe("12px");
  expect(await css(page, codebox, "padding-bottom")).toBe("12px");
  await expect(page.locator(`${codebox} > .replay__source`)).toHaveCount(1);
  await expect(page.locator(`${codebox} > pre.replay__code`)).toHaveCount(1);
  expect(await css(page, ".replay__source", "color")).toBe(MIST);
  expect(await css(page, ".replay__source", "font-size")).toBe("14px");
  expect(await css(page, ".replay__code", "font-size")).toBe("14px");
  expect(await css(page, ".replay__code", "font-family")).toContain("JetBrains Mono");
  expect(await css(page, ".replay__code", "white-space")).toBe("pre-wrap");
  expect(await css(page, ".replay__code", "overflow-wrap")).toBe("anywhere");

  const removed = page.locator(".replay__story", { hasText: /^Removed:/ });
  await expect(removed).toHaveCount(1);
  expect(await removed.evaluate((el) => el.children.length)).toBe(0);
  expect(await removed.evaluate((el) => getComputedStyle(el).fontSize)).toBe("14px");
  expect(await removed.evaluate((el) => getComputedStyle(el).color)).toBe(BONE_DIM);
  expect(foreign).toEqual([]);
});

test("12.17 marks are 12px in a 16px cell and groups flow with the stated gaps", async ({
  page,
}) => {
  const foreign = installOriginGuard(page, ORIGIN);
  await open(page, WIDE);
  await toStep(page, "3 · Caught");
  const mark = page.locator(".replay__mark").first();
  await expect(mark).toHaveAttribute("viewBox", "0 0 16 16");
  const cell = await box(page, ".replay__mark");
  expect(cell.width).toBe(16);
  expect(cell.height).toBe(16);
  const shapes = await page.locator(".replay__shape").evaluateAll((els) =>
    els.map((el) => {
      const b = (el as SVGGraphicsElement).getBBox();
      return [b.width, b.height];
    }),
  );
  expect(shapes.length).toBeGreaterThan(0);
  for (const [w, h] of shapes) {
    expect(w).toBe(12);
    expect(h).toBe(12);
  }
  expect(await css(page, ".replay__marks-panel", "row-gap")).toBe("10px");
  expect(await css(page, ".replay__marks-panel", "column-gap")).toBe("20px");
  expect(await css(page, ".replay__marks-panel", "flex-wrap")).toBe("wrap");
  expect(await css(page, ".replay__group-label", "font-family")).toContain("JetBrains Mono");
  expect(await css(page, ".replay__group-label", "font-size")).toBe("14px");
  expect(await css(page, ".replay__group-label", "color")).toBe(MIST);
  const rows = await page
    .locator(".replay__marks")
    .evaluateAll((lists) =>
      lists.map((ul) => new Set([...ul.children].map((li) => li.getBoundingClientRect().top)).size),
    );
  for (const lines of rows) expect(lines).toBe(1);
  expect(foreign).toEqual([]);
});

test("12.18 marks are coloured per Step and New tests per killingTests", async ({ page }) => {
  const foreign = installOriginGuard(page, ORIGIN);
  await open(page, WIDE);
  const fillOf = (sel: string) =>
    page
      .locator(sel)
      .first()
      .evaluate((el) => {
        const s = getComputedStyle(el);
        return { fill: s.fill, stroke: s.stroke };
      });
  await toStep(page, "1 · Broken");
  const broken = await fillOf(".replay__shape");
  expect(broken.fill).toBe("none");
  expect(broken.stroke).toBe(MIST);
  await toStep(page, "2 · Unnoticed");
  expect((await fillOf(".replay__shape")).fill).toBe(VERDIGRIS);
  expect((await fillOf(".replay__ring")).stroke).toBe(BONE);
  await toStep(page, "3 · Caught");
  const filled = await page.locator(".replay__mark").evaluateAll((marks) =>
    marks.map((m) => ({
      crossed: m.getAttribute("data-crossed"),
      fill: getComputedStyle(m.querySelector(".replay__shape") as Element).fill,
      cross:
        m.querySelector(".replay__cross") === null
          ? null
          : getComputedStyle(m.querySelector(".replay__cross") as Element).stroke,
    })),
  );
  expect(filled.some((m) => m.crossed === "true")).toBe(true);
  for (const m of filled) {
    if (m.crossed === "true") {
      expect(m.fill).toBe(EMBER);
      expect(m.cross).toBe(INK);
    } else {
      expect(m.fill).toBe(VERDIGRIS);
      expect(m.cross).toBeNull();
    }
  }
  expect(foreign).toEqual([]);
});

test("12.19 a single New-test file shows the file name once, in one element, with no group label", async ({
  page,
}) => {
  const foreign = installOriginGuard(page, ORIGIN);
  for (const size of [WIDE, NARROW]) {
    await open(page, size);
    await toStep(page, "3 · Caught");
    const label = page.locator(".replay__new-label");
    await expect(label).toHaveCount(1);
    const text = (await label.textContent()) ?? "";
    const match = /^(.+\.test\.ts) · \d+ new tests?$/.exec(text);
    expect(match, text).not.toBeNull();
    const name = match?.[1] ?? "";
    const panel = (await page.locator(".replay__marks-panel").textContent()) ?? "";
    expect(panel.split(name).length - 1, "the file name appears once").toBe(1);
    await expect(page.locator(".replay__new-label ~ .replay__group")).toHaveCount(1);
    await expect(
      page.locator(".replay__new-label ~ .replay__group .replay__group-label"),
    ).toHaveCount(0);
    await expect(
      page
        .locator(".replay__group:not(.replay__new-label ~ .replay__group) .replay__group-label")
        .first(),
    ).toBeVisible();
  }
  expect(foreign).toEqual([]);
});

test("12.20 the new-tests label and the legend are one 14px text each with no child element, and the caption zone reserves the tallest Step's height", async ({
  page,
}) => {
  const foreign = installOriginGuard(page, ORIGIN);
  for (const size of [WIDE, NARROW]) {
    await open(page, size);
    const legendTops: number[] = [];
    for (const step of STEPS) {
      await toStep(page, step.label);
      const where = `${size.width} ${step.name}`;
      for (const sel of step.name === "Caught"
        ? [".replay__new-label", ".replay__legend"]
        : [".replay__legend"]) {
        expect(await css(page, sel, "font-size"), `${where} ${sel}`).toBe("14px");
        expect(
          await page.locator(sel).evaluate((el) => el.children.length),
          `${where} ${sel}`,
        ).toBe(0);
      }
      if (step.name === "Caught") {
        await expect(page.locator(".replay__caption"), where).toHaveCount(0);
      } else {
        const caption = await box(page, ".replay__caption");
        expect(caption.height, where).toBeGreaterThanOrEqual(46);
        const panelTop = (await box(page, ".replay__marks-panel")).top;
        legendTops.push((await box(page, ".replay__legend")).top - panelTop);
      }
    }
    expect(legendTops[0], `${size.width} legend does not move`).toBeCloseTo(legendTops[1] ?? 0, 0);
  }
  expect(foreign).toEqual([]);
});
