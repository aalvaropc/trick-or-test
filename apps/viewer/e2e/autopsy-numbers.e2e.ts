import { expect, type Page, test } from "@playwright/test";
import {
  buildPrimeAutopsyFixture,
  type PrimeAutopsyExpected,
} from "./fixtures/prime-autopsy-extras.js";
import { installOriginGuard } from "./helpers/origin-guard.js";

const ORIGIN = "http://127.0.0.1:4173";

/** A number is one token: a dotted criterion id, a version and a date are each a single token. */
const NUMBER_TOKEN = /\d+(?:[.-]\d+)*/g;

/** The three pages the check reads: a planted bug that survived, one that was killed, a stray. */
type Kind = "survivor" | "killed" | "stray";

const range = (from: number, to: number): number[] =>
  Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => from + i);

/**
 * Where each number the Autopsy may show comes from. The allow-list is built only from the fixture
 * and from these formulas, never from the page text.
 *
 * | Value shown                              | Source                                                  |
 * | ---------------------------------------- | ------------------------------------------------------- |
 * | Headline "K tests failed"                | killing tests of the bug (22.5)                         |
 * | Plate "K of N tests failed"              | killing tests, baseline tests (23.4)                    |
 * | Breadcrumb, promise line, claim ids      | requirement numbers and criterion ids of the fixture    |
 * | Headline of a stray, "line L"            | line of the bug (22.6, 24.3)                            |
 * | Change box line numbers                  | L, the 6 lines before it and the 1 line after (24.4)    |
 * | Same-line strays "N changes"             | strays of the Run on the line of the bug (24.9)         |
 * | The proof: the call and the answers      | the witness of the fixture (25)                         |
 * | Claim tests heading "N tests"            | baseline tests with a claim on the criterion (26.1)     |
 * | "N other tests caught the bug"           | killing tests minus the test itself (26.4)              |
 * | Caught-by sentence "K of the N tests"    | killing tests, baseline tests (26.5)                    |
 * | Caught-by groups "K of its M tests"      | shown killing tests and baseline tests of a file (26.6) |
 * | "R more tests are not shown"             | names beyond the limit of 50 (26.6, 26.9)               |
 * | Run line                                 | date, hour and minute of the timestamp (22.9)           |
 * | Bar                                      | tool versions of the fixture                            |
 *
 * Never shown, so never allowed: the seconds of the timestamp and the commit after 7 characters.
 */
