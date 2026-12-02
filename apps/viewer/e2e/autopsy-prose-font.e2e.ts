import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, type Page, test } from "@playwright/test";
import { installOriginGuard } from "./helpers/origin-guard.js";
import { NAMED_MUTANT_ID } from "./helpers/routes.js";

const ORIGIN = "http://127.0.0.1:4173";
const NARROW = { width: 375, height: 812 } as const;
const WIDE = { width: 1280, height: 800 } as const;
const SIZES = [WIDE, NARROW] as const;
const RUNS = ["before", "after"] as const;

const PLEX = "IBM Plex Sans";
const MONO = "JetBrains Mono";
const DISPLAY = "IM Fell English";

const SPECIMEN = ".page[data-screen='specimen']";

/** The table "Prose classes of the Autopsy": every one is weight 400. */
const PROSE: readonly string[] = [
  ".specimen__description",
  ".specimen__same-line-sentence",
  ".specimen__same-line-state",
  ".specimen__proof-opening",
  ".witness__note",
  ".specimen__claim-intro",
  ".specimen__test-name",
  ".specimen__claim-note",
  ".specimen__caught-sentence",
  ".specimen__kill-class-note",
  ".specimen__no-names",
  ".specimen__hidden-note",
];

/** No page of the two demo runs shows these (a bug with no test names, a list over 50 names): the style unit test guards them. */
const NOT_IN_DEMO: readonly string[] = [".specimen__no-names", ".specimen__hidden-note"];

const DISPLAY_ELEMENTS = ["h1.page__title", ".specimen__section h2", ".specimen__promise"] as const;
const MONO_ELEMENTS = [
  ".specimen__breadcrumb",
  ".specimen__where",
  ".specimen__caption",
  ".specimen__seal-text",
  ".specimen__failed-count",
  ".specimen__change-box",
  ".specimen__change-text",
  ".specimen__test-file",
  ".specimen__claim-ids",
  ".specimen__claim-sentence",
  ".specimen__same-line-text",
  ".specimen__test-code",
  ".specimen__test-kind",
  ".verdict__run-line",
] as const;

async function open(
  page: Page,
  run: (typeof RUNS)[number],
  size: { width: number; height: number },
  mutantId: string = NAMED_MUTANT_ID,
): Promise<void> {
  await page.setViewportSize(size);
  await page.goto(`/#/demo/${run}`);
  await expect(page.locator(".page[data-screen='verdict'] h1.page__title")).toBeVisible();
  await page.evaluate((id) => {
    window.location.hash = `#/mutant/${id}`;
  }, mutantId);
  await expect(page.locator(`${SPECIMEN} h1.page__title`)).toBeVisible();
  await page.waitForLoadState("networkidle");
}

function mutantIds(run: (typeof RUNS)[number]): string[] {
  const file = fileURLToPath(new URL(`../public/demo/${run}/verdict.json`, import.meta.url));
  const body: unknown = JSON.parse(readFileSync(file, "utf8"));
  const list = (body as { mutants?: { id: string }[] }).mutants ?? [];
  return list.map((m) => m.id);
}

/** The first family (quotes removed) and the weight, or undefined when the element is absent. */
type Face = { family: string; weight: string };

