import { expect, type Page, test } from "@playwright/test";
import {
  buildPrimeVerdictFixture,
  type PrimeVerdictExpected,
} from "./fixtures/prime-verdict-extras.js";
import { installOriginGuard } from "./helpers/origin-guard.js";

const ORIGIN = "http://127.0.0.1:4173";
/** The limits of the strays block: squares per species and links per species. */
const SQUARE_LIMIT = 60;
const LINK_LIMIT = 6;

/** A number is one token: a dotted criterion id, a version and a date are each a single token. */
const NUMBER_TOKEN = /\d+(?:[.-]\d+)*/g;

/** 100 x detected / total rounded half up to one decimal, by integer arithmetic. */
function percent(detected: number, total: number): string {
  const tenths = Math.floor((2000 * detected + total) / (2 * total));
  return `${Math.floor(tenths / 10)}.${tenths % 10}`;
}

/**
 * Where each number the Verdict may show comes from. The allow-list is built only from the fixture
 * and from these formulas, never from the page text.
 *
 * | Value shown                                  | Source                                           |
 * | -------------------------------------------- | ------------------------------------------------ |
 * | Headline and Figures "planted bugs"          | killed and surviving spec mutants, and their sum |
 * | Figures "promises", legend, group counts     | count of each coverage status, and their sum     |
 * | Figures "StrykerJS score"                    | strykerCounts, and the percent formula           |
 * | Figures "tests", run line, Lead              | baselineTests: all, property, example            |
 * | Figures "caught in all" and its entries      | killed mutants and their kill classes            |
 * | Lead and Card note                           | unguarded promises, and unguarded minus one      |
 * | Card "N of M", requirement number            | killing tests of the shown mutant, tests, group  |
 * | Check band and heading                       | mutantCounts.spec: a, applied, proven, changing  |
 * | Claims heading and sentence                  | claimCounts: held + notHeld, held, x, y, f       |
 * | Claim ids                                    | criterion ids of the claims of baselineTests     |
 * | Strays heading, rows, "more" links           | counted strays; max(0, n - 60); max(0, n - 6)    |
 * | Twins sentence                               | strykerCounts.total and twinsMerged              |
 * | Run line                                     | date, hour and minute of the timestamp, 7 chars of the commit |
 * | Foot line                                    | tool versions and the seed                       |
 * | Id of each promise, line numbers             | fixture                                          |
 *
 * Never shown, so never allowed: the seconds of the timestamp and the commit after 7 characters.
 */
function buildAllowList(e: PrimeVerdictExpected): Set<string> {
  const allowed = new Set<string>();
  const add = (...values: (number | string)[]): void => {
    for (const value of values) allowed.add(String(value));
  };

  // Fixture: criterion ids, line numbers, versions and the date, claim ids, requirement numbers.
  add(...e.criterionIds, ...e.lineNumbers, ...e.metadataTokens);
  add(...e.claimCriterionIds, ...e.requirementNumbers);

  // Headline and Figures, planted bugs.
  const caught = e.counts.killedSpec;
  const gotThrough = e.counts.survivingSpec;
  add(caught, gotThrough, caught + gotThrough);

  // Figures, promises; the promises heading, the legend and the group counts.
  const { guarded, unguarded, skipped, unattacked } = e.counts;
  add(guarded, unguarded, skipped, unattacked, guarded + unguarded + skipped + unattacked);

  // Figures, StrykerJS score, and the twins sentence.
  add(e.stryker.detected, e.stryker.total, percent(e.stryker.detected, e.stryker.total));
  add(e.twinsMerged);

  // Figures, tests; the Lead; the run line.
  const tests = e.tests.properties + e.tests.examples;
  add(tests, e.tests.properties, e.tests.examples);

  // Figures, killed: planted bugs and strays, and the four kill classes.
  const classes = Object.values(e.killClassCounts);
  add(
    ...classes,
    classes.reduce((sum, n) => sum + n, 0),
  );

  // Lead and Card: the unguarded count and the note "N more unguarded promises".
  add(Math.max(0, unguarded - 1));
  // Card: "N of M tests failed".
  add(e.cardKillingCount);

  // Check band (Requirement 16.1 to 16.5).
  const s = e.specStatusCounts;
  const a =
    s.Killed +
    s.Survived +
    s.Timeout +
    s.Ghost +
    s.InvalidWitness +
    s.CompileError +
    s.NotApplicable;
  const applied = a - s.NotApplicable - s.CompileError;
  const proven = applied - s.InvalidWitness;
  const changing = proven - s.Ghost;
  add(a, applied, proven, changing);

  // Claims (Requirement 16.15 to 16.19).
  const c = e.claimCounts;
  add(c.held + c.notHeld, c.held, c.notHeld, c.notHeldOthersKilledAll, c.notHeldOthersDidNot);

  // Strays (Requirement 16.20 to 16.25): heading, rows, and what the limits leave out.
  add(
    e.strayRows.reduce((sum, row) => sum + row.total, 0),
    e.strayRows.reduce((sum, row) => sum + row.caught, 0),
  );
  for (const row of e.strayRows) {
    add(row.total, row.caught, row.through);
    add(Math.max(0, row.through - LINK_LIMIT), Math.max(0, row.total - SQUARE_LIMIT));
  }

  // Run line: the date, the hour and the minute of the timestamp, never the seconds.
  add(e.timestamp.slice(0, 10), e.timestamp.slice(11, 13), e.timestamp.slice(14, 16));

  // Foot line: the seed (the versions are in the fixture tokens).
  add(e.seed);
  return allowed;
}