function buildAllowList(e: PrimeAutopsyExpected, kind: Kind): Set<string> {
  const allowed = new Set<string>();
  const add = (...values: (number | string)[]): void => {
    for (const value of values) allowed.add(String(value));
  };

  // Fixture: criterion ids, requirement numbers of the breadcrumb, versions and the date.
  add(...e.criterionIds, ...e.requirementNumbers, ...e.claimCriterionIds, ...e.metadataTokens);
  // Run line: the date, the hour and the minute of the timestamp, never the seconds.
  add(e.timestamp.slice(0, 10), e.timestamp.slice(11, 13), e.timestamp.slice(14, 16));

  const bug = kind === "survivor" ? e.survivor : kind === "killed" ? e.killed : e.stray;
  // The line of the bug and the Change box: 6 lines before and 1 after, inside the source.
  add(bug.line);
  add(
    ...range(Math.max(1, bug.line - e.contextBefore), bug.line - 1),
    ...range(bug.line + 1, Math.min(e.sourceLines, bug.line + e.contextAfter)),
  );

  // Headline and plate: K killing tests of N baseline tests.
  const k = kind === "killed" ? e.killingCount : 0;
  add(k, e.baselineTotal);

  if (kind === "survivor") {
    // Same-line strays, the proof, the claim tests and the names that ran the code.
    add(e.sameLineStrays);
    add(...e.survivorWitnessNumbers);
    add(e.claimingTests[e.survivor.criterion] ?? 0);
    add(Math.max(0, e.coveredByTotal - e.coveredByLimit));
  }

  if (kind === "killed") {
    // The strayless sentence holds no number. The proof and the claim tests:
    add(...e.killedWitnessNumbers);
    add(e.claimingTests[e.killed.criterion] ?? 0);
    // "N other tests caught the bug": the killing tests without the claiming test itself.
    add(e.killingCount - 1);
    // What caught it: the groups of the 50 names shown, then the names left out.
    const shown: string[] = [];
    for (const row of e.baselineFiles) {
      for (let i = 0; i < row.tests; i += 1) shown.push(row.file);
    }
    const names = shown.slice(0, e.coveredByLimit);
    for (const row of e.baselineFiles) {
      const inGroup = names.filter((file) => file === row.file).length;
      if (inGroup > 0) add(inGroup, row.tests);
    }
    add(Math.max(0, e.killingCount - e.coveredByLimit));
  }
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

const idOf = (e: PrimeAutopsyExpected, kind: Kind): string =>
  kind === "survivor" ? e.survivor.id : kind === "killed" ? e.killed.id : e.stray.id;

async function openBug(page: Page, kind: Kind): Promise<void> {
  const { reportText, verdictText, expected } = buildPrimeAutopsyFixture();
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
  await expect(page.locator(".page[data-screen='verdict'] h1.page__title")).toBeVisible();
  // A hash change keeps the loaded Run; a reload would discard it.
  await page.evaluate(
    (id) => {
      window.location.hash = `#/mutant/${id}`;
    },
    idOf(expected, kind),
  );
  await expect(page.locator(".page[data-screen='specimen'] h1.page__title")).toBeVisible();
}

/** The strings of the page that hold digits and are not numbers: the fixture's, and the commit. */
function digitStringsOf(e: PrimeAutopsyExpected): string[] {
  return [...e.digitStrings, `commit ${e.commit.slice(0, 7)}`];
}

async function unexplained(page: Page, kind: Kind): Promise<string[]> {
  const { expected } = buildPrimeAutopsyFixture();
  return findUnexplainedNumbers(
    await bodyText(page),
    digitStringsOf(expected),
    buildAllowList(expected, kind),
  );
}

test("28.2 the Autopsy shows only numbers the fixture and the formulas of 22 to 26 explain", async ({
  page,
}) => {
  const foreign = installOriginGuard(page, ORIGIN);
  const { expected } = buildPrimeAutopsyFixture();

  // The fixture really holds the counts the check is built on.
  expect(expected.baselineTotal).toBe(53);
  expect(expected.killingCount).toBe(53);
  expect(expected.sameLineStrays).toBe(2);

  const claimsOnSurvivor = expected.claimingTests[expected.survivor.criterion] ?? 0;
  const claimsOnKilled = expected.claimingTests[expected.killed.criterion] ?? 0;
  expect(claimsOnSurvivor, "the survivor needs claiming tests").toBeGreaterThan(1);
  expect(claimsOnKilled, "the killed bug needs claiming tests").toBeGreaterThan(1);

  const parts: Record<Kind, string[]> = {
    survivor: [
      "No test failed.",
      "0 of 53 tests failed",
      "StrykerJS made 2 changes on this line in this run.",
      "11 more tests are not shown.",
      `${claimsOnSurvivor} tests have a note that names promise ${expected.survivor.criterion}.`,
    ],
    killed: [
      "53 tests failed.",
      "53 of 53 tests failed",
      "53 of the 53 tests failed with the bug in place.",
      "19 of its 19 tests",
      "31 of its 31 tests",
      "3 more tests are not shown.",
      `${claimsOnKilled} tests have a note that names promise ${expected.killed.criterion}.`,
    ],
    stray: [`Line ${expected.stray.line} of`, "No test failed.", "0 of 53 tests failed"],
  };

  for (const kind of ["survivor", "killed", "stray"] as const) {
    await openBug(page, kind);
    const text = await bodyText(page);
    for (const part of parts[kind]) expect(text, `${kind}: ${part}`).toContain(part);
    // The run line shows the hour and the minute, the 7 characters of the commit, and no more.
    const runLine = page.locator(".verdict__run-line");
    await expect(runLine).toContainText("2026-01-02, 05:53 UTC");
    await expect(runLine).toContainText("commit c0ffee1");
    await expect(runLine).not.toContainText("c0ffee1d");
    await expect(runLine).not.toContainText(":07");
    expect(buildAllowList(expected, kind).has("07"), "the seconds are never allowed").toBe(false);
    expect(await unexplained(page, kind), `${kind}: numbers the spec does not explain`).toEqual([]);
  }
  expect(foreign).toEqual([]);
});

test("28.2 a decoy number 424242 injected into the page is flagged", async ({ page }) => {
  await openBug(page, "survivor");
  const { expected } = buildPrimeAutopsyFixture();
  expect(buildAllowList(expected, "survivor").has("424242")).toBe(false);
  expect(await withInjectedNumber(page, "424242", () => unexplained(page, "survivor"))).toEqual([
    "424242",
  ]);
});

test("28.2 a decoy number 8 is flagged", async ({ page }) => {
  // The Change box of the killed bug shows the lines 7 to 12, so 8 is a decoy on the other pages.
  await openBug(page, "survivor");
  const { expected } = buildPrimeAutopsyFixture();
  for (const kind of ["survivor", "stray"] as const) {
    expect(buildAllowList(expected, kind).has("8"), "the fixture must not use 8").toBe(false);
  }
  expect(await withInjectedNumber(page, "8", () => unexplained(page, "survivor"))).toEqual(["8"]);
});
