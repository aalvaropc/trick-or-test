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
async function boxOf(page: Page, selector: string, index = 0): Promise<Box> {
  const found = await page.locator(selector).nth(index).boundingBox();
  if (found === null) throw new Error(`no box for ${selector} #${index}`);
  return {
    top: found.y,
    bottom: found.y + found.height,
    left: found.x,
    right: found.x + found.width,
    width: found.width,
    height: found.height,
  };
}
function css(page: Page, selector: string, property: string, index = 0): Promise<string> {
  return page
    .locator(selector)
    .nth(index)
    .evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), property);
}
test("12.38 a the three fact headings are level, the fact text starts at most 8px under its heading, the facts start 24 to 32px under the Seals panel, and the changed code has border 0, a transparent background, padding 0 and wraps", async ({
  page,
}) => {
  const foreign = installOriginGuard(page, ORIGIN);
  await open(page, WIDE);
  const count = await page.locator(".coverage__fact").count();
  expect(count).toBe(3);
  const tops: number[] = [];
  for (let i = 0; i < count; i++) {
    const heading = await boxOf(page, ".coverage__fact-heading", i);
    tops.push(heading.top);
    const line = await boxOf(page, ".coverage__fact-line", i);
    expect(line.top - heading.bottom, `fact ${i} text`).toBeLessThanOrEqual(8);
  }
  expect(Math.max(...tops) - Math.min(...tops), "heading tops").toBeLessThanOrEqual(1);

  const panel = await boxOf(page, ".coverage__panel");
  const facts = await boxOf(page, ".coverage__fact");
  expect(facts.top - panel.bottom).toBeGreaterThanOrEqual(24);
  expect(facts.top - panel.bottom).toBeLessThanOrEqual(32);

  const code = page.locator(".coverage__code");
  expect(await code.count()).toBeGreaterThan(0);
  for (const side of ["top", "right", "bottom", "left"]) {
    expect(await css(page, ".coverage__code", `border-${side}-width`), `border ${side}`).toBe(
      "0px",
    );
    expect(await css(page, ".coverage__code", `padding-${side}`), `padding ${side}`).toBe("0px");
  }
  expect(await css(page, ".coverage__code", "background-color")).toBe("rgba(0, 0, 0, 0)");
  expect(await css(page, ".coverage__code", "white-space")).toBe("pre-wrap");
  const fits = await code.first().evaluate((el) => {
    const column = el.closest(".coverage__fact");
    if (column === null) return false;
    return (
      el.scrollWidth <= el.clientWidth &&
      el.getBoundingClientRect().right <= column.getBoundingClientRect().right + 0.5
    );
  });
  expect(fits, "code wraps inside its column").toBe(true);
  expect(foreign).toEqual([]);
});

test("12.38 b the Field header is left-aligned over row labels with left padding 0, and at 375px no field name or header breaks inside a word or onto a second line and scrollWidth is at most 375", async ({
  page,
}) => {
  const foreign = installOriginGuard(page, ORIGIN);
  await open(page, WIDE);
  expect(["left", "start"]).toContain(
    await css(page, ".witness__table thead th:first-child", "text-align"),
  );
  const rows = await page.locator('.witness__table th[scope="row"]').count();
  expect(rows).toBeGreaterThan(0);
  for (let i = 0; i < rows; i++) {
    expect(await css(page, '.witness__table th[scope="row"]', "padding-left", i), `row ${i}`).toBe(
      "0px",
    );
  }
  await open(page, NARROW);
  const lines = await page.evaluate(() => {
    const out: { text: string; lines: number }[] = [];
    const cells = document.querySelectorAll(
      '.witness__table thead th:not(.witness__differs), .witness__table th[scope="row"]',
    );
    for (const cell of cells) {
      const range = document.createRange();
      range.selectNodeContents(cell);
      const tops = new Set(Array.from(range.getClientRects()).map((r) => Math.round(r.top)));
      out.push({ text: cell.textContent ?? "", lines: tops.size });
    }
    return out;
  });
  expect(lines.length).toBeGreaterThan(0);
  for (const entry of lines) expect(entry.lines, entry.text).toBe(1);
  const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(scrollWidth).toBeLessThanOrEqual(375);
  expect(foreign).toEqual([]);
});

test('12.38 c the labels "The promise" and "N tests" have tops within 2px side by side, and the promise has 10px above and below its code box', async ({
  page,
}) => {
  const foreign = installOriginGuard(page, ORIGIN);
  await open(page, WIDE);
  for (const step of STEPS) {
    await toStep(page, step.label);
    const promise = await boxOf(page, ".replay__promise-label");
    const marks = await boxOf(page, ".replay__tests-label");
    expect(Math.abs(marks.top - promise.top), `${step.name} labels`).toBeLessThanOrEqual(2);
    expect(await page.locator(".replay__promise .replay__story").count()).toBe(2);
    const plain = await boxOf(page, ".replay__promise .replay__story", 0);
    const codebox = await boxOf(page, ".replay__codebox");
    const removed = await boxOf(page, ".replay__promise .replay__story", 1);
    expect(codebox.top - plain.bottom, `${step.name} above`).toBeCloseTo(10, 0);
    expect(removed.top - codebox.bottom, `${step.name} below`).toBeCloseTo(10, 0);
  }
  expect(foreign).toEqual([]);
});

