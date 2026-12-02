import { expect, type Page, test } from "@playwright/test";

const ORIGIN = "http://127.0.0.1:4173";
const NAMED_MUTANT_ID = "oath-7.4-negative-discount-allowed";
const VIEWPORT = { name: "1280x800", width: 1280, height: 800 } as const;

/** Records every http(s) request to an origin other than `allowedOrigin`. */
function installOriginGuard(page: Page, allowedOrigin: string): string[] {
  const foreign: string[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.protocol !== "http:" && url.protocol !== "https:") return;
    if (url.origin !== allowedOrigin) foreign.push(request.url());
  });
  return foreign;
}

/** Returns undefined when the strings are equal, and a message naming both otherwise. */
// biome-ignore lint/suspicious/noExportsInTest: criterion 47.5 names this pure helper as an export; no file imports it
export function titleMismatch(actual: string, expected: string): string | undefined {
  if (actual === expected) return undefined;
  return `document title is "${actual}" but the table says "${expected}"`;
}

const TABLE = [
  { hash: "#/", title: "Landing - Trick or Test", screen: "landing" },
  { hash: "#/verdict", title: "Verdict - Trick or Test", screen: "verdict" },
  { hash: `#/mutant/${NAMED_MUTANT_ID}`, title: "Autopsy - Trick or Test", screen: "specimen" },
  { hash: "#/hunt", title: "History - Trick or Test", screen: "hunt" },
  { hash: "#/plain", title: "Plain view - Trick or Test", screen: "plain" },
] as const;

async function openAfterRun(page: Page): Promise<void> {
  await page.setViewportSize({ width: VIEWPORT.width, height: VIEWPORT.height });
  await page.goto("/#/demo/after");
  await expect(page.locator(".page[data-screen='verdict'] h1.page__title")).toBeVisible();
  await page.waitForLoadState("networkidle");
}

async function visit(page: Page, hash: string): Promise<void> {
  await page.evaluate((h) => {
    window.location.hash = h;
  }, hash);
  await expect(page.locator("h1.page__title")).toBeVisible();
}

async function read(page: Page): Promise<{ title: string; screen: string | null; h1: string }> {
  return {
    title: await page.title(),
    screen: await page.locator(".page").first().getAttribute("data-screen"),
    h1: ((await page.locator("h1.page__title").first().textContent()) ?? "").trim(),
  };
}

test("47.1 the five routes of the after run draw their screen", async ({ page }) => {
  const foreign = installOriginGuard(page, ORIGIN);
  await openAfterRun(page);
  for (const row of TABLE) {
    await visit(page, row.hash);
    await expect(page.locator(`.page[data-screen='${row.screen}']`)).toBeVisible();
  }
  expect(foreign).toEqual([]);
});

test("47.2 document.title and data-screen of each route are those of the table", async ({
  page,
}) => {
  await openAfterRun(page);
  for (const row of TABLE) {
    await visit(page, row.hash);
    await expect(page.locator(`.page[data-screen='${row.screen}']`)).toBeVisible();
    const seen = await read(page);
    expect(titleMismatch(seen.title, row.title), row.hash).toBeUndefined();
    expect(seen.screen, row.hash).toBe(row.screen);
  }
});

test("47.3 #/history has the title of #/hunt", async ({ page }) => {
  await openAfterRun(page);
  await visit(page, "#/hunt");
  const hunt = await read(page);
  await visit(page, "#/");
  await visit(page, "#/history");
  const history = await read(page);
  expect(history.title).toBe(hunt.title);
  expect(titleMismatch(history.title, "History - Trick or Test")).toBeUndefined();
});

test("47.4 the h1 of the Autopsy and the History is the headline and not the tab name", async ({
  page,
}) => {
  await openAfterRun(page);
  await visit(page, `#/mutant/${NAMED_MUTANT_ID}`);
  const autopsy = await read(page);
  expect(autopsy.h1.startsWith("Promise ") || autopsy.h1.startsWith("Line "), autopsy.h1).toBe(
    true,
  );
  expect(autopsy.h1).not.toBe("Autopsy");

  await visit(page, "#/hunt");
  const history = await read(page);
  expect(history.h1).toMatch(/^(\d+ runs?\.|No history was loaded\.)/);
  expect(history.h1).not.toBe("History");
});

test("47.5 the title check reports a one-character difference", () => {
  expect(typeof titleMismatch("Autopsy - Trick or Tes", "Autopsy - Trick or Test")).toBe("string");
  expect(titleMismatch("Autopsy - Trick or Test", "Autopsy - Trick or Test")).toBeUndefined();
});
