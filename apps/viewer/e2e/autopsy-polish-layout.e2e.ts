import { expect, type Page, test } from "@playwright/test";
import { NAMED_MUTANT_ID } from "./helpers/routes.js";

const RUNS = ["before", "after"] as const;
const SIZE = { width: 1280, height: 800 } as const;

const INK = "rgb(12, 14, 18)";
const RULE = "rgb(42, 47, 56)";
const BONE = "rgb(233, 226, 208)";
const BONE_DIM = "rgb(185, 179, 166)";
const MIST = "rgb(122, 134, 153)";
const EMBER = "rgb(229, 72, 77)";
const VERDIGRIS = "rgb(76, 195, 138)";

const SPECIMEN = ".page[data-screen='specimen']";

async function open(page: Page, run: (typeof RUNS)[number]) {
  await page.setViewportSize(SIZE);
  await page.goto(`/#/demo/${run}`);
  await expect(page.locator(".page[data-screen='verdict'] h1.page__title")).toBeVisible();
  await page.evaluate((id) => {
    window.location.hash = `#/mutant/${id}`;
  }, NAMED_MUTANT_ID);
  await expect(page.locator(`${SPECIMEN} h1.page__title`)).toBeVisible();
  await expect(page.locator(`${SPECIMEN} .specimen__section`).first()).toBeVisible();
  await page.waitForLoadState("networkidle");
}

function css(page: Page, selector: string, property: string, pseudo?: string): Promise<string> {
  return page
    .locator(`${SPECIMEN} ${selector}`.trim())
    .first()
    .evaluate((el, [p, ps]) => getComputedStyle(el, ps).getPropertyValue(p), [property, pseudo] as [
      string,
      string | undefined,
    ]);
}

function box(page: Page, selector: string) {
  return page
    .locator(`${SPECIMEN} ${selector}`)
    .first()
    .evaluate((el) => {
      const r = el.getBoundingClientRect();
      return {
        top: r.top + window.scrollY,
        bottom: r.bottom + window.scrollY,
        left: r.left,
        right: r.right,
        width: r.width,
        height: r.height,
      };
    });
}

const px = (value: string) => Number.parseFloat(value);

