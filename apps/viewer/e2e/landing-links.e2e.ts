import { expect, test } from "@playwright/test";

const BONE = "rgb(233, 226, 208)";
const LANDING = ".page[data-screen='landing']";
const LINKS = [
  ".replay__footer a",
  ".page__nav a",
  ".witness__links a",
  ".built__entry a",
] as const;
const SIZES = [
  { width: 1280, height: 800 },
  { width: 375, height: 812 },
] as const;

test("9.3 the landing links are bone and underlined at rest, 2px thick on hover, and keep 44px", async ({
  page,
}) => {
  for (const size of SIZES) {
    await page.setViewportSize(size);
    await page.goto("/#/");
    await page.reload();
    await expect(page.locator("h1.page__title")).toBeVisible();
    await expect(page.locator(".replay")).toBeVisible();
    await page.waitForLoadState("networkidle");

    for (const selector of LINKS) {
      const links = page.locator(`${LANDING} ${selector}`);
      const count = await links.count();
      expect(count, `${size.width} ${selector} exists`).toBeGreaterThan(0);
      for (let index = 0; index < count; index += 1) {
        const link = links.nth(index);
        const where = `${size.width} ${selector} #${index}`;
        const rest = await link.evaluate((el) => {
          const style = getComputedStyle(el);
          return {
            color: style.color,
            line: style.textDecorationLine,
            minHeight: style.minHeight,
          };
        });
        expect(rest.color, where).toBe(BONE);
        expect(rest.line, where).toBe("underline");
        if (selector !== ".built__entry a") expect(rest.minHeight, where).toBe("44px");

        await link.scrollIntoViewIfNeeded();
        await link.hover();
        const hovered = await link.evaluate((el) => {
          const style = getComputedStyle(el);
          return { color: style.color, thickness: style.textDecorationThickness };
        });
        expect(hovered.thickness, `${where} hover`).toBe("2px");
        expect(hovered.color, `${where} hover colour`).toBe(BONE);
      }
    }
    await page.mouse.move(0, 0);
  }
});
