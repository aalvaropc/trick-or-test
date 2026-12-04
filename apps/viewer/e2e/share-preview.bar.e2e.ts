import { readFileSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";

const PHONE_WIDTHS = [360, 390, 430] as const;
const HEIGHT = 844;

interface Screen {
  readonly name: string;
  readonly links: number;
  open(page: Page): Promise<void>;
}

async function landingWithoutRun(page: Page): Promise<void> {
  await page.goto("/#/");
  await page.reload();
  await expect(page.locator(".page[data-screen='landing'] h1.page__title")).toBeVisible();
  await page.waitForLoadState("networkidle");
}

async function verdictWithRun(page: Page): Promise<void> {
  await page.goto("/#/demo/before");
  await expect(page.locator(".page[data-screen='verdict'] h1.page__title")).toBeVisible();
  await page.waitForLoadState("networkidle");
}

async function landingWithRun(page: Page): Promise<void> {
  await verdictWithRun(page);
  await page.evaluate(() => {
    window.location.hash = "#/";
  });
  await expect(page.locator(".page[data-screen='landing'] h1.page__title")).toBeVisible();
  await page.waitForLoadState("networkidle");
}

const SCREENS: readonly Screen[] = [
  { name: "Landing without a Run", links: 2, open: landingWithoutRun },
  { name: "Landing with a Run", links: 4, open: landingWithRun },
  { name: "Verdict", links: 4, open: verdictWithRun },
];

interface Measure {
  /** The distinct tops of the line boxes of the wordmark's text. */
  readonly lineTops: readonly number[];
  readonly textRight: number;
  readonly textTop: number;
  readonly textBottom: number;
  readonly firstLink: { left: number; top: number; bottom: number } | null;
  readonly links: number;
  readonly scrollWidth: number;
  readonly innerWidth: number;
}

/**
 * Reads the line boxes of the text "Trick or Test" in the bar. With `probe`, it reads the same
 * text in a new 60px-wide paragraph instead, which must break, so the line count can fail.
 */
function measure(page: Page, probe = false): Promise<Measure> {
  return page.evaluate((useProbe) => {
    let host: Element | null = document.querySelector(".page__mark");
    if (useProbe) {
      const p = document.createElement("p");
      p.textContent = "Trick or Test";
      p.setAttribute("data-probe", "share-preview");
      p.style.width = "60px";
      p.style.fontSize = "24px";
      document.body.append(p);
      host = p;
    }
    if (host === null) throw new Error("no wordmark");
    const walker = document.createTreeWalker(host, NodeFilter.SHOW_TEXT);
    let text: Node | null = walker.nextNode();
    while (text !== null && (text.textContent ?? "").trim() !== "Trick or Test") {
      text = walker.nextNode();
    }
    if (text === null) throw new Error("no wordmark text");
    const range = document.createRange();
    range.selectNodeContents(text);
    const rects = [...range.getClientRects()].filter((r) => r.width > 0);
    const box = range.getBoundingClientRect();
    const first = document.querySelector(".page__nav > a");
    const firstBox = first?.getBoundingClientRect();
    const out = {
      lineTops: [...new Set(rects.map((r) => Math.round(r.top)))],
      textRight: box.right,
      textTop: box.top,
      textBottom: box.bottom,
      firstLink:
        firstBox === undefined
          ? null
          : { left: firstBox.left, top: firstBox.top, bottom: firstBox.bottom },
      links: document.querySelectorAll(".page__nav > a").length,
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    };
    if (useProbe) host.remove();
    return out;
  }, probe);
}

for (const screen of SCREENS) {
  for (const width of PHONE_WIDTHS) {
    const where = `${screen.name} at ${width}px`;

    test(`2.1 the wordmark sits on one line (${where})`, async ({ page }) => {
      await page.setViewportSize({ width, height: HEIGHT });
      await screen.open(page);
      const found = await measure(page);
      expect(found.links, where).toBe(screen.links);
      expect(found.lineTops, where).toHaveLength(1);
    });

    test(`2.2 no horizontal overflow and the wordmark ends before the link on its row (${where})`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: HEIGHT });
      await screen.open(page);
      const found = await measure(page);
      expect(found.scrollWidth, where).toBeLessThanOrEqual(found.innerWidth);
      expect(found.textRight, where).toBeLessThanOrEqual(width);
      const link = found.firstLink;
      if (link === null) throw new Error(`no link in the bar (${where})`);
      const sameRow = link.top < found.textBottom && link.bottom > found.textTop;
      if (sameRow) expect(found.textRight, where).toBeLessThanOrEqual(link.left);
    });
  }
}

test("2.8 at 360px on the Landing with a Run every link is under the wordmark, and at 375px the links keep one row of 44px", async ({
  page,
}) => {
  for (const width of [360, 375]) {
    await page.setViewportSize({ width, height: HEIGHT });
    await landingWithRun(page);
    const boxes = await page.evaluate(() => {
      const mark = document.querySelector(".page__mark")?.getBoundingClientRect();
      if (mark === undefined) throw new Error("no wordmark");
      const links = [...document.querySelectorAll(".page__nav > a")].map((a) =>
        a.getBoundingClientRect(),
      );
      return { markBottom: mark.bottom, tops: links.map((l) => l.top) };
    });
    for (const top of boxes.tops) {
      expect(top, `${width}`).toBeGreaterThanOrEqual(boxes.markBottom - 0.5);
    }
    if (width === 375) expect(new Set(boxes.tops.map(Math.round)).size).toBe(1);
  }
});

test("2.7 the line count of the wordmark can fail: the same text in 60px breaks", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: HEIGHT });
  await landingWithoutRun(page);
  const probe = await measure(page, true);
  expect(probe.lineTops.length).toBeGreaterThan(1);
});

test("2.5 at 1280px the wordmark and the two links of the Landing share one row, as before", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await landingWithoutRun(page);
  const found = await measure(page);
  expect(found.lineTops).toHaveLength(1);
  const link = found.firstLink;
  if (link === null) throw new Error("no link in the bar");
  expect(link.top < found.textBottom && link.bottom > found.textTop).toBe(true);
  const tops = await page
    .locator(".page__nav > a")
    .evaluateAll((links) => links.map((a) => Math.round(a.getBoundingClientRect().top)));
  expect(new Set(tops).size).toBe(1);
});

test("1.5 the site serves social-preview.png at its root with the bytes of the brand file", async ({
  page,
}) => {
  const response = await page.request.get("/trick-or-test/social-preview.png");
  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"] ?? "").toBe("image/png");
  const brand = readFileSync(new URL("../../../docs/brand/social-preview.png", import.meta.url));
  expect(Buffer.from(await response.body()).equals(brand)).toBe(true);
});
