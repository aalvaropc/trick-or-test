import { readFileSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import { installOriginGuard } from "./helpers/origin-guard.js";

const ORIGIN = "http://127.0.0.1:4173";
const COMMIT_PREFIX_LENGTH = 7;

/** A number is one token: a dotted criterion id and a date are each a single token. */
const NUMBER_TOKEN = /\d+(?:[.-]\d+)*/g;

type Json = unknown;
type Obj = Record<string, Json>;

const readJson = (relative: string): Json =>
  JSON.parse(readFileSync(new URL(relative, import.meta.url), "utf8")) as Json;

const obj = (value: Json, where: string): Obj => {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error(`${where}: expected an object`);
  }
  return value as Obj;
};

const list = (value: Json, where: string): Json[] => {
  if (!Array.isArray(value)) throw new Error(`${where}: expected a list`);
  return value as Json[];
};

const num = (value: Json, where: string): number => {
  if (typeof value !== "number") throw new Error(`${where}: expected a number`);
  return value;
};

const str = (value: Json, where: string): string => {
  if (typeof value !== "string") throw new Error(`${where}: expected a string`);
  return value;
};

/** Every number token of `text`. */
const tokensOf = (text: string): string[] => text.match(NUMBER_TOKEN) ?? [];

/** Every number token of every string and number found anywhere in `value`. */
function tokensIn(value: Json): string[] {
  if (typeof value === "number") return tokensOf(String(Math.abs(value)));
  if (typeof value === "string") return tokensOf(value);
  if (Array.isArray(value)) return value.flatMap(tokensIn);
  if (typeof value === "object" && value !== null) {
    return Object.values(value as Obj).flatMap(tokensIn);
  }
  return [];
}

type DemoRun = { verdict: Obj; report: Obj };

const loadRun = (name: "before" | "after"): DemoRun => ({
  verdict: obj(readJson(`../public/demo/${name}/verdict.json`), `${name}/verdict.json`),
  report: obj(
    readJson(`../public/demo/${name}/mutation-report.json`),
    `${name}/mutation-report.json`,
  ),
});

const testIds = (run: DemoRun): string[] =>
  list(run.verdict.baselineTests, "baselineTests").map((t) =>
    str(obj(t, "baselineTests entry").id, "baselineTests.id"),
  );

const guardedCount = (run: DemoRun): number =>
  list(run.verdict.coverage, "coverage").filter(
    (c) => obj(c, "coverage entry").status === "guarded",
  ).length;

type Expected = {
  allowed: Set<string>;
  /** Strings removed from the page text before the scan: they hold digits that are not numbers. */
  digitStrings: string[];
};

/**
 * Where each number the Landing may show comes from. The allow-list is built only from the two
 * committed Demo_Runs, the Story_File and these formulas, never from the page text.
 *
 * | Value shown                                    | Source                                          |
 * | ---------------------------------------------- | ----------------------------------------------- |
 * | Headline, Step lines, tests label (N)          | 2.1, 3.2, 3.15: baseline tests of before        |
 * | New tests (M), killed (K)                      | 3.2, 3.4: after tests absent from before; killing tests of the Star |
 * | Promises guarded A and B, promise count P      | 3.2, 6.8: guarded criteria of each run; coverage list |
 * | Step toggle numbers                            | the labels "1 · Broken", "2 · Unnoticed", "3 · Caught" |
 * | Criterion ids, requirement numbers             | coverage list of each run, Star criterion       |
 * | Star location, promise text, source line       | the before report and the before Verdict_File   |
 * | Score "D of T"                                 | 6.5: strykerCounts of each run                  |
 * | Line fact X, Y                                 | 6.11: changes on the Star line in the before report |
 * | Claim facts                                    | 6.12: claimCounts of the before run             |
 * | Witness values                                 | the witness of the Star in the before run       |
 * | Link line numbers and line texts               | the Story_File                                  |
 * | Commit prefix of the footer and of the story   | before metadata and Story_File                  |
 */
