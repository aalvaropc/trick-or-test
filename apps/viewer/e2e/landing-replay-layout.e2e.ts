import { readFileSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import { installOriginGuard } from "./helpers/origin-guard.js";
import { buildRouteList, SELF_LOADING_ROUTES } from "./helpers/routes.js";

const ORIGIN = "http://127.0.0.1:4173";

const NARROW = { width: 375, height: 812 } as const;
const MID = { width: 768, height: 812 } as const;
const BELOW_DESKTOP = { width: 1023, height: 812 } as const;
const DESKTOP_MIN = { width: 1024, height: 812 } as const;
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
const TRANSPARENT = "rgba(0, 0, 0, 0)";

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

test("12.3 the Replay panel has three bands separated by rules", async ({ page }) => {
  const foreign = installOriginGuard(page, ORIGIN);

  for (const [size, gap] of [
    [WIDE, 24],
    [MID, 24],
    [NARROW, 16],
  ] as const) {
    await open(page, size);
    const label = `${size.width}`;

    expect(await css(page, ".replay", "border-top-width"), label).toBe("1px");
    expect(await css(page, ".replay", "border-top-color"), label).toBe(RULE);
    expect(await css(page, ".replay", "border-top-left-radius"), label).toBe("4px");

    // The three bands in order: controls, body, footer, each divided by a 1px rule.
    const children = await page
      .locator(".replay")
      .evaluate((el) => Array.from(el.children).map((c) => c.className));
    expect(
      children.filter((c) => /replay__(controls|stage|footer)/.test(c)),
      label,
    ).toEqual(["replay__controls", "replay__stage", "replay__footer"]);
    expect(await css(page, ".replay__controls", "border-bottom-width"), label).toBe("1px");
    expect(await css(page, ".replay__controls", "border-bottom-color"), label).toBe(RULE);
    expect(await css(page, ".replay__footer", "border-top-width"), label).toBe("1px");
    expect(await css(page, ".replay__footer", "border-top-color"), label).toBe(RULE);

    const controls = await box(page, ".replay__controls");
    const stage = await box(page, ".replay__stage");
    const footer = await box(page, ".replay__footer");
    expect(controls.bottom, label).toBeCloseTo(stage.top, 0);
    expect(stage.bottom, label).toBeCloseTo(footer.top, 0);

    // The Replay starts 24px (wide) or 16px (narrow) below the lede.
    const lede = await box(page, ".page[data-screen='landing'] .landing__intro");
    const replay = await box(page, ".replay");
    expect(replay.top - lede.bottom, label).toBeCloseTo(gap, 0);
  }

  expect(foreign).toEqual([]);
});

test("12.4 the controls band shows toggles left and the main button right from 768px", async ({
  page,
}) => {
  const foreign = installOriginGuard(page, ORIGIN);

  for (const size of [WIDE, MID]) {
    await open(page, size);
    const label = `${size.width}`;

    expect(await css(page, ".replay__controls", "padding-top"), label).toBe("14px");
    expect(await css(page, ".replay__controls", "padding-bottom"), label).toBe("14px");
    expect(await css(page, ".replay__controls", "padding-left"), label).toBe("24px");
    expect(await css(page, ".replay__controls", "padding-right"), label).toBe("24px");

    const toggles = await box(page, ".replay__toggles");
    const main = await box(page, ".replay__main");
    expect(toggles.right, label).toBeLessThanOrEqual(main.left);
    expect(
      Math.abs((toggles.top + toggles.bottom) / 2 - (main.top + main.bottom) / 2),
      label,
    ).toBeLessThan(2);
    const controls = await box(page, ".replay__controls");
    expect(toggles.left, label).toBeCloseTo(controls.left + 24, 0);
    expect(main.right, label).toBeCloseTo(controls.right - 24, 0);

    for (const step of STEPS) {
      await toStep(page, step.label);
      for (const other of STEPS) {
        const toggle = page.getByRole("button", { name: other.label, exact: true });
        const style = await toggle.evaluate((el) => {
          const s = getComputedStyle(el);
          return {
            bg: s.backgroundColor,
            color: s.color,
            weight: s.fontWeight,
            border: s.borderTopColor,
            borderWidth: s.borderTopWidth,
            size: s.fontSize,
            height: el.getBoundingClientRect().height,
          };
        });
        const where = `${label} ${step.name} toggle ${other.name}`;
        expect(style.size, where).toBe("14px");
        expect(style.height, where).toBeGreaterThanOrEqual(44);
        if (other.name === step.name) {
          expect(style.bg, where).toBe(BONE);
          expect(style.color, where).toBe(INK);
          expect(Number(style.weight), where).toBeGreaterThanOrEqual(700);
        } else {
          expect(style.bg, where).toBe(TRANSPARENT);
          expect(style.color, where).toBe(BONE_DIM);
          expect(style.border, where).toBe(RULE);
          expect(style.borderWidth, where).toBe("1px");
        }
      }
    }
  }

  expect(foreign).toEqual([]);
});

test("12.5 the main button look per Step and no ember control", async ({ page }) => {
  const foreign = installOriginGuard(page, ORIGIN);

  for (const size of [WIDE, NARROW]) {
    await open(page, size);
    for (const step of STEPS) {
      await toStep(page, step.label);
      const where = `${size.width} ${step.name}`;
      const main = page.locator(".replay__main");
      const main_box = await box(page, ".replay__main");
      expect(main_box.height, where).toBe(48);
      expect(main_box.width, where).toBeGreaterThanOrEqual(240);

      const bg = await css(page, ".replay__main", "background-color");
      const color = await css(page, ".replay__main", "color");
      if (step.name === "Caught") {
        expect(bg, where).toBe(TRANSPARENT);
        expect(await css(page, ".replay__main", "border-top-color"), where).toBe(MIST);
        expect(await css(page, ".replay__main", "border-top-width"), where).toBe("1px");
        expect(color, where).toBe(BONE);
        await expect(main, where).toHaveClass(/button--secondary/);
      } else {
        expect(bg, where).toBe(BONE);
        expect(color, where).toBe(INK);
        expect(await css(page, ".replay__main", "font-weight"), where).toBe("600");
        await expect(main, where).toHaveClass(/button--primary/);
      }

      // No control of the Replay uses the ember colour.
      const offenders = await page.evaluate((ember) => {
        const found: string[] = [];
        for (const el of document.querySelectorAll(".replay button, .replay a")) {
          const s = getComputedStyle(el);
          for (const value of [s.color, s.backgroundColor, s.borderTopColor, s.outlineColor]) {
            if (value === ember) found.push(`${el.className}: ${value}`);
          }
        }
        return found;
      }, EMBER);
      expect(offenders, where).toEqual([]);
    }
  }

  expect(foreign).toEqual([]);
});

test("12.6 narrow: toggles share one row, the main button is full width below them", async ({
  page,
}) => {
  const foreign = installOriginGuard(page, ORIGIN);

  await open(page, NARROW);
  expect(await css(page, ".replay__controls", "padding-left")).toBe("12px");
  expect(await css(page, ".replay__controls", "padding-right")).toBe("12px");

  const buttons = [];
  for (const step of STEPS) {
    buttons.push(await box(page, `.replay__toggle:has-text("${step.label}")`));
  }
  const [a, b, c] = buttons;
  if (a === undefined || b === undefined || c === undefined) throw new Error("no toggles");
  expect(Math.abs(a.top - b.top)).toBeLessThan(1);
  expect(Math.abs(b.top - c.top)).toBeLessThan(1);
  expect(a.width).toBeCloseTo(b.width, 0);
  expect(b.width).toBeCloseTo(c.width, 0);

  const controls = await box(page, ".replay__controls");
  const main = await box(page, ".replay__main");
  expect(main.top).toBeGreaterThanOrEqual(a.bottom);
  expect(main.width).toBeCloseTo(controls.width - 24, 0);
  expect(main.left).toBeCloseTo(controls.left + 12, 0);

  expect(foreign).toEqual([]);
});

test("12.7 wide: two columns, right column 400px with a left rule", async ({ page }) => {
  const foreign = installOriginGuard(page, ORIGIN);

  for (const size of [WIDE, DESKTOP_MIN]) {
    await open(page, size);
    const label = `${size.width}`;
    const right = await box(page, ".replay__creature");
    const left = await box(page, ".replay__left");
    expect(right.width, label).toBeCloseTo(400, 0);
    expect(left.right, label).toBeLessThanOrEqual(right.left + 0.5);
    expect(Math.abs(left.top - right.top), label).toBeLessThan(1);

    expect(await css(page, ".replay__creature", "border-left-width"), label).toBe("1px");
    expect(await css(page, ".replay__creature", "border-left-color"), label).toBe(RULE);
    expect(await css(page, ".replay__creature", "padding-top"), label).toBe("22px");
    expect(await css(page, ".replay__creature", "padding-left"), label).toBe("20px");
    expect(await css(page, ".replay__creature", "padding-right"), label).toBe("20px");
    expect(await css(page, ".replay__creature", "padding-bottom"), label).toBe("24px");
    expect(await css(page, ".replay__creature", "text-align"), label).toBe("center");

    expect(await css(page, ".replay__left", "padding-top"), label).toBe("22px");
    expect(await css(page, ".replay__left", "padding-left"), label).toBe("24px");
    expect(await css(page, ".replay__left", "padding-right"), label).toBe("24px");
    expect(await css(page, ".replay__left", "padding-bottom"), label).toBe("24px");
    expect(await css(page, ".replay__left", "row-gap"), label).toBe("20px");

    // The heading zone reserves 96px, and the promise and marks follow it.
    expect(px(await css(page, ".replay__text", "min-height")), label).toBe(96);
    const text = await box(page, ".replay__text");
    expect(text.top - left.top, label).toBeCloseTo(22, 0);
    expect(text.height, label).toBeGreaterThanOrEqual(96);
    const promise = await box(page, ".replay__promise");
    expect(promise.top - text.bottom, label).toBeCloseTo(20, 0);

    // The left column holds the three parts, in DOM order.
    const parts = await page
      .locator(".replay__left")
      .evaluate((el) => Array.from(el.children).map((c) => c.className));
    expect(parts, label).toEqual(["replay__text", "replay__promise", "replay__marks-panel"]);
  }

  expect(foreign).toEqual([]);
});

test("12.9 narrower than 1024px: one column in the 3.11 order", async ({ page }) => {
  const foreign = installOriginGuard(page, ORIGIN);

  for (const size of [BELOW_DESKTOP, MID, NARROW]) {
    await open(page, size);
    const label = `${size.width}`;

    const body = await page
      .locator(".replay__stage")
      .evaluate((el) => Array.from(el.children).map((c) => c.className));
    expect(body, label).toEqual(["replay__creature", "replay__left"]);

    const stage = await box(page, ".replay__stage");
    const creature = await box(page, ".replay__creature");
    const left = await box(page, ".replay__left");
    expect(creature.top, label).toBeLessThan(left.top);
    expect(creature.bottom, label).toBeLessThanOrEqual(left.top);
    expect(creature.left, label).toBeCloseTo(left.left, 0);
    expect(creature.width, label).toBeCloseTo(left.width, 0);

    expect(await css(page, ".replay__stage", "padding-top"), label).toBe("14px");
    expect(await css(page, ".replay__stage", "padding-left"), label).toBe("16px");
    expect(await css(page, ".replay__stage", "padding-right"), label).toBe("16px");
    expect(await css(page, ".replay__stage", "row-gap"), label).toBe("16px");
    expect(left.top - creature.bottom, label).toBeCloseTo(16, 0);
    expect(creature.top - stage.top, label).toBeCloseTo(14, 0);
    expect(creature.left - stage.left, label).toBeCloseTo(16, 0);

    // The parts of the left column are 16px apart.
    const text = await box(page, ".replay__text");
    const promise = await box(page, ".replay__promise");
    expect(promise.top - text.bottom, label).toBeCloseTo(16, 0);
  }

  expect(foreign).toEqual([]);
});

test("12.10 the plate is a double frame sized 320px wide and at most 200px narrow", async ({
  page,
}) => {
  const foreign = installOriginGuard(page, ORIGIN);

  for (const [size, drawing] of [
    [WIDE, 320],
    [NARROW, 200],
  ] as const) {
    await open(page, size);
    const label = `${size.width}`;
    const outer = ".replay__plate-inner";
    const inner = ".replay__plate-inner .creature";

    expect(await css(page, outer, "border-top-width"), label).toBe("1px");
    expect(await css(page, outer, "border-top-color"), label).toBe(RULE);
    expect(await css(page, outer, "padding-top"), label).toBe("4px");
    expect(await css(page, outer, "padding-left"), label).toBe("4px");
    expect(await css(page, outer, "background-color"), label).toBe(INK);

    expect(await css(page, inner, "border-top-width"), label).toBe("1px");
    expect(await css(page, inner, "border-top-color"), label).toBe(RULE);
    expect(await css(page, inner, "padding-top"), label).toBe("8px");
    expect(await css(page, inner, "padding-left"), label).toBe("8px");

    const svg = await box(page, `${inner} svg`);
    expect(svg.width, label).toBeCloseTo(drawing, 0);
    expect(svg.height, label).toBeCloseTo(drawing, 0);

    const frame = await box(page, outer);
    expect(frame.width, label).toBeCloseTo(drawing + 16 + 2 + 8 + 2, 0);

    // The caption sits under the frame, outside it, centred, in the data font at 14px.
    const caption = await box(page, ".replay__plate-caption");
    expect(caption.top, label).toBeGreaterThanOrEqual(frame.bottom);
    expect(await css(page, ".replay__plate-caption", "font-size"), label).toBe("14px");
    expect(await css(page, ".replay__plate-caption", "text-align"), label).toBe("center");
    expect(await css(page, ".replay__plate-caption", "font-family"), label).toContain(
      "JetBrains Mono",
    );
  }

  expect(foreign).toEqual([]);
});

test("12.11 the status row shows a 28px seal and two lines with a 48px reserved zone", async ({
  page,
}) => {
  const foreign = installOriginGuard(page, ORIGIN);

  for (const size of [WIDE, NARROW]) {
    await open(page, size);
    for (const step of STEPS) {
      await toStep(page, step.label);
      const where = `${size.width} ${step.name}`;

      const under = await box(page, ".replay__under");
      expect(under.height, where).toBe(48);

      const label = await box(page, ".replay__under-label");
      const sub = await box(page, ".replay__under-sub");
      expect(sub.top, where).toBeGreaterThanOrEqual(label.bottom - 0.5);
      expect(await css(page, ".replay__under-label", "font-weight"), where).toBe("700");
      expect(await css(page, ".replay__under-sub", "color"), where).toBe(BONE_DIM);
      expect(await css(page, ".replay__under-label", "color"), where).toBe(
        step.name === "Broken" ? BONE : step.name === "Unnoticed" ? EMBER : VERDIGRIS,
      );

      const seals = page.locator(".replay__under-seal");
      if (step.name === "Broken") {
        await expect(seals, where).toHaveCount(0);
        continue;
      }
      await expect(seals, where).toHaveCount(1);
      const seal = await box(page, ".replay__under-seal svg");
      expect(seal.width, where).toBe(28);
      expect(seal.height, where).toBe(28);
      // Seal, a 10px gap, then the two lines.
      expect(label.left - seal.right, where).toBeCloseTo(10, 0);
      expect(sub.left, where).toBeCloseTo(label.left, 0);
    }
  }

  expect(foreign).toEqual([]);
});

test("12.12 the plate frame has the same box on the three Steps", async ({ page }) => {
  const foreign = installOriginGuard(page, ORIGIN);

  for (const size of [WIDE, NARROW]) {
    await open(page, size);
    const boxes: Box[] = [];
    for (const step of STEPS) {
      await toStep(page, step.label);
      boxes.push(await box(page, ".replay__plate-inner"));
    }
    const [first, ...rest] = boxes;
    if (first === undefined) throw new Error("no plate");
    for (const other of rest) {
      expect(other.left, `${size.width} left`).toBeCloseTo(first.left, 1);
      expect(other.top, `${size.width} top`).toBeCloseTo(first.top, 1);
      expect(other.width, `${size.width} width`).toBeCloseTo(first.width, 1);
      expect(other.height, `${size.width} height`).toBeCloseTo(first.height, 1);
    }
  }

  expect(foreign).toEqual([]);
});

test("12.13 at 1280x800 and 375x812 the controls, heading and line, and plate are above the fold", async ({
  page,
}) => {
  const foreign = installOriginGuard(page, ORIGIN);

  for (const size of [WIDE, NARROW]) {
    await open(page, size);
    for (const step of STEPS) {
      await toStep(page, step.label);
      await page.evaluate(() => window.scrollTo(0, 0));
      const where = `${size.width} ${step.name}`;
      expect((await box(page, ".replay__controls")).bottom, `${where} controls`).toBeLessThan(
        size.height,
      );
      expect((await box(page, ".replay__plate-inner")).bottom, `${where} plate`).toBeLessThan(
        size.height,
      );
      if (size.width === WIDE.width) {
        expect((await box(page, ".replay__text")).bottom, `${where} heading`).toBeLessThan(
          size.height,
        );
      }
    }
  }

  expect(foreign).toEqual([]);
});

test("12.14 the Replay is at most 760px tall at 1280px on each Step", async ({ page }) => {
  const foreign = installOriginGuard(page, ORIGIN);

  await open(page, WIDE);
  for (const step of STEPS) {
    await toStep(page, step.label);
    expect((await box(page, ".replay")).height, step.name).toBeLessThanOrEqual(760);
  }

  expect(foreign).toEqual([]);
});

test("12.21 the footer band is one row from 768px and stacks narrower", async ({ page }) => {
  const foreign = installOriginGuard(page, ORIGIN);

  for (const size of [WIDE, MID]) {
    await open(page, size);
    const label = `${size.width}`;
    const footer = await box(page, ".replay__footer");
    const first = await box(page, ".replay__footer p:nth-child(1)");
    const second = await box(page, ".replay__footer p:nth-child(2)");
    expect(first.right, label).toBeLessThanOrEqual(second.left);
    expect(second.top, label).toBeLessThan(first.bottom);
    expect(first.top, label).toBeLessThan(second.bottom);
    expect(await css(page, ".replay__footer", "padding-top"), label).toBe("6px");
    expect(await css(page, ".replay__footer", "padding-bottom"), label).toBe("6px");
    expect(await css(page, ".replay__footer", "padding-left"), label).toBe("24px");
    expect(await css(page, ".replay__footer", "padding-right"), label).toBe("24px");
    expect(first.left, label).toBeCloseTo(footer.left + 24, 0);
    expect(second.right, label).toBeCloseTo(footer.right - 24, 0);
    expect(await css(page, ".replay__footer", "font-size"), label).toBe("14px");
    expect(await css(page, ".replay__footer", "color"), label).toBe(MIST);
    expect(await css(page, ".replay__footer", "font-family"), label).toContain("JetBrains Mono");
  }

  await open(page, NARROW);
  const first = await box(page, ".replay__footer p:nth-child(1)");
  const second = await box(page, ".replay__footer p:nth-child(2)");
  expect(second.top).toBeGreaterThanOrEqual(first.bottom - 0.5);
  expect(await css(page, ".replay__footer", "padding-left")).toBe("10px");
  expect(await css(page, ".replay__footer", "padding-right")).toBe("10px");

  expect(foreign).toEqual([]);
});

test("12.34 no route is wider than its viewport at 375, 768 and 1280 after this task's edits", async ({
  page,
}) => {
  test.setTimeout(240_000);
  const foreign = installOriginGuard(page, ORIGIN);
  const verdictJson = readFileSync(
    new URL("../public/demo/before/verdict.json", import.meta.url),
    "utf8",
  );
  const routes = buildRouteList(verdictJson);

  for (const width of [375, 768, 1280]) {
    await page.setViewportSize({ width, height: 812 });
    for (const route of routes) {
      if (SELF_LOADING_ROUTES.includes(route)) {
        await page.goto(`/${route}`);
      } else {
        await page.goto("/#/demo/before");
        await expect(page.locator("h1.page__title")).toBeVisible();
        await page.waitForLoadState("networkidle");
        await page.evaluate((hash) => {
          window.location.hash = hash;
        }, route);
      }
      await expect(page.locator("h1.page__title")).toBeVisible();
      await page.waitForLoadState("networkidle");
      const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
      expect(scrollWidth, `${route} at ${width}`).toBeLessThanOrEqual(width);
    }

    // Every Step of the Landing, as the Replay is the widest thing it holds.
    await page.goto("/#/");
    await expect(page.locator(".replay")).toBeVisible();
    for (const step of STEPS) {
      await toStep(page, step.label);
      const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
      expect(scrollWidth, `Landing ${step.name} at ${width}`).toBeLessThanOrEqual(width);
    }
  }

  expect(foreign).toEqual([]);
});