/** Numbers in `text` that the allow-list does not explain, after the fixture strings are removed. */
function findUnexplainedNumbers(
  text: string,
  digitStrings: readonly string[],
  allowed: ReadonlySet<string>,
): string[] {
  let rest = text;
  for (const s of [...digitStrings].sort((x, y) => y.length - x.length)) {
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
  const { reportText, verdictText } = buildPrimeVerdictFixture();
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

/** The strings of the page that hold digits and are not numbers: the fixture's, and the commit. */
function digitStringsOf(e: PrimeVerdictExpected): string[] {
  return [...e.digitStrings, `commit ${e.commit.slice(0, 7)}`];
}

async function unexplained(page: Page): Promise<string[]> {
  const { expected } = buildPrimeVerdictFixture();
  return findUnexplainedNumbers(
    await bodyText(page),
    digitStringsOf(expected),
    buildAllowList(expected),
  );
}

test("20.7 the Verdict shows only numbers the fixture and the formulas of 14 to 16 explain", async ({
  page,
}) => {
  const foreign = installOriginGuard(page, ORIGIN);
  await openRun(page);
  const { expected } = buildPrimeVerdictFixture();

  // The fixture really holds the counts the check is built on.
  expect(expected.counts).toMatchObject({
    guarded: 7,
    unguarded: 3,
    skipped: 5,
    unattacked: 2,
    survivingMechanical: 11,
    killedMechanical: 13,
  });
  const caught = expected.counts.killedSpec;
  const through = expected.counts.survivingSpec;
  await expect(page.locator("h1.page__title")).toHaveText(
    `${caught} of ${caught + through} planted bugs caught. ${through} got through.`,
  );
  // The run line shows the hour and the minute, the 7 characters of the commit, and no more.
  const runLine = page.locator(".verdict__run-line");
  await expect(runLine).toContainText("2026-01-02, 05:53 UTC");
  await expect(runLine).toContainText("commit c0ffee1");
  await expect(runLine).not.toContainText("c0ffee1d");
  await expect(runLine).not.toContainText(":07");
  await expect(runLine).toContainText(
    `${expected.tests.properties + expected.tests.examples} tests`,
  );

  // Every block that carries numbers is on the page, so the check below reads them.
  const text = await bodyText(page);
  for (const part of [
    "All 17 promises of the spec",
    "60 of 132 planted bugs passed every check.",
    "73 claims checked. 43 held.",
    "24 strays, 13 caught",
    "StrykerJS counts 53: it made 29 of these changes twice.",
    "37 of 53",
    "69.8 %",
    "19 property, 31 example",
    "engine 1.2.3",
    "seed 47",
  ]) {
    expect(text, part).toContain(part);
  }

  const allowed = buildAllowList(expected);
  expect(allowed.has("07"), "the seconds are never allowed").toBe(false);
  expect(await unexplained(page), "numbers the spec does not explain").toEqual([]);
  expect(foreign).toEqual([]);
});

test("20.7 a decoy number 424242 injected into the page is flagged", async ({ page }) => {
  await openRun(page);
  const { expected } = buildPrimeVerdictFixture();
  expect(buildAllowList(expected).has("424242")).toBe(false);
  expect(await withInjectedNumber(page, "424242", () => unexplained(page))).toEqual(["424242"]);
});

test("20.7 a decoy number 8 is flagged", async ({ page }) => {
  await openRun(page);
  const { expected } = buildPrimeVerdictFixture();
  expect(buildAllowList(expected).has("8"), "the fixture must not use 8 as a count").toBe(false);
  expect(await withInjectedNumber(page, "8", () => unexplained(page))).toEqual(["8"]);
});