test("12.38 d the line under the Step heading starts 8px under the heading on each Step, and the heading zone keeps 96px", async ({
  page,
}) => {
  const foreign = installOriginGuard(page, ORIGIN);
  for (const size of [WIDE, NARROW]) {
    await open(page, size);
    for (const step of STEPS) {
      await toStep(page, step.label);
      const where = `${size.width} ${step.name}`;
      const heading = await boxOf(page, ".replay__heading");
      const line = await boxOf(page, ".replay__line");
      expect(line.top - heading.bottom, where).toBeCloseTo(8, 0);
      if (size.width === WIDE.width) {
        expect((await boxOf(page, ".replay__text")).height, where).toBeCloseTo(96, 0);
      }
    }
  }
  expect(foreign).toEqual([]);
});

test("12.38 e the caption under the plate has the computed colour of the bone token", async ({
  page,
}) => {
  const foreign = installOriginGuard(page, ORIGIN);
  for (const size of [WIDE, NARROW]) {
    await open(page, size);
    expect(await css(page, ".replay__plate-caption", "color"), `${size.width}`).toBe(BONE);
  }
  expect(foreign).toEqual([]);
});

test("12.38 f each footer link and the link Plain view are at least 44px high, and the two hunt links are 12px apart", async ({
  page,
}) => {
  const foreign = installOriginGuard(page, ORIGIN);
  for (const size of [WIDE, NARROW]) {
    await open(page, size);
    const where = `${size.width}`;
    const links = await page.locator(".replay__footer a").count();
    expect(links, where).toBeGreaterThanOrEqual(2);
    for (let i = 0; i < links; i++) {
      expect(
        (await boxOf(page, ".replay__footer a", i)).height,
        `${where} footer ${i}`,
      ).toBeGreaterThanOrEqual(44);
    }
    const plain = await page.getByRole("link", { name: "Plain view", exact: true }).boundingBox();
    if (plain === null) throw new Error("no Plain view link");
    expect(plain.height, `${where} Plain view`).toBeGreaterThanOrEqual(44);
    const before = await boxOf(page, '.replay__footer a[href="#/demo/before"]');
    const after = await boxOf(page, '.replay__footer a[href="#/demo/after"]');
    // At 375px the two links wrap onto separate rows, so the 12px gap is measured side by side.
    if (size.width === WIDE.width) {
      expect(after.left - before.right, `${where} hunt links`).toBeCloseTo(12, 0);
    }
  }
  expect(foreign).toEqual([]);
});

test("12.38 g the three links under Why nobody noticed are in text of 14px and share one row at 1280px, with the 20px gap of 12.25 unchanged", async ({
  page,
}) => {
  const foreign = installOriginGuard(page, ORIGIN);
  await open(page, WIDE);
  const count = await page.locator(".witness__links a").count();
  expect(count).toBe(3);
  const boxes: Box[] = [];
  for (let i = 0; i < count; i++) {
    expect(await css(page, ".witness__links a", "font-size", i), `link ${i}`).toBe("14px");
    boxes.push(await boxOf(page, ".witness__links a", i));
  }
  const widths = boxes.map((b) => Math.round(b.width * 10) / 10);
  for (const b of boxes) {
    expect(
      Math.abs(b.top - (boxes[0] as Box).top),
      `one row, widths ${widths.join(", ")}`,
    ).toBeLessThan(1);
  }
  for (let i = 1; i < count; i++) {
    expect((boxes[i] as Box).left - (boxes[i - 1] as Box).right, `gap ${i}`).toBeCloseTo(20, 0);
  }
  expect(await css(page, ".witness__links", "column-gap")).toBe("20px");
  expect(foreign).toEqual([]);
});

test("12.38 h the header starts at the top with padding-top and margin-top 0 at 375, 768 and 1280px, and at 1280x800 the plate frame bottom is at or above 776px", async ({
  page,
}) => {
  const foreign = installOriginGuard(page, ORIGIN);
  for (const width of [375, 768, 1280]) {
    await open(page, { width, height: 800 });
    for (const selector of [".page", ".page__header", ".page__mark"]) {
      expect(await css(page, selector, "padding-top"), `${width} ${selector} padding`).toBe("0px");
      expect(await css(page, selector, "margin-top"), `${width} ${selector} margin`).toBe("0px");
    }
    expect((await boxOf(page, ".page__header")).top, `${width} header top`).toBeLessThanOrEqual(1);
  }
  await open(page, WIDE);
  for (const step of STEPS) {
    await toStep(page, step.label);
    expect((await boxOf(page, ".replay__plate-inner")).bottom, step.name).toBeLessThanOrEqual(776);
  }
  expect(foreign).toEqual([]);
});

test("12.38 i under 768px the three toggles have the same height, each at least 44px", async ({
  page,
}) => {
  const foreign = installOriginGuard(page, ORIGIN);
  for (const width of [375, 767]) {
    await open(page, { width, height: 812 });
    const heights: number[] = [];
    for (let i = 0; i < 3; i++) heights.push((await boxOf(page, ".replay__toggle", i)).height);
    for (const h of heights) expect(h, `${width} ${heights.join(", ")}`).toBeGreaterThanOrEqual(44);
    expect(
      Math.max(...heights) - Math.min(...heights),
      `${width} ${heights.join(", ")}`,
    ).toBeLessThan(0.5);
  }
  expect(foreign).toEqual([]);
});
