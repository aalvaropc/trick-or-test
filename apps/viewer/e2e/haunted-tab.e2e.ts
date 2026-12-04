import { readFileSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";

const ICON = 'link[rel="icon"]';

const sourceBytes = (name: string): Buffer =>
  readFileSync(new URL(`../src/assets/${name}`, import.meta.url));

/** The href of the one icon link of the page. */
async function iconHref(page: Page): Promise<string> {
  await expect(page.locator(ICON)).toHaveCount(1);
  return (await page.locator(ICON).getAttribute("href")) ?? "";
}

/** The href of the icon link that the served index.html holds. */
async function indexIconHref(page: Page): Promise<string> {
  const html = await (await page.request.get("/trick-or-test/")).text();
  const tag = /<link\b[^>]*\brel="icon"[^>]*>/.exec(html)?.[0] ?? "";
  return /\bhref="([^"]*)"/.exec(tag)?.[1] ?? "";
}

/** Fetches the icon at `href` and checks that it is a hashed file under assets/ with these bytes. */
async function expectServedIcon(page: Page, href: string, name: string): Promise<void> {
  const stem = name.replace(/\.svg$/, "");
  expect(href.startsWith(`/trick-or-test/assets/${stem}-`), href).toBe(true);
  expect(href.endsWith(".svg"), href).toBe(true);
  expect(href.startsWith("data:"), href).toBe(false);
  const response = await page.request.get(href);
  expect(response.status(), href).toBe(200);
  expect((await response.body()).equals(sourceBytes(name)), href).toBe(true);
}

async function openDemo(page: Page, which: "before" | "after"): Promise<void> {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(`/#/demo/${which}`);
  await expect(page.locator(".page[data-screen='verdict'] h1.page__title")).toBeVisible();
}

/** Overrides `document.visibilityState` in the page and dispatches `visibilitychange`. */
async function simulateVisibility(page: Page, state: "hidden" | "visible"): Promise<void> {
  await page.evaluate((next) => {
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => next });
    document.dispatchEvent(new Event("visibilitychange"));
  }, state);
}

test("1.1 on #/demo/before the icon is the survivor's, a hashed file under assets/", async ({
  page,
}) => {
  await openDemo(page, "before");
  await expect(page.locator(ICON)).toHaveAttribute("href", /favicon-survivor-[^/]*\.svg$/);
  await expectServedIcon(page, await iconHref(page), "favicon-survivor.svg");
});

test("1.2 on #/demo/after the icon is the bones', a hashed file under assets/", async ({
  page,
}) => {
  await openDemo(page, "after");
  await expect(page.locator(ICON)).toHaveAttribute("href", /favicon-bones-[^/]*\.svg$/);
  await expectServedIcon(page, await iconHref(page), "favicon-bones.svg");
});

test("1.3 on #/ with no run the icon is today's favicon, as index.html links it", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/#/");
  await expect(page.locator(".page[data-screen='landing'] h1.page__title")).toBeVisible();
  const linked = await indexIconHref(page);
  expect(linked.startsWith("/trick-or-test/assets/favicon-"), linked).toBe(true);
  expect(await iconHref(page)).toBe(linked);
  await expectServedIcon(page, linked, "favicon.svg");
});

test("1.3 back on #/ after the before run, the icon is today's favicon again", async ({ page }) => {
  await openDemo(page, "before");
  await expect(page.locator(ICON)).toHaveAttribute("href", /favicon-survivor-[^/]*\.svg$/);
  await page.evaluate(() => {
    window.location.hash = "#/";
  });
  await expect(page.locator(".page[data-screen='landing'] h1.page__title")).toBeVisible();
  await expect(page.locator(ICON)).toHaveAttribute("href", await indexIconHref(page));
});

test("2.1 hiding #/demo/before names the unguarded promise, and 2.3 showing it brings the Verdict back", async ({
  page,
}) => {
  await openDemo(page, "before");
  await expect(page).toHaveTitle("Verdict - Trick or Test");
  await simulateVisibility(page, "hidden");
  await expect(page).toHaveTitle("1 promise unguarded · Trick or Test");
  await simulateVisibility(page, "visible");
  await expect(page).toHaveTitle("Verdict - Trick or Test");
});

test("2.4 hiding #/demo/after, every promise guarded, leaves the title alone", async ({ page }) => {
  await openDemo(page, "after");
  await expect(page.locator(ICON)).toHaveAttribute("href", /favicon-bones-[^/]*\.svg$/);
  await simulateVisibility(page, "hidden");
  expect(await page.title()).toBe("Verdict - Trick or Test");
});
