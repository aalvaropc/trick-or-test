import { expect, type Page, test } from "@playwright/test";
import { NAMED_MUTANT_ID } from "./helpers/routes.js";

const SIZES = [
  { width: 375, height: 812 },
  { width: 768, height: 812 },
  { width: 1280, height: 800 },
] as const;
const RUNS = ["before", "after"] as const;

const INK = "rgb(12, 14, 18)";
const PLATE = "rgb(16, 18, 24)";
const RULE = "rgb(42, 47, 56)";
const EMBER = "rgb(229, 72, 77)";
const MIST = "rgb(122, 134, 153)";

const SPECIMEN = ".page[data-screen='specimen']";

async function open(page: Page, run: (typeof RUNS)[number], width: number, height: number) {
  await page.setViewportSize({ width, height });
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
const present = async (page: Page, selector: string) =>
  (await page.locator(`${SPECIMEN} ${selector}`).count()) > 0;
const clampPx = (min: number, vw: number, max: number, width: number) =>
  Math.min(max, Math.max(min, (width * vw) / 100));

for (const run of RUNS) {
  for (const size of SIZES) {
    const where = `${run} ${size.width}`;
    const wide = size.width >= 1024;
    const narrow = size.width < 768;
    test.describe(`autopsy ${where}`, () => {
      test.beforeEach(async ({ page }) => {
        await open(page, run, size.width, size.height);
      });

      test(`27.1 the breadcrumb is mono 14px with links at least 44px high and the h1 is clamp(36px, 4.2vw, 54px) in the display font (${where})`, async ({
        page,
      }) => {
        expect(await css(page, ".specimen__breadcrumb", "font-family")).toContain("JetBrains Mono");
        expect(px(await css(page, ".specimen__breadcrumb", "font-size"))).toBe(14);
        const links = page.locator(`${SPECIMEN} .specimen__breadcrumb a`);
        expect(await links.count()).toBeGreaterThan(0);
        for (const height of await links.evaluateAll((els) =>
          els.map((el) => el.getBoundingClientRect().height),
        )) {
          expect(height).toBeGreaterThanOrEqual(44);
        }
        expect(await css(page, "h1.page__title", "font-family")).toContain("IM Fell English");
        expect(px(await css(page, "h1.page__title", "font-size"))).toBeCloseTo(
          clampPx(36, 4.2, 54, size.width),
          1,
        );
      });

      test(`27.2 the area has two columns from 1024px, one under it, and the plate frame is 380px with the creature at 320px (${where})`, async ({
        page,
      }) => {
        const columns = (await css(page, ".specimen__layout", "grid-template-columns"))
          .split(" ")
          .map(px);
        if (wide) {
          expect(columns).toHaveLength(2);
          expect(columns[0]).toBe(380);
          expect(px(await css(page, ".specimen__layout", "column-gap"))).toBe(40);
          expect((await box(page, ".specimen__plate-column")).width).toBe(380);
          expect(await css(page, ".specimen__plate-column", "position")).toBe("sticky");
        } else {
          expect(columns).toHaveLength(1);
          expect(await css(page, ".specimen__plate-column", "position")).not.toBe("sticky");
        }
        if (size.width >= 768) {
          const frame = await box(page, ".specimen__creature");
          expect(frame.width).toBe(380);
          expect(frame.height).toBe(380);
          const creature = await box(page, ".specimen__creature svg");
          expect(creature.width).toBe(320);
          expect(creature.height).toBe(320);
        }
      });

      test(`27.2 the caption, the 24px Seal and the count are centred under the frame (${where})`, async ({
        page,
      }) => {
        const frame = await box(page, ".specimen__creature");
        const centre = (frame.left + frame.right) / 2;
        const caption = await box(page, ".specimen__caption");
        expect(caption.top).toBeGreaterThanOrEqual(frame.bottom);
        expect(await css(page, ".specimen__caption", "text-align")).toBe("center");
        expect((caption.left + caption.right) / 2).toBeCloseTo(centre, 0);
        if (await present(page, ".specimen__seal-line")) {
          const seal = await box(page, ".specimen__seal-line .seal__drawing");
          expect(seal.width).toBe(24);
          expect(seal.height).toBe(24);
          const text = await box(page, ".specimen__seal-text");
          expect(
            (Math.min(seal.left, text.left) + Math.max(seal.right, text.right)) / 2,
          ).toBeCloseTo(centre, 0);
        }
        if (await present(page, ".specimen__failed-count")) {
          expect(await css(page, ".specimen__failed-count", "text-align")).toBe("center");
          const count = await box(page, ".specimen__failed-count");
          expect((count.left + count.right) / 2).toBeCloseTo(centre, 0);
        }
      });

      test(`27.3 sections after the first have a 1px rule with 44px above and 25px below, headings are clamp(26px, 2.5vw, 32px), the Criterion_Text is 26px and the description 18px (${where})`, async ({
        page,
      }) => {
        const sections = page.locator(`${SPECIMEN} .specimen__section`);
        const count = await sections.count();
        expect(count).toBeGreaterThan(2);
        const geometry = await sections.evaluateAll((els) =>
          els.map((el) => {
            const style = getComputedStyle(el);
            const h2 = el.querySelector("h2");
            return {
              top: el.getBoundingClientRect().top + window.scrollY,
              bottom: el.getBoundingClientRect().bottom + window.scrollY,
              border: style.borderTopWidth,
              borderColor: style.borderTopColor,
              borderStyle: style.borderTopStyle,
              contentTop: h2 === null ? 0 : h2.getBoundingClientRect().top + window.scrollY,
              headingSize: h2 === null ? "" : getComputedStyle(h2).fontSize,
              headingFont: h2 === null ? "" : getComputedStyle(h2).fontFamily,
            };
          }),
        );
        const first = geometry[0];
        expect(px(first?.border ?? "")).toBe(0);
        for (let i = 1; i < geometry.length; i++) {
          const section = geometry[i];
          const above = geometry[i - 1];
          if (section === undefined || above === undefined) continue;
          expect(px(section.border), `section ${i}`).toBe(1);
          expect(section.borderStyle).toBe("solid");
          expect(section.borderColor).toBe(RULE);
          expect(section.top - above.bottom, `section ${i} above the rule`).toBe(44);
          expect(section.contentTop - section.top, `section ${i} rule to content`).toBe(25);
        }
        for (const g of geometry) {
          expect(px(g.headingSize)).toBeCloseTo(clampPx(26, 2.5, 32, size.width), 1);
          expect(g.headingFont).toContain("IM Fell English");
        }
        expect(px(await css(page, ".specimen__promise", "font-size"))).toBe(26);
        expect(await css(page, ".specimen__promise", "font-family")).toContain("IM Fell English");
        if (await present(page, ".specimen__description")) {
          expect(px(await css(page, ".specimen__description", "font-size"))).toBe(18);
        }
      });

      test(`27.4 the Change box has the plate background, a 1px rule border, a 4px radius, 14px mono, three grid columns, a struck ember original, an ember + sign and an ink background on the added line (${where})`, async ({
        page,
      }) => {
        const boxSel = ".specimen__change-box";
        expect(await css(page, boxSel, "background-color")).toBe(PLATE);
        expect(px(await css(page, boxSel, "border-top-width"))).toBe(1);
        expect(await css(page, boxSel, "border-top-color")).toBe(RULE);
        expect(px(await css(page, boxSel, "border-top-left-radius"))).toBe(4);
        expect(px(await css(page, boxSel, "font-size"))).toBe(14);
        expect(await css(page, boxSel, "font-family")).toContain("JetBrains Mono");
        expect(["auto", "scroll"]).toContain(await css(page, boxSel, "overflow-x"));
        const rows = page.locator(`${SPECIMEN} .specimen__change-row`);
        expect(await rows.count()).toBeGreaterThan(1);
        const kinds = await rows.evaluateAll((els) =>
          els.map((el) => ({
            display: getComputedStyle(el).display,
            columns: getComputedStyle(el).gridTemplateColumns.split(" ").length,
            sign: el.querySelector(".specimen__change-sign")?.textContent ?? "",
            signColour: getComputedStyle(el.querySelector(".specimen__change-sign") as Element)
              .color,
            numberColour: getComputedStyle(el.querySelector(".specimen__change-number") as Element)
              .color,
            numberAlign: getComputedStyle(el.querySelector(".specimen__change-number") as Element)
              .textAlign,
            background: getComputedStyle(el).backgroundColor,
          })),
        );
        for (const row of kinds) {
          expect(row.display).toBe("grid");
          expect(row.columns).toBe(3);
          expect(row.numberColour).toBe(MIST);
          expect(row.numberAlign).toBe("right");
        }
        const added = kinds.filter((row) => row.sign === "+");
        expect(added.length).toBeGreaterThan(0);
        for (const row of added) {
          expect(row.signColour).toBe(EMBER);
          expect(row.background).toBe(INK);
        }
        for (const row of kinds.filter((r) => r.sign !== "+")) {
          expect(row.background).not.toBe(INK);
        }
        const struck = page.locator(`${SPECIMEN} .specimen__change-text del`).first();
        await expect(struck).toBeAttached();
        expect(await struck.evaluate((el) => getComputedStyle(el).textDecorationLine)).toBe(
          "line-through",
        );
        expect(await struck.evaluate((el) => getComputedStyle(el).color)).toBe(EMBER);
        const words = await page.locator(`${SPECIMEN} .specimen__change-box`).innerText();
        expect(words).toContain("the original");
        expect(words).toContain("with the bug");
      });

      test(`27.4 a long line scrolls inside the box and the page does not scroll sideways (${where})`, async ({
        page,
      }) => {
        const cells = await page.locator(`${SPECIMEN} .specimen__change-line`).evaluateAll((els) =>
          els.map((el) => ({
            overflowX: getComputedStyle(el).overflowX,
            scrolls: el.scrollWidth > el.clientWidth,
          })),
        );
        for (const cell of cells) {
          if (cell.scrolls) expect(["auto", "scroll"]).toContain(cell.overflowX);
        }
        const frame = await box(page, ".specimen__change-box");
        expect(frame.right).toBeLessThanOrEqual(size.width);
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
          size.width,
        );
      });

      test(`27.5 the input is 300px beside the table from 1024px and above it below 1024px, and the table scrolls in its own box (${where})`, async ({
        page,
      }) => {
        const input = await box(page, ".specimen__proof-columns > :first-child");
        const table = await box(page, ".specimen__proof-columns > :nth-child(2)");
        if (wide) {
          expect(input.width).toBe(300);
          expect(table.left).toBeGreaterThanOrEqual(input.right);
          expect(table.top).toBeLessThan(input.bottom);
        } else {
          expect(table.top).toBeGreaterThanOrEqual(input.bottom);
        }
        expect(table.right).toBeLessThanOrEqual(size.width);
        const second = page.locator(`${SPECIMEN} .specimen__proof-columns > :nth-child(2)`);
        const isTable = await second.evaluate((el) => el.classList.contains("witness__table"));
        if (isTable) {
          expect(["auto", "scroll"]).toContain(await css(page, ".witness__table", "overflow-x"));
        }
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
          size.width,
        );
      });

      test(`27.6 a Test box has a 1px rule border and 18px of padding, and a claim that did not hold is bold ember (${where})`, async ({
        page,
      }) => {
        const boxes = page.locator(`${SPECIMEN} .specimen__test-box`);
        if ((await boxes.count()) === 0) {
          expect(run).toBe("before");
          return;
        }
        expect(px(await css(page, ".specimen__test-box", "border-top-width"))).toBe(1);
        expect(await css(page, ".specimen__test-box", "border-top-color")).toBe(RULE);
        for (const side of ["top", "right", "bottom", "left"]) {
          expect(px(await css(page, ".specimen__test-box", `padding-${side}`))).toBe(18);
        }
        const bad = page.locator(`${SPECIMEN} .specimen__claim-sentence[data-outcome='not-held']`);
        for (let i = 0; i < (await bad.count()); i++) {
          const style = await bad.nth(i).evaluate((el) => ({
            colour: getComputedStyle(el).color,
            weight: getComputedStyle(el).fontWeight,
            cross: getComputedStyle(el, "::before").content,
          }));
          expect(style.colour).toBe(EMBER);
          expect(Number(style.weight)).toBeGreaterThanOrEqual(700);
          expect(style.cross).not.toBe("none");
        }
        const note = page.locator(`${SPECIMEN} .specimen__claim-note`);
        for (let i = 0; i < (await note.count()); i++) {
          const style = await note.nth(i).evaluate((el) => ({
            colour: getComputedStyle(el).color,
            weight: getComputedStyle(el).fontWeight,
          }));
          expect(style.weight).toBe("400");
          expect(style.colour).not.toBe(EMBER);
        }
      });

      test(`27.8 the order is the h1, the run line, the plate, then the sections, and the page frame has the padding of Requirement 18 (${where})`, async ({
        page,
      }) => {
        const h1 = await box(page, "h1.page__title");
        const runLine = await box(page, ".verdict__run-line");
        const plate = await box(page, ".specimen__plate");
        const sections = await page.locator(`${SPECIMEN} .specimen__section`).evaluateAll((els) =>
          els.map((el) => {
            const r = el.getBoundingClientRect();
            return { top: r.top + window.scrollY, left: r.left, width: r.width };
          }),
        );
        expect(h1.top).toBeLessThan(runLine.top);
        if (!wide) {
          expect(runLine.top).toBeLessThan(plate.top);
          expect(plate.bottom).toBeLessThanOrEqual(sections[0]?.top ?? 0);
          for (let i = 1; i < sections.length; i++) {
            expect(sections[i]?.top ?? 0, `section ${i}`).toBeGreaterThan(
              sections[i - 1]?.top ?? 0,
            );
            expect(sections[i]?.left, `section ${i}`).toBe(sections[0]?.left);
            expect(sections[i]?.width, `section ${i}`).toBe(sections[0]?.width);
          }
        }
        const side = size.width >= 1024 ? 48 : size.width >= 768 ? 24 : 16;
        const bottom = size.width >= 768 ? 96 : 56;
        expect(px(await css(page, "", "padding-left"))).toBe(side);
        expect(px(await css(page, "", "padding-right"))).toBe(side);
        expect(px(await css(page, "", "padding-bottom"))).toBe(bottom);
        if (narrow) {
          expect((await box(page, ".specimen__creature svg")).width).toBeLessThanOrEqual(280);
          expect(h1.bottom).toBeLessThan(size.height);
          expect((await box(page, ".specimen__creature")).bottom).toBeLessThan(size.height);
        }
      });

      test(`27.9 from 768px to 1023px the area is one column and the plate is not sticky (${where})`, async ({
        page,
      }) => {
        if (size.width < 768 || size.width > 1023) return;
        const columns = (await css(page, ".specimen__layout", "grid-template-columns")).split(" ");
        expect(columns).toHaveLength(1);
        expect(await css(page, ".specimen__plate-column", "position")).not.toBe("sticky");
        const frame = await box(page, ".specimen__creature");
        expect([frame.width, frame.height]).toEqual([380, 380]);
      });

      test(`27.7 at 1280x800 the h1, the plate with its caption and the section The promise end above 800px, and 27.10 the page is within its height limit (${where})`, async ({
        page,
      }) => {
        const height = await page.evaluate(() => document.documentElement.scrollHeight);
        expect(height).toBeLessThanOrEqual(wide ? 2600 : narrow ? 5200 : 5200);
        if (!wide) return;
        expect((await box(page, "h1.page__title")).bottom).toBeLessThan(800);
        expect((await box(page, ".specimen__plate")).bottom).toBeLessThan(800);
        const promise = await box(page, ".specimen__section:has(#specimen-promise)");
        expect(promise.bottom).toBeLessThan(800);
      });
    });
  }
}