function buildExpected(): Expected {
  const before = loadRun("before");
  const after = loadRun("after");
  const story = obj(readJson("../data/story.json"), "story.json");

  const allowed = new Set<string>();
  const digitStrings: string[] = [];
  const add = (...values: (number | string)[]): void => {
    for (const value of values) allowed.add(String(value));
  };

  // The Star: the one mutant that survives in before and is killed in after (1.1).
  const afterById = new Map(
    list(after.verdict.mutants, "after mutants").map((m) => {
      const entry = obj(m, "after mutants entry");
      return [str(entry.id, "after mutants.id"), entry] as const;
    }),
  );
  const stars = list(before.verdict.mutants, "before mutants")
    .map((m) => obj(m, "before mutants entry"))
    .filter((m) => {
      const later = afterById.get(str(m.id, "before mutants.id"));
      return (
        m.status === "Survived" &&
        typeof m.requirement === "string" &&
        later !== undefined &&
        (later.status === "Killed" || later.status === "Timeout")
      );
    });
  if (stars.length !== 1) throw new Error(`expected exactly one Star, found ${stars.length}`);
  const star = stars[0] as Obj;
  const starId = str(star.id, "Star id");
  const criterionId = str(star.requirement, "Star requirement");
  const killing = new Set(
    list(afterById.get(starId)?.killingTests, "Star killingTests").map((t) =>
      str(t, "killingTests entry"),
    ),
  );

  // 2.1, 3.2, 3.4, 3.15: N, M, K, A, B and the Step toggle numbers.
  const beforeIds = testIds(before);
  const newIds = testIds(after).filter((id) => !beforeIds.includes(id));
  add(beforeIds.length, newIds.length, newIds.filter((id) => killing.has(id)).length);
  add(guardedCount(before), guardedCount(after), 1, 2, 3);

  // 6.8: P, the criterion ids of both runs, and their requirement numbers (6.3).
  const coverage = [...list(before.verdict.coverage, "before coverage")];
  add(coverage.length);
  for (const run of [before, after]) {
    for (const entry of list(run.verdict.coverage, "coverage")) {
      const id = str(obj(entry, "coverage entry").criterion, "coverage.criterion");
      add(id, ...tokensOf(id.split(".")[0] ?? ""));
    }
  }
  add(criterionId);

  // The Star location and the text around it, from the before report (3.5, 3.14, 6.11).
  const file = Object.entries(obj(before.report.files, "before report files")).find(([, f]) =>
    list(obj(f, "file").mutants, "file mutants").some((m) => obj(m, "mutant").id === starId),
  );
  if (file === undefined) throw new Error("the Star is not in the before report");
  const [starFile, starFileEntry] = file;
  const fileEntry = obj(starFileEntry, starFile);
  const starMutant = obj(
    list(fileEntry.mutants, "file mutants").find((m) => obj(m, "mutant").id === starId),
    "Star mutant",
  );
  const location = obj(starMutant.location, "Star location");
  const line = num(obj(location.start, "Star location.start").line, "Star line");
  add(line);
  const sourceLine = str(fileEntry.source, `${starFile} source`).split(/\r?\n/)[line - 1] ?? "";
  const requirementNumber = Number.parseInt(criterionId.split(".")[0] ?? "", 10);
  const requirement = list(before.verdict.requirements, "requirements")
    .map((r) => obj(r, "requirements entry"))
    .find((r) => r.requirement === requirementNumber);
  const criterion = coverage
    .map((c) => obj(c, "coverage entry"))
    .find((c) => c.criterion === criterionId);
  add(
    ...tokensOf(sourceLine),
    ...tokensOf(starFile),
    ...tokensOf(String(starMutant.original ?? "")),
    ...tokensOf(String(starMutant.replacement ?? "")),
    ...tokensOf(String(requirement?.title ?? "")),
    ...tokensOf(String(criterion?.text ?? "")),
  );

  // 6.11: X changes on the Star line, Y of them caught, and their replacements.
  const onLine = list(fileEntry.mutants, "file mutants")
    .map((m) => obj(m, "mutant"))
    .filter((m) => {
      const where = obj(m.location, "mutant location");
      return (
        m.requirement === undefined &&
        m.species !== "Oathbreaker" &&
        obj(where.start, "start").line === line &&
        obj(where.end, "end").line === line
      );
    });
  add(onLine.length, onLine.filter((m) => m.status === "Killed" || m.status === "Timeout").length);
  for (const m of onLine) add(...tokensOf(String(m.replacement ?? "")));

  // 6.5: "D of T" in each run.
  for (const run of [before, after]) {
    const counts = obj(run.verdict.strykerCounts, "strykerCounts");
    add(num(counts.detected, "detected"), num(counts.total, "total"));
  }

  // 6.12: claims checked, held, and the three sentences.
  const claims = obj(before.verdict.claimCounts, "claimCounts");
  const held = num(claims.held, "held");
  const notHeld = num(claims.notHeld, "notHeld");
  add(
    held + notHeld,
    held,
    notHeld,
    num(claims.notHeldOthersKilledAll, "notHeldOthersKilledAll"),
    num(claims.notHeldOthersDidNot, "notHeldOthersDidNot"),
    1,
  );

  // The witness of the Star: the input and both answers (5.1, 5.2) and the story holes (7.4).
  add(...tokensIn(obj(before.verdict.witnesses, "witnesses")[starId]));

  // The Story_File: link line numbers, line texts and the commit prefix (7.5, 7.9).
  const entry = obj(story[starId], `story.json entry ${starId}`);
  const walk = (value: Json): void => {
    if (Array.isArray(value)) return void value.forEach(walk);
    if (typeof value !== "object" || value === null) return;
    const record = value as Obj;
    if (typeof record.line === "number") add(record.line);
    if (typeof record.lineText === "string") {
      add(...tokensOf(record.lineText));
      digitStrings.push(record.lineText);
    }
    if (typeof record.commit === "string") digitStrings.push(record.commit.slice(0, 7));
    Object.values(record).forEach(walk);
  };
  walk(entry);

  // 3.10: the first 7 characters of the commit of the before run.
  const commit = str(obj(before.verdict.metadata, "metadata").gitCommit, "metadata.gitCommit");
  digitStrings.push(commit.slice(0, COMMIT_PREFIX_LENGTH));

  return { allowed, digitStrings };
}