/** The faces of the first element of each selector, in one round trip. Absent elements are left out. */
function faces(page: Page, selectors: readonly string[]): Promise<Map<string, Face>> {
  return page
    .evaluate(
      ([root, list]) => {
        const out: [string, Face][] = [];
        for (const selector of list) {
          const el = document.querySelector(`${root} ${selector}`);
          if (el === null) continue;
          const style = getComputedStyle(el);
          const first = style.fontFamily.split(",")[0] ?? "";
          out.push([
            selector,
            { family: first.trim().replace(/["']/g, ""), weight: style.fontWeight },
          ]);
        }
        return out;
      },
      [SPECIMEN, selectors] as const,
    )
    .then((entries) => new Map(entries));
}

test("27.12 every prose class of the table has the computed first family IBM Plex Sans and weight 400, and the titles, code, numbers, labels and ids keep IM Fell English or JetBrains Mono", async ({
  page,
}) => {
  test.setTimeout(180_000);
  const foreign = installOriginGuard(page, ORIGIN);
  for (const size of SIZES) {
    const seen = new Set<string>();
    for (const run of RUNS) {
      const ids = [NAMED_MUTANT_ID, ...mutantIds(run)];
      await open(page, run, size);
      for (const [index, id] of ids.entries()) {
        if (seen.size === PROSE.length - NOT_IN_DEMO.length && index > 0) break;
        if (index > 0) {
          await page.evaluate((next) => {
            window.location.hash = `#/mutant/${next}`;
          }, id);
          await expect(
            page.locator(`${SPECIMEN} .specimen__breadcrumb li[aria-current='page']`),
          ).toHaveText(id);
        }
        const where = `${size.width} ${run} ${id}`;
        for (const [selector, found] of await faces(page, PROSE)) {
          seen.add(selector);
          expect(found, `${where} ${selector}`).toEqual({ family: PLEX, weight: "400" });
        }
        for (const [selector, found] of await faces(page, DISPLAY_ELEMENTS)) {
          expect(found.family, `${where} ${selector}`).toBe(DISPLAY);
        }
        for (const [selector, found] of await faces(page, MONO_ELEMENTS)) {
          expect(found.family, `${where} ${selector}`).toBe(MONO);
        }
      }
    }
    for (const selector of PROSE.filter((s) => !NOT_IN_DEMO.includes(s))) {
      expect(seen.has(selector), `${size.width} ${selector} is on a page of the demo`).toBe(true);
    }
  }
  expect(foreign).toEqual([]);
});

test("27.12 only latin-400 and latin-600 of IBM Plex Sans are requested and loaded, from the page origin", async ({
  context,
}) => {
  for (const run of RUNS) {
    for (const size of SIZES) {
      const page = await context.newPage();
      const foreign = installOriginGuard(page, ORIGIN);
      const requests: string[] = [];
      page.on("request", (request) => {
        if (/ibm-plex-sans/i.test(request.url())) requests.push(request.url());
      });
      await page.setViewportSize(size);
      await page.goto(`/#/demo/${run}`);
      await expect(page.locator(".page[data-screen='verdict'] h1.page__title")).toBeVisible();
      await page.evaluate((id) => {
        window.location.hash = `#/mutant/${id}`;
      }, NAMED_MUTANT_ID);
      await expect(page.locator(`${SPECIMEN} h1.page__title`)).toBeVisible();
      await page.waitForLoadState("networkidle");

      const where = `${run} ${size.width}`;
      expect(requests.length, where).toBe(2);
      expect(requests.filter((url) => /latin-400-.*\.woff2$/.test(url))).toHaveLength(1);
      expect(requests.filter((url) => /latin-600-.*\.woff2$/.test(url))).toHaveLength(1);
      for (const url of requests) expect(new URL(url).origin, where).toBe(ORIGIN);
      const faces = await page.evaluate(async () => {
        await document.fonts.ready;
        return Array.from(document.fonts)
          .filter((f) => f.family.replace(/["']/g, "") === "IBM Plex Sans")
          .map((f) => ({ weight: f.weight, status: f.status }))
          .sort((a, b) => a.weight.localeCompare(b.weight));
      });
      expect(faces, where).toEqual([
        { weight: "400", status: "loaded" },
        { weight: "600", status: "loaded" },
      ]);
      expect(foreign, where).toEqual([]);
      await page.close();
    }
  }
});

test("27.13 the computed font-variant-ligatures of the screen root is none", async ({ page }) => {
  for (const run of RUNS) {
    for (const size of SIZES) {
      await open(page, run, size);
      const root = await page
        .locator(SPECIMEN)
        .first()
        .evaluate((el) => getComputedStyle(el).fontVariantLigatures);
      expect(root, `${run} ${size.width}`).toBe("none");
    }
  }
});
