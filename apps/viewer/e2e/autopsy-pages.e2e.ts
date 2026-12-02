import { readFileSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import { NAMED_MUTANT_ID } from "./helpers/routes.js";

const RUNS = ["before", "after"] as const;
type RunName = (typeof RUNS)[number];

const SPECIMEN = ".page[data-screen='specimen']";

interface VerdictMutant {
  readonly id: string;
  readonly status: string;
  readonly killingTests: readonly string[];
}

const readDemo = (run: RunName, file: string): string =>
  readFileSync(new URL(`../public/demo/${run}/${file}`, import.meta.url), "utf8");

function verdictMutants(run: RunName): VerdictMutant[] {
  const body = JSON.parse(readDemo(run, "verdict.json")) as { mutants?: unknown };
  if (!Array.isArray(body.mutants)) throw new Error(`demo/${run}/verdict.json: no mutants list`);
  return (body.mutants as VerdictMutant[]).map((m) => ({
    id: m.id,
    status: m.status,
    killingTests: m.killingTests ?? [],
  }));
}

/** A planted bug is a Mutant that carries a criterion id: the id starts with "oath-". */
const isPlanted = (m: VerdictMutant): boolean => m.id.startsWith("oath-");

function pick(run: RunName, planted: boolean, status: string): string | undefined {
  return verdictMutants(run).find((m) => isPlanted(m) === planted && m.status === status)?.id;
}

/** The planted bug that survived in `before` and was killed in `after`. */
function starId(): string {
  const survivors = new Set(
    verdictMutants("before")
      .filter((m) => isPlanted(m) && m.status === "Survived")
      .map((m) => m.id),
  );
  const stars = verdictMutants("after").filter((m) => survivors.has(m.id) && m.status === "Killed");
  const star = stars[0];
  if (stars.length !== 1 || star === undefined) {
    throw new Error(`demo files: expected one Star, found ${stars.length}`);
  }
  return star.id;
}

/** The Bug whose page lists the longest test name among the first 50 names it shows. */
function longestNamePage(run: RunName): string {
  let best: { id: string; length: number } | undefined;
  for (const m of verdictMutants(run)) {
    for (const name of m.killingTests.slice(0, 50)) {
      if (best === undefined || name.length > best.length) best = { id: m.id, length: name.length };
    }
  }
  if (best === undefined) throw new Error(`demo/${run}: no killing test name`);
  return best.id;
}

async function openRun(page: Page, run: RunName, width: number, height: number): Promise<void> {
  await page.setViewportSize({ width, height });
  await page.goto(`/#/demo/${run}`);
  await expect(page.locator(".page[data-screen='verdict'] h1.page__title")).toBeVisible();
  await page.waitForLoadState("networkidle");
}

async function openBug(
  page: Page,
  run: RunName,
  id: string,
  width: number,
  height: number,
): Promise<void> {
  await openRun(page, run, width, height);
  await page.evaluate((hashId) => {
    window.location.hash = `#/mutant/${hashId}`;
  }, id);
  await expect(page.locator(`${SPECIMEN} h1.page__title`)).toBeVisible();
  await expect(page.locator(`${SPECIMEN} .specimen__section`).first()).toBeVisible();
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => window.scrollTo(0, 0));
}

function bottom(page: Page, selector: string): Promise<number> {
  return page
    .locator(`${SPECIMEN} ${selector}`)
    .first()
    .evaluate((el) => el.getBoundingClientRect().bottom + window.scrollY);
}

const pageHeight = (page: Page): Promise<number> =>
  page.evaluate(() => document.documentElement.scrollHeight);
const pageWidth = (page: Page): Promise<number> =>
  page.evaluate(() => document.documentElement.scrollWidth);

test("the demo files give every kind of page the checks need", () => {
  for (const run of RUNS) {
    expect(pick(run, true, "Killed"), `${run}: planted killed`).toBeDefined();
    expect(pick(run, false, "Survived"), `${run}: stray survived`).toBeDefined();
    expect(pick(run, false, "Killed"), `${run}: stray killed`).toBeDefined();
  }
  expect(pick("before", true, "Survived"), "before: planted survived").toBeDefined();
  expect(starId()).toBe(NAMED_MUTANT_ID);
});

