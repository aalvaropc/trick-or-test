import { expect, type Page, test } from "@playwright/test";
import { buildPrimeFixture, type PrimeExpected } from "./fixtures/prime-fixture.js";
import { installOriginGuard } from "./helpers/origin-guard.js";

const ORIGIN = "http://127.0.0.1:4173";
const STRAY_LIMIT = 60;

/** A number is one token: a dotted criterion id, a version and a date are each a single token. */
const NUMBER_TOKEN = /\d+(?:[.-]\d+)*/g;

/**
 * Where each number the Verdict and the Plain view may show comes from. The allow-list is built
 * only from the fixture and from these formulas, never from the page text.
 *
 * | Value shown                                   | Source                                      |
 * | --------------------------------------------- | ------------------------------------------- |
 * | Verdict title and headline counts             | formula 6.1, 13.6: surviving, killed, guarded, unguarded |
 * | Seal criterion ids, glyph of an Oathbreaker   | fixture criterion ids                       |
 * | Run-bar versions and date                     | fixture metadata (date part only)           |
 * | Who-killed group counts                       | formula 6.8, 6.15: the four groups          |
 * | "N more" strays                               | formula 6.11: max(0, strays - 60)           |
 * | Legend count per Species                      | formula 6.12                                |
 * | Plain state counts                            | formula 9.8: equal to the Verdict counts    |
 * | Plain file and line                           | fixture (removed as file:line strings)      |
 * | Plain criterion column                        | fixture criterion ids                       |
 * | "killed by N tests"                           | formula 15.9: N killing tests               |
 *
 * Values the screens do not show have no entry: the time of day, the commit, durations,
 * percentages (bar widths are `style` values), the seed and the test count. Requirement 13.9 lists
 * a test count in the run bar, but `runFacts` in `Verdict.tsx` shows none and the run metadata
 * holds no such field. If a later task makes one of these visible, add its source to this table in
 * the same commit; this test fails until it does.
 */
function buildAllowList(expected: PrimeExpected): Set<string> {
  const { counts } = expected;
  const allowed = new Set<string>();
  const add = (...values: (number | string)[]): void => {
    for (const value of values) allowed.add(String(value));
  };

  // Fixture: criterion ids, line numbers, metadata values.
  add(...expected.criterionIds, ...expected.lineNumbers, ...expected.metadataTokens);

  // 6.1 and 13.6: headline counts and the title.
  add(counts.survivingSpec, counts.killedSpec, counts.guarded, counts.unguarded);

  // 6.8 and 6.15: the four who-killed group counts and their sum.
  const groups = Object.values(expected.killClassCounts);
  add(
    ...groups,
    groups.reduce((sum, n) => sum + n, 0),
  );

  // 6.11: "N more" strays.
  add(Math.max(0, expected.strayCount - STRAY_LIMIT));

  // 6.12: legend count per Species.
  add(...Object.values(expected.speciesCounts));

  // 9.8: Plain state counts. Nothing in the fixture is in the dark, a ghost or not counted.
  add(
    counts.survivingSpec + counts.survivingMechanical,
    counts.killedSpec + counts.killedMechanical,
    0,
    0,
    0,
  );

  // 15.9: "killed by N tests".
  add(...expected.killingTestCounts);

  return allowed;
}

/** Numbers in `text` that the allow-list does not explain, after the fixture strings are removed. */
function findUnexplainedNumbers(
  text: string,
  digitStrings: readonly string[],
  allowed: ReadonlySet<string>,
): string[] {
  let rest = text;
  for (const s of [...digitStrings].sort((a, b) => b.length - a.length)) {
    rest = rest.split(s).join(" ");
  }
  return (rest.match(NUMBER_TOKEN) ?? []).filter((token) => !allowed.has(token));
}

// Visible text on purpose: hidden content (closed details, SVG titles) is not shown to the user.
// biome-ignore lint/performance/useDomNodeTextContent: the rule is about visible text, not textContent
const bodyText = (page: Page): Promise<string> => page.innerText("body");