/** Numbers in `text` that the allow-list does not explain, after the digit strings are removed. */
function findUnexplainedNumbers(
  text: string,
  digitStrings: readonly string[],
  allowed: ReadonlySet<string>,
): string[] {
  let rest = text;
  for (const s of [...digitStrings].sort((a, b) => b.length - a.length)) {
    rest = rest.split(s).join(" ");
  }
  return tokensOf(rest).filter((token) => !allowed.has(token));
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

const STEPS = ["Broken", "Unnoticed", "Caught"] as const;

test("1.3 the Landing shows only numbers the Demo_Runs and the Story_File explain", async ({
  page,
}) => {
  const foreign = installOriginGuard(page, ORIGIN);
  const { allowed, digitStrings } = buildExpected();

  await page.goto("/#/");
  await expect(page.locator("h1.page__title")).toBeVisible();
  await expect(page.locator(".replay")).toBeVisible();
  await page.waitForLoadState("networkidle");

  // Decoys: a large number and the smallest integer from 2 that the allow-list does not explain.
  let small = 2;
  while (allowed.has(String(small))) small += 1;
  const decoys = ["424242", String(small)];
  for (const decoy of decoys) {
    expect(allowed.has(decoy), `the allow-list must not explain the decoy ${decoy}`).toBe(false);
  }

  const check = async (): Promise<string[]> =>
    findUnexplainedNumbers(await bodyText(page), digitStrings, allowed);

  for (const decoy of decoys) {
    expect(await withInjectedNumber(page, decoy, check), `self-check ${decoy}`).toEqual([decoy]);
  }

  for (const step of STEPS) {
    await page.getByRole("button", { name: new RegExp(`· ${step}$`) }).click();
    await expect(page.getByRole("button", { name: new RegExp(`· ${step}$`) })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(
      await check(),
      `Step ${step}: numbers the Demo_Runs and the Story_File do not explain`,
    ).toEqual([]);
  }

  expect(foreign).toEqual([]);
});