for (const run of RUNS) {
  test(`27.7 at 1280x800 the bottom edges of the h1, of the whole plate with its caption and of the section The promise are above 800px for the planted bug of the demo in both runs (${run})`, async ({
    page,
  }) => {
    await openBug(page, run, NAMED_MUTANT_ID, 1280, 800);
    expect(await bottom(page, "h1.page__title"), "h1").toBeLessThan(800);
    expect(await bottom(page, ".specimen__plate"), "plate").toBeLessThan(800);
    expect(await bottom(page, ".specimen__plate .specimen__caption"), "caption").toBeLessThan(800);
    expect(
      await bottom(page, ".specimen__section:has(#specimen-promise)"),
      "section The promise",
    ).toBeLessThan(800);
  });

  test(`27.8 at 375x812 the bottom edges of the h1 and of the whole creature frame are above 812px in both runs (${run})`, async ({
    page,
  }) => {
    await openBug(page, run, NAMED_MUTANT_ID, 375, 812);
    expect(await bottom(page, "h1.page__title"), "h1").toBeLessThan(812);
    expect(await bottom(page, ".specimen__creature"), "creature frame").toBeLessThan(812);
  });

  test(`27.10 the page of the Star is at most 2600px tall at 1280x800 and at most 5200px at 375x812 in both runs (${run})`, async ({
    page,
  }) => {
    await openBug(page, run, starId(), 1280, 800);
    expect(await pageHeight(page), "1280x800").toBeLessThanOrEqual(2600);
    await openBug(page, run, starId(), 375, 812);
    expect(await pageHeight(page), "375x812").toBeLessThanOrEqual(5200);
  });

  test(`27.11 scrollWidth is at most the viewport width at 375, 768 and 1280 for a planted bug that survived, a planted bug that was killed, a stray that survived, a stray that was killed and the page that lists the longest test name of the demo (${run})`, async ({
    page,
  }) => {
    const pages: { name: string; id: string }[] = [
      { name: "planted killed", id: pick(run, true, "Killed") ?? "" },
      { name: "stray survived", id: pick(run, false, "Survived") ?? "" },
      { name: "stray killed", id: pick(run, false, "Killed") ?? "" },
      { name: "longest test name", id: longestNamePage(run) },
    ];
    // The planted survivor exists only in the run `before`, where the Star has not been caught yet.
    const plantedSurvivor = pick(run, true, "Survived");
    if (plantedSurvivor !== undefined) {
      pages.push({ name: "planted survived", id: plantedSurvivor });
    } else {
      expect(run).toBe("after");
    }
    for (const width of [375, 768, 1280]) {
      for (const p of pages) {
        expect(p.id, `${run}: ${p.name}`).not.toBe("");
        await openBug(page, run, p.id, width, 812);
        expect(await pageWidth(page), `${run} ${p.name} at ${width}`).toBeLessThanOrEqual(width);
      }
    }
  });

  for (const reduced of [false, true]) {
    test(`27.13 the computed transition-duration is 0s and animation-name is none on every element, with and without reduced motion (${run}, reduced motion ${reduced})`, async ({
      page,
    }) => {
      await page.emulateMedia({ reducedMotion: reduced ? "reduce" : "no-preference" });
      const ids = [
        NAMED_MUTANT_ID,
        pick(run, false, "Survived") ?? "",
        pick(run, false, "Killed") ?? "",
      ];
      for (const id of ids) {
        expect(id).not.toBe("");
        await openBug(page, run, id, 1280, 800);
        const offenders = await page.evaluate(
          ([screen]) =>
            [...document.querySelectorAll(`${screen}, ${screen} *`)]
              .filter((el) => {
                const s = getComputedStyle(el);
                const durations = s.transitionDuration.split(",").map((v) => v.trim());
                return durations.some((v) => v !== "0s") || s.animationName !== "none";
              })
              .map((el) => `${el.tagName.toLowerCase()}.${String(el.getAttribute("class"))}`),
          [SPECIMEN],
        );
        expect(offenders, `${run} ${id}`).toEqual([]);
      }
    });
  }

  test(`27.14 no font size under 14px on the screen (${run})`, async ({ page }) => {
    const ids = [
      NAMED_MUTANT_ID,
      pick(run, false, "Survived") ?? "",
      pick(run, false, "Killed") ?? "",
    ];
    for (const id of ids) {
      expect(id).not.toBe("");
      for (const [width, height] of [
        [1280, 800],
        [375, 812],
      ] as const) {
        await openBug(page, run, id, width, height);
        const small = await page.evaluate(
          ([screen]) =>
            [...document.querySelectorAll(`${screen}, ${screen} *`)]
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
          [SPECIMEN],
        );
        expect(small, `${run} ${id} at ${width}`).toEqual([]);
      }
    }
  });
}

test("23.1 a not-counted bug shows no creature frame", async ({ page }) => {
  // Rewrite one stray of the demo as a CompileError, which no count includes, and load the files.
  const stray = pick("before", false, "Killed");
  expect(stray).toBeDefined();
  const report = JSON.parse(readDemo("before", "mutation-report.json")) as {
    files: Record<string, { mutants: { id: string; status: string }[] }>;
  };
  for (const file of Object.values(report.files)) {
    for (const m of file.mutants) if (m.id === stray) m.status = "CompileError";
  }
  const verdict = JSON.parse(readDemo("before", "verdict.json")) as {
    mutants: { id: string }[];
  };
  verdict.mutants = verdict.mutants.filter((m) => m.id !== stray);

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/#/");
  await page.getByTestId("file-input").setInputFiles([
    {
      name: "mutation-report.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(report), "utf8"),
    },
    {
      name: "verdict.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(verdict), "utf8"),
    },
  ]);
  await expect(page).toHaveURL(/#\/verdict$/);
  await page.evaluate((id) => {
    window.location.hash = `#/mutant/${id}`;
  }, stray ?? "");
  await expect(page.locator(`${SPECIMEN} h1.page__title`)).toContainText("It is not counted.");
  await expect(page.locator(`${SPECIMEN} .specimen__plate svg`)).toHaveCount(0);
  // No frame is drawn: an empty frame box, if it is in the DOM, takes no room.
  const frames = page.locator(`${SPECIMEN} .specimen__creature`);
  for (let i = 0; i < (await frames.count()); i++) {
    expect(await frames.nth(i).boundingBox(), "creature frame box").toBeNull();
  }
});
