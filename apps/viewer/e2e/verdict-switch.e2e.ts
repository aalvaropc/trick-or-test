import { expect, type Page, test } from "@playwright/test";

const SIZES = [
  { width: 375, height: 812 },
  { width: 768, height: 812 },
  { width: 1280, height: 800 },
] as const;

const BONE = "rgb(233, 226, 208)";
const INK = "rgb(12, 14, 18)";
const RULE = "rgb(42, 47, 56)";
const TRANSPARENT = "rgba(0, 0, 0, 0)";
const PAGE = ".page[data-screen='verdict']";

async function open(page: Page, run: "before" | "after", width: number, height: number) {
  await page.setViewportSize({ width, height });
  await page.goto(`/#/demo/${run}`);
  await expect(page.locator(`${PAGE} h1.page__title`)).toBeVisible();
  await expect(page.locator(".verdict__figures")).toBeVisible();
  await page.waitForLoadState("networkidle");
}

function css(page: Page, selector: string, property: string): Promise<string> {
  return page
    .locator(selector)
    .first()
    .evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), property);
}

function box(page: Page, selector: string) {
  return page
    .locator(selector)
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

for (const size of SIZES) {
  const where = `${size.width}`;
  test.describe(`switch ${where}`, () => {
    test.beforeEach(async ({ page }) => {
      await open(page, "before", size.width, size.height);
    });

    test(`21.3 the switch is at the right of the run line from 768px, its links are at least 44px high with 14px of side padding, a 1px border and a 4px radius, and the open one has a bone background, ink bold text (${where})`, async ({
      page,
    }) => {
      const link = ".verdict__switch a";
      const line = await box(page, "p.verdict__run-line");
      const sw = await box(page, ".verdict__switch");
      if (size.width >= 768) {
        expect(sw.left).toBeGreaterThan(line.right - 1);
        expect(sw.top).toBeLessThan(line.bottom);
      }
      const links = page.locator(link);
      await expect(links).toHaveCount(2);
      for (let i = 0; i < 2; i += 1) {
        const l = links.nth(i);
        expect((await l.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);
        const style = await l.evaluate((el) => {
          const s = getComputedStyle(el);
          return {
            left: s.paddingLeft,
            right: s.paddingRight,
            border: s.borderTopWidth,
            radius: s.borderTopLeftRadius,
          };
        });
        expect(style).toEqual({ left: "14px", right: "14px", border: "1px", radius: "4px" });
      }
      const open = ".verdict__switch a[aria-current='true']";
      expect(await css(page, open, "background-color")).toBe(BONE);
      expect(await css(page, open, "color")).toBe(INK);
      expect(await css(page, open, "font-weight")).toBe("700");
      const other = ".verdict__switch a:not([aria-current])";
      expect(await css(page, other, "background-color")).toBe(TRANSPARENT);
      expect(await css(page, other, "border-top-color")).toBe(RULE);
    });

    test(`21.4 under 768px the switch is on its own row under the run line, the links side by side 8px apart, and the document order is run line, switch, card (${where})`, async ({
      page,
    }) => {
      const line = await box(page, "p.verdict__run-line");
      const sw = await box(page, ".verdict__switch");
      const first = await box(page, ".verdict__switch a:nth-child(1)");
      const second = await box(page, ".verdict__switch a:nth-child(2)");
      expect(second.left - first.right).toBeCloseTo(8, 0);
      expect(Math.abs(second.top - first.top)).toBeLessThan(1);
      if (size.width < 768) expect(sw.top).toBeGreaterThanOrEqual(line.bottom - 1);
      const order = await page.evaluate(() => {
        const a = document.querySelector("p.verdict__run-line");
        const b = document.querySelector(".verdict__switch");
        const c = document.querySelector(".verdict__area");
        if (a === null || b === null || c === null) return false;
        const precedes = (x: Element, y: Element) =>
          (x.compareDocumentPosition(y) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
        return precedes(a, b) && precedes(b, c);
      });
      expect(order).toBe(true);
    });

    test(`21.5 the file links are at least 44px high and 16px apart, and each file is served from the page's own origin (${where})`, async ({
      page,
      baseURL,
    }) => {
      const links = page.locator(".verdict__foot-links a");
      const count = await links.count();
      expect(count).toBeGreaterThanOrEqual(2);
      for (let i = 0; i < count; i += 1) {
        const l = links.nth(i);
        expect((await l.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);
        const href = await l.evaluate((el) => (el as HTMLAnchorElement).href);
        expect(new URL(href).origin).toBe(new URL(baseURL ?? page.url()).origin);
        const response = await page.request.get(href);
        expect(response.status()).toBe(200);
      }
      const gap = await page.evaluate(() => {
        const items = [...document.querySelectorAll(".verdict__foot-links li")].map((el) =>
          el.getBoundingClientRect(),
        );
        const a = items[0];
        const b = items[1];
        return a === undefined || b === undefined ? -1 : b.left - a.right;
      });
      expect(gap).toBeCloseTo(16, 0);
    });

    test(`21.7 the Landing has one link named before the hunt and one named after the hunt (${where})`, async ({
      page,
    }) => {
      await page.evaluate(() => {
        window.location.hash = "#/";
      });
      await expect(page.getByRole("link", { name: "before the hunt" })).toHaveCount(1);
      await expect(page.getByRole("link", { name: "after the hunt" })).toHaveCount(1);
    });

    test(`21.3 clicking after the hunt on the Verdict opens the after run and keeps the Verdict (${where})`, async ({
      page,
    }) => {
      await page.locator(".verdict__switch a", { hasText: "after the hunt" }).click();
      await expect(page.locator(PAGE)).toBeVisible();
      await expect(page).toHaveURL(/#\/verdict$/);
      await expect(page.locator(".verdict__switch a[aria-current='true']")).toHaveText(
        "after the hunt",
      );
    });
  });
}