/** Appends `value` as a text node, runs `read`, and removes the node. Never reloads the page. */
async function withInjectedNumber<T>(
  page: Page,
  value: string,
  read: () => Promise<T>,
): Promise<T> {
  await page.evaluate((v) => {
    const node = document.createTextNode(v);
    (window as unknown as { __probe?: Text }).__probe = node;
    document.body.appendChild(node);
  }, value);
  try {
    return await read();
  } finally {
    await page.evaluate(() => {
      const w = window as unknown as { __probe?: Text };
      w.__probe?.remove();
      delete w.__probe;
    });
  }
}

async function openRun(page: Page): Promise<void> {
  const { reportText, verdictText } = buildPrimeFixture();
  await page.goto("/#/");
  await page.getByTestId("file-input").setInputFiles([
    {
      name: "mutation-report.json",
      mimeType: "application/json",
      buffer: Buffer.from(reportText, "utf8"),
    },
    {
      name: "verdict.json",
      mimeType: "application/json",
      buffer: Buffer.from(verdictText, "utf8"),
    },
  ]);
  await expect(page).toHaveURL(/#\/verdict$/);
  await expect(page.locator("h1.page__title")).toBeVisible();
}

async function openPlain(page: Page): Promise<void> {
  // A hash change keeps the loaded Run; a reload would discard it.
  await page.evaluate(() => {
    window.location.hash = "#/plain";
  });
  await expect(page.locator("[data-screen='plain']")).toBeVisible();
}

/** Self-checks, then the real assertion on the visible text of the current screen. */
async function checkScreen(page: Page, screen: string): Promise<void> {
  const { expected } = buildPrimeFixture();
  const allowed = buildAllowList(expected);
  const check = async (): Promise<string[]> =>
    findUnexplainedNumbers(await bodyText(page), expected.digitStrings, allowed);

  // The allow-list must not explain the numbers used to prove the check can fail.
  expect(allowed.has("424242")).toBe(false);
  expect(allowed.has("8"), "the fixture must not use 8 as a count or a line").toBe(false);

  expect(await withInjectedNumber(page, "424242", check), `${screen}: self-check 424242`).toEqual([
    "424242",
  ]);
  expect(await withInjectedNumber(page, "8", check), `${screen}: self-check 8`).toEqual(["8"]);

  expect(await check(), `${screen}: numbers the spec does not explain`).toEqual([]);
}

test("16.10 the Verdict screen shows only numbers the fixture and the formulas explain (B3)", async ({
  page,
}) => {
  const foreign = installOriginGuard(page, ORIGIN);
  await openRun(page);

  const { expected } = buildPrimeFixture();
  // The fixture really has the prime counts that the check is built on.
  expect(expected.counts).toMatchObject({
    guarded: 7,
    unguarded: 3,
    skipped: 5,
    unattacked: 2,
    survivingMechanical: 11,
    killedMechanical: 13,
  });
  await expect(page.getByTestId("headline-surviving")).toHaveText(
    String(expected.counts.survivingSpec),
  );
  await expect(page.getByTestId("headline-killed")).toHaveText(String(expected.counts.killedSpec));
  await expect(page.getByTestId("headline-guarded")).toHaveText("7");
  await expect(page.getByTestId("headline-unguarded")).toHaveText("3");
  // The run bar shows the date part only.
  await expect(page.locator(".run-bar")).toContainText("date 2026-01-02");
  await expect(page.locator(".run-bar")).not.toContainText("03:04");

  await checkScreen(page, "#/verdict");
  expect(foreign).toEqual([]);
});

test("16.10 the Plain view shows only numbers the fixture and the formulas explain (B3)", async ({
  page,
}) => {
  const foreign = installOriginGuard(page, ORIGIN);
  await openRun(page);
  await openPlain(page);

  const { expected } = buildPrimeFixture();
  await expect(page.getByTestId("count-survivor")).toHaveText(
    String(expected.counts.survivingSpec + expected.counts.survivingMechanical),
  );
  await expect(page.getByTestId("count-killed")).toHaveText(
    String(expected.counts.killedSpec + expected.counts.killedMechanical),
  );

  await checkScreen(page, "#/plain");
  expect(foreign).toEqual([]);
});
