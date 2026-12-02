import { expect, type Page, test } from "@playwright/test";
import {
  buildPrimeVerdictFixture,
  type PrimeVerdictExpected,
} from "./fixtures/prime-verdict-extras.js";
import { installOriginGuard } from "./helpers/origin-guard.js";

const ORIGIN = "http://127.0.0.1:4173";

/** A number is one token: a dotted criterion id, a version and a date are each a single token. */
const NUMBER_TOKEN = /\d+(?:[.-]\d+)*/g;

/**
 * Where each number the Plain view may show comes from. The allow-list is built only from the
 * fixture and from these formulas, never from the page text.
 *
 * | Value shown                    | Source                                                  |
 * | ------------------------------ | ------------------------------------------------------- |
 * | Criterion column               | fixture criterion ids                                   |
 * | File and line column           | fixture line numbers (file:line strings are removed)    |
 * | Run-bar versions and date      | fixture metadata, date part only                        |
 * | State counts                   | surviving and killed mutants of both kinds, and three 0 |
 * | "killed by N tests"            | N killing tests of a killed mutant                      |
 *
 * The time of day is never allowed here: the Plain view shows none. The seed, the test count and
 * the commit are not shown either, so they have no entry.
 */
function buildAllowList(e: PrimeVerdictExpected): Set<string> {
  const { counts } = e;
  const allowed = new Set<string>();
  const add = (...values: (number | string)[]): void => {
    for (const value of values) allowed.add(String(value));
  };
  add(...e.criterionIds, ...e.lineNumbers, ...e.metadataTokens);
  // State counts: survived, killed, and the three states the fixture does not have.
  add(
    counts.survivingSpec + counts.survivingMechanical,
    counts.killedSpec + counts.killedMechanical,
    0,
  );
  // "killed by N tests".
  add(...e.killingTestCounts);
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

async function openPlain(page: Page): Promise<void> {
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
  // A hash change keeps the loaded Run; a reload would discard it.
  await page.evaluate(() => {
    window.location.hash = "#/plain";
  });
  await expect(page.locator("[data-screen='plain']")).toBeVisible();
}

async function unexplained(page: Page): Promise<string[]> {
  const { expected } = buildPrimeVerdictFixture();
  return findUnexplainedNumbers(
    await bodyText(page),
    expected.digitStrings,
    buildAllowList(expected),
  );
}

test("20.7 the Plain view shows only numbers the fixture and the formulas explain", async ({
  page,
}) => {
  const foreign = installOriginGuard(page, ORIGIN);
  await openPlain(page);
  const { expected } = buildPrimeVerdictFixture();
  await expect(page.getByTestId("count-survivor")).toHaveText(
    String(expected.counts.survivingSpec + expected.counts.survivingMechanical),
  );
  await expect(page.getByTestId("count-killed")).toHaveText(
    String(expected.counts.killedSpec + expected.counts.killedMechanical),
  );
  // The time of day is in the fixture and is never allowed or shown here.
  const allowed = buildAllowList(expected);
  expect(allowed.has(expected.timestamp.slice(11, 13))).toBe(false);
  expect(allowed.has(expected.timestamp.slice(14, 16))).toBe(false);
  expect(await bodyText(page)).not.toContain("05:53");
  expect(await unexplained(page), "numbers the spec does not explain").toEqual([]);
  expect(foreign).toEqual([]);
});

test("20.7 a decoy number 424242 injected into the page is flagged", async ({ page }) => {
  await openPlain(page);
  const { expected } = buildPrimeVerdictFixture();
  expect(buildAllowList(expected).has("424242")).toBe(false);
  expect(await withInjectedNumber(page, "424242", () => unexplained(page))).toEqual(["424242"]);
});

test("20.7 a decoy number 8 is flagged", async ({ page }) => {
  await openPlain(page);
  const { expected } = buildPrimeVerdictFixture();
  expect(buildAllowList(expected).has("8"), "the fixture must not use 8 as a count or a line").toBe(
    false,
  );
  expect(await withInjectedNumber(page, "8", () => unexplained(page))).toEqual(["8"]);
});
