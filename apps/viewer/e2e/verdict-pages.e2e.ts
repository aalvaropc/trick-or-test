import { expect, type Page, test } from "@playwright/test";

const ROUTES = ["#/demo/before", "#/demo/after", "#/verdict"] as const;
const MODES = ["as opened", "all open"] as const;
const PAGE = ".page[data-screen='verdict']";

async function open(
  page: Page,
  route: (typeof ROUTES)[number],
  width: number,
  height: number,
  mode: (typeof MODES)[number],
) {
  await page.setViewportSize({ width, height });
  if (route === "#/verdict") {
    await page.goto("/#/demo/before");
    await expect(page.locator(`${PAGE} h1.page__title`)).toBeVisible();
    await page.waitForLoadState("networkidle");
    await page.evaluate(() => {
      window.location.hash = "#/verdict";
    });
  } else {
    await page.goto(`/${route}`);
  }
  await expect(page.locator(`${PAGE} h1.page__title`)).toBeVisible();
  await expect(page.locator(".verdict__figures")).toBeVisible();
  await page.waitForLoadState("networkidle");
  if (mode === "all open") {
    await page.evaluate(() => {
      for (const d of document.querySelectorAll("details")) d.open = true;
    });
  }
  await page.evaluate(() => window.scrollTo(0, 0));
}

function bottom(page: Page, selector: string, index = 0): Promise<number> {
  return page
    .locator(selector)
    .nth(index)
    .evaluate((el) => el.getBoundingClientRect().bottom + window.scrollY);
}

for (const route of ROUTES) {
  for (const mode of MODES) {
    const where = `${route} ${mode}`;
    test.describe(where, () => {
      test(`18.2 the h1 is one line at 1280px, its box at most 58px high (${where})`, async ({
        page,
      }) => {
        await open(page, route, 1280, 800, mode);
        const h = await page.locator("h1.page__title").evaluate((el) => {
          const r = el.getBoundingClientRect();
          return { height: r.height, line: Number.parseFloat(getComputedStyle(el).lineHeight) };
        });
        expect(h.height).toBeLessThanOrEqual(58);
        expect(h.height).toBeLessThan(h.line * 1.5);
      });

      test(`18.16 at 1280x800 the first screen ends above 800px (${where})`, async ({ page }) => {
        await open(page, route, 1280, 800, mode);
        const edges = {
          h1: await bottom(page, "h1.page__title"),
          lead: await bottom(page, "p.verdict__lead"),
          figure1: await bottom(page, ".verdict__figures > div", 0),
          figure2: await bottom(page, ".verdict__figures > div", 1),
          figure3: await bottom(page, ".verdict__figures > div", 2),
          figure4: await bottom(page, ".verdict__figures > div", 3),
          frame: await bottom(page, `${PAGE} .specimen__plate`),
          link: await bottom(page, "a.verdict__card-cta"),
        };
        for (const [name, edge] of Object.entries(edges)) {
          expect(edge, `${where}: ${name}`).toBeLessThan(800);
        }
      });

      test(`18.25 at 1280x800 the page is at most 4000px tall (${where})`, async ({ page }) => {
        await open(page, route, 1280, 800, mode === "all open" ? "as opened" : mode);
        const height = await page.evaluate(() => document.documentElement.scrollHeight);
        expect(height).toBeLessThanOrEqual(4000);
      });

      test(`18.27 at 375x812 the bottom edges of the h1 and of the creature frame are above 812px (${where})`, async ({
        page,
      }) => {
        await open(page, route, 375, 812, mode);
        expect(await bottom(page, "h1.page__title")).toBeLessThan(812);
        expect(await bottom(page, `${PAGE} .specimen__plate`)).toBeLessThan(812);
      });

      test(`18.28 at 375x812 the page is at most 8600px tall (${where})`, async ({ page }) => {
        await open(page, route, 375, 812, mode === "all open" ? "as opened" : mode);
        const height = await page.evaluate(() => document.documentElement.scrollHeight);
        expect(height).toBeLessThanOrEqual(8600);
      });

      for (const width of [375, 768, 1280]) {
        test(`18.29 scrollWidth is at most the viewport width at ${width} (${where})`, async ({
          page,
        }) => {
          await open(page, route, width, 812, mode);
          const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
          expect(scrollWidth).toBeLessThanOrEqual(width);
        });
      }

      for (const reduced of [false, true]) {
        test(`18.30 the computed transition-duration is 0s and animation-name is none on every element (${where}, reduced motion ${reduced})`, async ({
          page,
        }) => {
          await page.emulateMedia({ reducedMotion: reduced ? "reduce" : "no-preference" });
          await open(page, route, 1280, 800, mode);
          const offenders = await page.evaluate(() =>
            [
              ...document.querySelectorAll(
                `.page[data-screen='verdict'], .page[data-screen='verdict'] *`,
              ),
            ]
              .filter((el) => {
                const s = getComputedStyle(el);
                const durations = s.transitionDuration.split(",").map((v) => v.trim());
                return durations.some((v) => v !== "0s") || s.animationName !== "none";
              })
              .map((el) => `${el.tagName.toLowerCase()}.${String(el.getAttribute("class"))}`),
          );
          expect(offenders).toEqual([]);
        });
      }

      test(`18.32 no font size under 14px on the screen (${where})`, async ({ page }) => {
        await open(page, route, 1280, 800, mode);
        const small = await page.evaluate(() =>
          [
            ...document.querySelectorAll(
              `.page[data-screen='verdict'], .page[data-screen='verdict'] *`,
            ),
          ]
            .filter((el) =>
              [...el.childNodes].some(
                (n) => n.nodeType === Node.TEXT_NODE && (n.textContent ?? "").trim() !== "",
              ),
            )
            .map((el) => ({
              name: `${el.tagName.toLowerCase()}.${String(el.getAttribute("class"))}`,
              size: Number.parseFloat(getComputedStyle(el).fontSize),
            }))
            .filter((e) => e.size < 14),
        );
        expect(small).toEqual([]);
      });
    });
  }
}
