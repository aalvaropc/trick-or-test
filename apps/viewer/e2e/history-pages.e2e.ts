import { expect, type Page, test } from "@playwright/test";

const RUNS = ["before", "after"] as const;
const HUNT = ".page[data-screen='hunt']";

/** Opens a demo run, then goes to the History through the given hash. */
async function open(
  page: Page,
  run: (typeof RUNS)[number],
  width: number,
  height: number,
  route: "#/hunt" | "#/history" = "#/hunt",
) {
  await page.setViewportSize({ width, height });
  await page.goto(`/#/demo/${run}`);
  await expect(page.locator(".page[data-screen='verdict'] h1.page__title")).toBeVisible();
  await page.evaluate((hash) => {
    window.location.hash = hash;
  }, route);
  await expect(page.locator(`${HUNT} h1.page__title`)).toBeVisible();
  await expect(page.locator(`${HUNT} .hunt__entry`).first()).toBeVisible();
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => window.scrollTo(0, 0));
}

const setDetails = (page: Page, open: boolean) =>
  page.evaluate((state) => {
    for (const d of document.querySelectorAll("details")) d.open = state;
  }, open);

function bottom(page: Page, selector: string, index = 0): Promise<number> {
  return page
    .locator(selector)
    .nth(index)
    .evaluate((el) => el.getBoundingClientRect().bottom + window.scrollY);
}

for (const run of RUNS) {
  test(`32.1 the h1 takes one line at 1280px, its box at most 58px high (${run})`, async ({
    page,
  }) => {
    await open(page, run, 1280, 800);
    const h = await page.locator(`${HUNT} h1.page__title`).evaluate((el) => {
      const r = el.getBoundingClientRect();
      return { height: r.height, line: Number.parseFloat(getComputedStyle(el).lineHeight) };
    });
    expect(h.height).toBeLessThanOrEqual(58);
    expect(h.height).toBeLessThan(h.line * 1.5);
  });

  test(`32.12 the computed font size is 14px or more on every element (${run})`, async ({
    page,
  }) => {
    await open(page, run, 1280, 800);
    await setDetails(page, true);
    const small = await page.evaluate(() =>
      [...document.querySelectorAll(".page[data-screen='hunt'], .page[data-screen='hunt'] *")]
        .map((el) => ({
          name: `${el.tagName.toLowerCase()}.${String(el.getAttribute("class"))}`,
          size: Number.parseFloat(getComputedStyle(el).fontSize),
        }))
        .filter((e) => e.size < 14),
    );
    expect(small).toEqual([]);
  });

  test(`30.1 #/history and #/hunt give the same page text (${run})`, async ({ page }) => {
    const text = () => page.locator(HUNT).innerText();
    await open(page, run, 1280, 800, "#/hunt");
    const hunt = await text();
    await open(page, run, 1280, 800, "#/history");
    const history = await text();
    expect(hunt.length).toBeGreaterThan(100);
    expect(history).toBe(hunt);
  });

  for (const width of [375, 768, 1280]) {
    for (const mode of ["closed", "open"] as const) {
      test(`32.10 scrollWidth is at most the viewport width at ${width} with every details ${mode} (${run})`, async ({
        page,
      }) => {
        await open(page, run, width, 812);
        await setDetails(page, mode === "open");
        const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
        expect(scrollWidth).toBeLessThanOrEqual(width);
      });
    }
  }
}

test("32.8 at 1280x800 the bottom edges of the h1, the lead, the legend and the first two rows are above 800px (after)", async ({
  page,
}) => {
  await open(page, "after", 1280, 800);
  const edges = {
    h1: await bottom(page, `${HUNT} h1.page__title`),
    lead: await bottom(page, `${HUNT} .hunt__lead`),
    legend: await bottom(page, `${HUNT} .hunt__legend`),
    row1: await bottom(page, `${HUNT} .hunt__entry`, 0),
    row2: await bottom(page, `${HUNT} .hunt__entry`, 1),
  };
  for (const [name, edge] of Object.entries(edges)) {
    expect(edge, `${name}: ${JSON.stringify(edges)}`).toBeLessThan(800);
  }
});

test("32.9 with every details closed the after run is at most 1000px tall at 1280x800", async ({
  page,
}) => {
  await open(page, "after", 1280, 800);
  await setDetails(page, false);
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  expect(height).toBeLessThanOrEqual(1000);
});

test("32.9 with every details closed the after run is at most 1500px tall at 375x812", async ({
  page,
}) => {
  await open(page, "after", 375, 812);
  await setDetails(page, false);
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  expect(height).toBeLessThanOrEqual(1500);
});