for (const run of RUNS) {
  test.describe(`autopsy polish ${run}`, () => {
    test.beforeEach(async ({ page }) => {
      await open(page, run);
    });

    test(`22.11 the breadcrumb items share one line and one centre, and the separators are mist with 10px on each side (${run})`, async ({
      page,
    }) => {
      expect(await css(page, ".specimen__breadcrumb ol", "display")).toBe("flex");
      expect(await css(page, ".specimen__breadcrumb ol", "align-items")).toBe("center");
      const items = await page.locator(`${SPECIMEN} .specimen__breadcrumb li`).evaluateAll((els) =>
        els.map((el) => {
          const r = el.getBoundingClientRect();
          return { centre: (r.top + r.bottom) / 2, height: r.height };
        }),
      );
      expect(items.length).toBeGreaterThanOrEqual(2);
      const centres = items.map((i) => i.centre);
      expect(Math.max(...centres) - Math.min(...centres)).toBeLessThan(2);
      const link = await box(page, ".specimen__breadcrumb a");
      expect(link.height).toBeGreaterThanOrEqual(44);
      const lis = page.locator(`${SPECIMEN} .specimen__breadcrumb li`);
      for (let i = 1; i < (await lis.count()); i++) {
        const sep = await lis.nth(i).evaluate((el) => {
          const s = getComputedStyle(el, "::before");
          return {
            content: s.content,
            colour: s.color,
            left: s.marginLeft,
            right: s.marginRight,
          };
        });
        expect(sep.content).toBe('"/"');
        expect(sep.colour).toBe(MIST);
        expect(px(sep.left)).toBe(10);
        expect(px(sep.right)).toBe(10);
      }
      const last = page.locator(`${SPECIMEN} .specimen__breadcrumb li[aria-current='page']`);
      await expect(last).toHaveText(NAMED_MUTANT_ID);
    });

    test(`22.12 the spec name of the run line is bone and bold, and the rest is mono 14px mist (${run})`, async ({
      page,
    }) => {
      await expect(page.locator(`${SPECIMEN} .verdict__spec-name`)).toHaveCount(1);
      expect(await css(page, ".verdict__spec-name", "color")).toBe(BONE);
      expect(Number(await css(page, ".verdict__spec-name", "font-weight"))).toBe(700);
      expect(await css(page, ".verdict__run-line", "font-family")).toContain("JetBrains Mono");
      expect(px(await css(page, ".verdict__run-line", "font-size"))).toBe(14);
      expect(await css(page, ".verdict__run-line", "color")).toBe(MIST);
    });

    test(`23.8 the outer frame is 380 square, the inner frame wraps the creature at 320 with 24px of padding (${run})`, async ({
      page,
    }) => {
      const outer = await box(page, ".specimen__creature");
      expect([outer.width, outer.height]).toEqual([380, 380]);
      expect(await css(page, ".specimen__creature", "box-sizing")).toBe("border-box");
      expect(await css(page, ".specimen__creature", "background-color")).toBe(INK);
      expect(px(await css(page, ".specimen__creature", "border-top-width"))).toBe(1);
      expect(await css(page, ".specimen__creature", "border-top-color")).toBe(RULE);
      expect(px(await css(page, ".specimen__creature", "padding-top"))).toBe(4);
      await expect(
        page.locator(`${SPECIMEN} .specimen__creature > .specimen__creature-inner`),
      ).toHaveCount(1);
      expect(px(await css(page, ".specimen__creature-inner", "border-top-width"))).toBe(1);
      expect(await css(page, ".specimen__creature-inner", "border-top-color")).toBe(RULE);
      expect(px(await css(page, ".specimen__creature-inner", "padding-top"))).toBe(24);
      expect(px(await css(page, ".specimen__creature-inner", "padding-left"))).toBe(24);
      const inner = await box(page, ".specimen__creature-inner");
      const creature = await box(page, ".specimen__creature-inner svg");
      expect([creature.width, creature.height]).toEqual([320, 320]);
      expect((inner.left + inner.right) / 2).toBeCloseTo((outer.left + outer.right) / 2, 0);
      expect((inner.top + inner.bottom) / 2).toBeCloseTo((outer.top + outer.bottom) / 2, 0);
      expect((creature.left + creature.right) / 2).toBeCloseTo((inner.left + inner.right) / 2, 0);
      expect((creature.top + creature.bottom) / 2).toBeCloseTo((inner.top + inner.bottom) / 2, 0);
    });

    test(`23.9 the caption is ember and bold for a survivor, bone and regular otherwise, the Seal text is bold by its status and the count is bone-dim (${run})`, async ({
      page,
    }) => {
      const state = await page.locator(`${SPECIMEN} .specimen__caption`).getAttribute("data-state");
      if (state === "survivor") {
        expect(await css(page, ".specimen__caption", "color")).toBe(EMBER);
        expect(Number(await css(page, ".specimen__caption", "font-weight"))).toBe(700);
      } else {
        expect(await css(page, ".specimen__caption", "color")).toBe(BONE);
        expect(await css(page, ".specimen__caption", "font-weight")).toBe("400");
      }
      expect(state).toBe(run === "before" ? "survivor" : "killed");
      await expect(page.locator(`${SPECIMEN} .specimen__seal-text`)).toHaveCount(1);
      const status = await page
        .locator(`${SPECIMEN} .specimen__seal-text`)
        .getAttribute("data-status");
      const colour = status === "cracked" ? EMBER : status === "closed" ? VERDIGRIS : BONE;
      expect(await css(page, ".specimen__seal-text", "color")).toBe(colour);
      expect(Number(await css(page, ".specimen__seal-text", "font-weight"))).toBe(700);
      if ((await page.locator(`${SPECIMEN} .specimen__failed-count`).count()) > 0) {
        expect(await css(page, ".specimen__failed-count", "color")).toBe(BONE_DIM);
      }
    });

    test(`23.10 the promise has no border and no left padding, in the display font at 26px (${run})`, async ({
      page,
    }) => {
      for (const side of ["top", "right", "bottom", "left"]) {
        expect(px(await css(page, ".specimen__promise", `border-${side}-width`))).toBe(0);
      }
      expect(px(await css(page, ".specimen__promise", "padding-left"))).toBe(0);
      expect(px(await css(page, ".specimen__promise", "font-size"))).toBe(26);
      expect(await css(page, ".specimen__promise", "font-family")).toContain("IM Fell English");
    });

    test(`24.12 the label is the first row inside the code box and the first line row is under it (${run})`, async ({
      page,
    }) => {
      const first = await page
        .locator(`${SPECIMEN} .specimen__change-box`)
        .evaluate((el) => el.firstElementChild?.className ?? "");
      expect(first).toBe("specimen__where");
      const frame = await box(page, ".specimen__change-box");
      const label = await box(page, ".specimen__change-box > .specimen__where");
      const row = await box(page, ".specimen__change-row");
      expect(label.top).toBeGreaterThanOrEqual(frame.top);
      expect(label.bottom).toBeLessThanOrEqual(frame.bottom);
      expect(row.top).toBeGreaterThanOrEqual(label.bottom);
      expect(await css(page, ".specimen__where", "font-family")).toContain("JetBrains Mono");
      expect(px(await css(page, ".specimen__where", "font-size"))).toBe(14);
      expect(await css(page, ".specimen__where", "color")).toBe(MIST);
      expect(await css(page, ".specimen__where code", "color")).toBe(MIST);
      expect(["auto", "scroll"]).toContain(await css(page, ".specimen__change-box", "overflow-x"));
    });

    test(`24.13 each Same-line row has a rule above, 12px of padding, the state text at the right and the link last, and the last row has a rule under it (${run})`, async ({
      page,
    }) => {
      const rows = page.locator(`${SPECIMEN} .specimen__same-line-row`);
      const count = await rows.count();
      expect(count).toBeGreaterThan(0);
      const geometry = await rows.evaluateAll((els) =>
        els.map((el) => {
          const s = getComputedStyle(el);
          const r = el.getBoundingClientRect();
          const text = el.querySelector(".specimen__same-line-text")?.getBoundingClientRect();
          const state = el.querySelector(".specimen__same-line-state") as HTMLElement;
          const link = el.querySelector("a")?.getBoundingClientRect();
          return {
            borderTop: s.borderTopWidth,
            borderTopColor: s.borderTopColor,
            borderBottom: s.borderBottomWidth,
            paddingTop: s.paddingTop,
            paddingBottom: s.paddingBottom,
            top: r.top,
            bottom: r.bottom,
            textRight: text?.right ?? 0,
            stateLeft: state.getBoundingClientRect().left,
            stateRight: state.getBoundingClientRect().right,
            stateColour: getComputedStyle(state).color,
            linkLeft: link?.left ?? 0,
            linkHeight: link?.height ?? 0,
            lastChild: el.lastElementChild?.tagName,
          };
        }),
      );
      geometry.forEach((g, i) => {
        expect(px(g.borderTop), `row ${i} rule above`).toBe(1);
        expect(g.borderTopColor).toBe(RULE);
        expect(px(g.paddingTop)).toBe(12);
        expect(px(g.paddingBottom)).toBe(12);
        expect(g.stateColour).toBe(MIST);
        expect(g.stateLeft).toBeGreaterThanOrEqual(g.textRight);
        expect(g.linkLeft - g.stateRight).toBeLessThanOrEqual(24);
        expect(g.linkLeft).toBeGreaterThanOrEqual(g.stateRight);
        expect(g.linkHeight).toBeGreaterThanOrEqual(44);
        expect(g.lastChild).toBe("A");
        if (i > 0) expect(g.top - (geometry[i - 1]?.bottom ?? 0)).toBeCloseTo(0, 0);
      });
      expect(px(geometry[count - 1]?.borderBottom ?? "")).toBe(1);
    });

    test(`25.7 the confirmation sentence is under the table in its column, and 25.8 the names of the differing rows are bold (${run})`, async ({
      page,
    }) => {
      const input = await box(page, ".specimen__proof-columns > :first-child");
      const table = await box(page, ".specimen__proof-columns > :nth-child(2)");
      const note = await box(page, ".specimen__proof-columns > :nth-child(3)");
      expect(Math.abs(note.left - table.left)).toBeLessThanOrEqual(1);
      expect(note.top).toBeGreaterThanOrEqual(table.bottom);
      expect(note.left).toBeGreaterThanOrEqual(input.right);
      await expect(
        page.locator(`${SPECIMEN} .specimen__proof-columns > .witness__note`),
      ).toHaveText("The spec's answer was confirmed by running the original code.");
      const rows = await page.locator(`${SPECIMEN} .witness__table tbody tr`).evaluateAll((els) =>
        els.map((el) => ({
          differs: el.querySelector("td[data-differs]")?.getAttribute("data-differs") === "true",
          th: getComputedStyle(el.querySelector("th") as Element).fontWeight,
          code: getComputedStyle(el.querySelector("th code") as Element).fontWeight,
        })),
      );
      expect(rows.some((r) => r.differs)).toBe(true);
      expect(rows.some((r) => !r.differs)).toBe(true);
      for (const row of rows) {
        const expected = row.differs ? 700 : 400;
        expect(Number(row.th)).toBe(expected);
        expect(Number(row.code)).toBe(expected);
      }
    });
  });
}
