import { expect, type Locator, type Page, test } from "@playwright/test";

const RUNS = ["before", "after"] as const;

const BONE = "rgb(233, 226, 208)";
const MIST = "rgb(122, 134, 153)";

const PLAIN = ".page[data-screen='plain']";

async function open(page: Page, run: (typeof RUNS)[number]) {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(`/#/demo/${run}`);
  await expect(page.locator(".page[data-screen='verdict'] h1.page__title")).toBeVisible();
  await page.evaluate(() => {
    window.location.hash = "#/plain";
  });
  await expect(page.locator(`${PLAIN} h1.page__title`)).toBeVisible();
  await expect(page.locator(`${PLAIN} .table-scroll tbody tr`).first()).toBeVisible();
  await page.waitForLoadState("networkidle");
}

const style = (loc: Locator, property: string): Promise<string> =>
  loc.evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), property);

const px = (value: string) => Number.parseFloat(value);

for (const run of RUNS) {
  test.describe(`plain polish ${run} 1280`, () => {
    test.beforeEach(async ({ page }) => {
      await open(page, run);
    });

    test(`34.12 a header button is in its own case with normal letter spacing, bone, underlined, data font 14px, and the direction word is mist, not underlined, after one visible space (${run})`, async ({
      page,
    }) => {
      const buttons = page.locator(`${PLAIN} .table-scroll thead th button`);
      expect(await buttons.count()).toBe(7);
      for (let i = 0; i < 7; i += 1) {
        const button = buttons.nth(i);
        expect(await style(button, "text-transform")).toBe("none");
        expect(await style(button, "letter-spacing")).toBe("normal");
        expect(await style(button, "color")).toBe(BONE);
        expect(await style(button, "text-decoration-line")).toContain("underline");
        expect(await style(button, "font-family")).toContain("JetBrains Mono");
        expect(px(await style(button, "font-size"))).toBe(14);
      }
      const sorted = page.locator(`${PLAIN} .table-scroll thead th[aria-sort] button`);
      expect(await sorted.count()).toBe(1);
      const word = sorted.locator("span");
      expect((await sorted.textContent())?.trim()).toMatch(/^.+ (ascending|descending)$/);
      expect(await style(word, "color")).toBe(MIST);
      expect(await style(word, "text-decoration-line")).not.toContain("underline");
      const gap = await sorted.evaluate((button) => {
        const label = button.firstChild;
        const span = button.querySelector("span");
        if (label === null || span === null) return -1;
        const range = document.createRange();
        range.selectNodeContents(label);
        const labelRect = range.getBoundingClientRect();
        const wordRect = span.getBoundingClientRect();
        // The span box holds its own leading space, so the word itself starts after it.
        const text = span.firstChild;
        if (text === null) return -1;
        const wordRange = document.createRange();
        const content = text.textContent ?? "";
        const start = content.length - content.trimStart().length;
        wordRange.setStart(text, start);
        wordRange.setEnd(text, content.length);
        const glyphs = wordRange.getBoundingClientRect();
        return Math.max(glyphs.left, wordRect.left) - labelRect.right;
      });
      // One space of the 14px data font is about 8.4px wide.
      expect(gap).toBeGreaterThanOrEqual(6);
    });

    test(`34.7 the scrollWidth of .table-scroll is at most its clientWidth at 1280px (${run})`, async ({
      page,
    }) => {
      const box = await page
        .locator(`${PLAIN} .table-scroll`)
        .evaluate((el) => [el.scrollWidth, el.clientWidth]);
      expect(box[0]).toBeLessThanOrEqual(box[1] ?? 0);
    });
  });
}
