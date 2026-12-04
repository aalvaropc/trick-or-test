import { expect, type Page, test } from "@playwright/test";

/**
 * bestiary-viewer 2.10: a demo route replaces its own entry of the session history with
 * `#/verdict` once its Demo_Run has loaded, so the browser's Back button never lands on a demo
 * route (which would load the Demo_Run again and move forward to `#/verdict`) and always leaves
 * the Verdict.
 */

const screenOf = (page: Page) => page.locator(".page").first().getAttribute("data-screen");

async function onVerdict(page: Page, run: "before the hunt" | "after the hunt") {
  await expect(page).toHaveURL(/#\/verdict$/);
  await expect(page.locator(".page[data-screen='verdict']")).toBeVisible();
  await expect(page.locator(".verdict__switch-link[aria-current='true']")).toHaveText(run);
}

test("2.10 Back from the Verdict opened by the Landing's demo link returns to the Landing", async ({
  page,
}) => {
  await page.goto("/#/");
  await expect(page.locator(".page[data-screen='landing']")).toBeVisible();
  await page.getByRole("link", { name: "before the hunt" }).first().click();
  await onVerdict(page, "before the hunt");

  await page.goBack();
  await expect(page).toHaveURL(/#\/$/);
  await expect(page.locator(".page[data-screen='landing']")).toBeVisible();
  expect(await screenOf(page)).toBe("landing");
});

test("2.10 a demo address typed after the Landing leaves no demo entry behind", async ({
  page,
}) => {
  await page.goto("/#/");
  await expect(page.locator(".page[data-screen='landing']")).toBeVisible();
  await page.goto("/#/demo/after");
  await onVerdict(page, "after the hunt");

  await page.goBack();
  await expect(page).toHaveURL(/#\/$/);
  await expect(page.locator(".page[data-screen='landing']")).toBeVisible();
});

test("2.10 after the run switch, Back never lands on a demo route and leaves the Verdict", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/#/");
  await expect(page.locator(".page[data-screen='landing']")).toBeVisible();
  await page.getByRole("link", { name: "before the hunt" }).first().click();
  await onVerdict(page, "before the hunt");
  await page.locator(".verdict__switch-link", { hasText: "after the hunt" }).click();
  await onVerdict(page, "after the hunt");

  const seen: string[] = [];
  for (let back = 0; back < 3; back += 1) {
    await page.goBack();
    await page.waitForTimeout(300);
    const hash = await page.evaluate(() => location.hash);
    seen.push(hash);
    if (hash === "#/") break;
  }
  expect(seen.filter((hash) => hash.startsWith("#/demo/"))).toEqual([]);
  expect(seen.at(-1)).toBe("#/");
  await expect(page.locator(".page[data-screen='landing']")).toBeVisible();
});
