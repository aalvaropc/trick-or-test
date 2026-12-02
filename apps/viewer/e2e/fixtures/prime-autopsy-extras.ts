/**
 * The prime Verdict fixture of `prime-verdict-extras.ts` plus the fields the Autopsy reads and that
 * file lacks: a witness with a mutated outcome on a surviving and on a killed planted bug, 53 killing
 * tests on the killed one, 61 `coveredBy` names on the surviving one, two strays on the same line as
 * the surviving planted bug, and three more baseline tests.
 *
 * Every value that appears on a page is a small prime or a count derived from one, and no name holds
 * a digit, so every digit on the page is a number to explain.
 */
import { buildPrimeVerdictFixture, type PrimeVerdictExpected } from "./prime-verdict-extras.js";

/** The planted bug that survived: first surviving Spec_Mutant of the first unguarded criterion. */
const SURVIVOR_ID = "oath-42.1-negative-allowed";
/** The planted bug that was killed, on a criterion whose text holds no digit. */
const KILLED_ID = "oath-41.2-coupon-negative-total";
const STRAY_SURVIVOR_ID = "mech-extra-survivor";
const STRAY_KILLED_ID = "mech-extra-killed";

/** Values of the witnesses: the numbers a table cell, the call and a text line print. */
const SURVIVOR_CALL_ARG = 59;
const SURVIVOR_EXPECTED_TOTAL = 61;
const SURVIVOR_EXPECTED_TAX = 67;
const SURVIVOR_MUTATED_TAX = 71;
const KILLED_CALL_ARG = 73;
const KILLED_EXPECTED = 79;
const KILLED_MUTATED = 83;

/** Names in `coveredBy` of the survivor. The page lists 50 and says how many it left out. */
const COVERED_BY_TOTAL = 61;
/** Baseline tests added here. The killed bug is caught by every baseline test. */
const EXTRA_BASELINE_TESTS = 3;

export interface PrimeAutopsyExpected extends PrimeVerdictExpected {
  readonly survivor: { readonly id: string; readonly line: number; readonly criterion: string };
  readonly killed: { readonly id: string; readonly line: number; readonly criterion: string };
  /** The stray that survived, on the same line as the surviving planted bug. */
  readonly stray: { readonly id: string; readonly line: number };
  readonly strayKilledId: string;
  /** Strays the Run holds on the line of the surviving planted bug, which the page counts. */
  readonly sameLineStrays: number;
  /** Numbers the witnesses print, one list for each planted bug. */
  readonly survivorWitnessNumbers: readonly number[];
  readonly killedWitnessNumbers: readonly number[];
  /** Baseline tests, as the Autopsy counts them. */
  readonly baselineTotal: number;
  /** Baseline tests of each file, in order of first appearance. */
  readonly baselineFiles: readonly { readonly file: string; readonly tests: number }[];
  /** Killing tests of the killed bug. */
  readonly killingCount: number;
  readonly coveredByTotal: number;
  readonly coveredByLimit: number;
  /** Baseline tests that hold a claim on each criterion the pages name. */
  readonly claimingTests: Readonly<Record<string, number>>;
  /** Lines of the source and the context the Change box shows around a line. */
  readonly sourceLines: number;
  readonly contextBefore: number;
  readonly contextAfter: number;
}

export interface PrimeAutopsyFixture {
  readonly reportText: string;
  readonly verdictText: string;
  readonly expected: PrimeAutopsyExpected;
}

type Record_ = Record<string, unknown>;

function isRecord(value: unknown): value is Record_ {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function need<T>(value: T | undefined, what: string): T {
  if (value === undefined) throw new Error(`prime-autopsy-extras: ${what} is missing`);
  return value;
}

function recordList(value: unknown, what: string): Record_[] {
  if (!Array.isArray(value) || !value.every(isRecord)) {
    throw new Error(`prime-autopsy-extras: ${what} is not a list of objects`);
  }
  return value;
}

/** Two letters per index, so that no name holds a digit. */
const letters = (index: number): string =>
  String.fromCharCode(97 + Math.floor(index / 26)) + String.fromCharCode(97 + (index % 26));

export function buildPrimeAutopsyFixture(): PrimeAutopsyFixture {
  const base = buildPrimeVerdictFixture();
  const report: unknown = JSON.parse(base.reportText);
  const verdict: unknown = JSON.parse(base.verdictText);
  if (!isRecord(report) || !isRecord(report["files"]) || !isRecord(verdict)) {
    throw new Error("prime-autopsy-extras: the fixture text is not an object");
  }
  const files = report["files"];
  const verdictMutants = recordList(verdict["mutants"], "verdict mutants");
  const witnesses = verdict["witnesses"];
  if (!isRecord(witnesses)) throw new Error("prime-autopsy-extras: witnesses is not an object");

  // Where each target mutant lives in the report.
  const find = (id: string): { file: string; entry: Record_; line: number } => {
    for (const [file, content] of Object.entries(files)) {
      if (!isRecord(content)) continue;
      for (const entry of recordList(content["mutants"], `${file} mutants`)) {
        if (entry["id"] !== id) continue;
        const location = entry["location"];
        const start = isRecord(location) ? location["start"] : undefined;
        const line = isRecord(start) ? start["line"] : undefined;
        if (typeof line !== "number") throw new Error(`prime-autopsy-extras: ${id} has no line`);
        return { file, entry, line };
      }
    }
    throw new Error(`prime-autopsy-extras: ${id} is not in the report`);
  };
  const survivor = find(SURVIVOR_ID);
  const killed = find(KILLED_ID);

  // Baseline tests: the three extra tests make 53, and the killed bug is caught by all of them.
  const baseline = recordList(verdict["baselineTests"], "baselineTests");
  for (let i = 0; i < EXTRA_BASELINE_TESTS; i += 1) {
    baseline.push({ id: `test/more.test.ts::spare ${letters(i)}`, kind: "example" });
  }
  verdict["baselineTests"] = baseline;
  const baselineIds = baseline.map((t) => String(t["id"]));
  const baselineFiles: { file: string; tests: number }[] = [];
  for (const id of baselineIds) {
    const file = id.slice(0, id.indexOf("::"));
    const row = baselineFiles.find((r) => r.file === file);
    if (row === undefined) baselineFiles.push({ file, tests: 1 });
    else row.tests += 1;
  }

  // The survivor: coveredBy names, and a witness whose answers differ in one key.
  survivor.entry["coveredBy"] = Array.from(
    { length: COVERED_BY_TOTAL },
    (_, i) => `test/cases.test.ts::covers ${letters(i)}`,
  );
  witnesses[SURVIVOR_ID] = {
    from: survivor.file,
    export: "priceCart",
    args: [{ quantity: SURVIVOR_CALL_ARG }],
    expected: { total: SURVIVOR_EXPECTED_TOTAL, tax: SURVIVOR_EXPECTED_TAX },
    mutatedOutcome: {
      kind: "value",
      value: { total: SURVIVOR_EXPECTED_TOTAL, tax: SURVIVOR_MUTATED_TAX },
    },
  };

  // The killed bug: killed by every baseline test, with a witness that holds a plain value.
  killed.entry["killedBy"] = baselineIds;
  const killedVerdict = need(
    verdictMutants.find((m) => m["id"] === KILLED_ID),
    KILLED_ID,
  );
  killedVerdict["killingTests"] = baselineIds;
  killedVerdict["killClass"] = "both";
  witnesses[KILLED_ID] = {
    from: killed.file,
    export: "priceCart",
    args: [KILLED_CALL_ARG],
    expected: KILLED_EXPECTED,
    mutatedOutcome: { kind: "value", value: KILLED_MUTATED },
  };

  // Two strays on the line of the survivor: one that survived and one that was killed.
  const fileEntry = files[survivor.file];
  if (!isRecord(fileEntry)) throw new Error("prime-autopsy-extras: the survivor file is missing");
  const fileMutants = recordList(fileEntry["mutants"], "survivor file mutants");
  const killer = need(baselineIds[0], "baseline test");
  const addStray = (id: string, status: "Survived" | "Killed"): void => {
    fileMutants.push({
      id,
      mutatorName: "EqualityOperator",
      location: {
        start: { line: survivor.line, column: 1 },
        end: { line: survivor.line, column: 3 },
      },
      status,
      replacement: "<=",
      ...(status === "Killed" ? { killedBy: [killer] } : {}),
    });
    verdictMutants.push({
      id,
      species: "Borderling",
      status,
      killingTests: status === "Killed" ? [killer] : [],
      ...(status === "Killed" ? { killClass: "examples-only" } : {}),
    });
  };
  addStray(STRAY_SURVIVOR_ID, "Survived");
  addStray(STRAY_KILLED_ID, "Killed");
  fileEntry["mutants"] = fileMutants;
  verdict["mutants"] = verdictMutants;

  // Baseline tests that claim each criterion the pages name, with the ones that also kill the bug.
  const claimingTests: Record<string, number> = {};
  for (const criterion of [SURVIVOR_ID, KILLED_ID].map((id) => criterionOf(id))) {
    claimingTests[criterion] = baseline.filter(
      (t) =>
        Array.isArray(t["claims"]) &&
        t["claims"].some((c) => isRecord(c) && c["criterion"] === criterion),
    ).length;
  }

  const expected: PrimeAutopsyExpected = {
    ...base.expected,
    survivor: { id: SURVIVOR_ID, line: survivor.line, criterion: criterionOf(SURVIVOR_ID) },
    killed: { id: KILLED_ID, line: killed.line, criterion: criterionOf(KILLED_ID) },
    stray: { id: STRAY_SURVIVOR_ID, line: survivor.line },
    strayKilledId: STRAY_KILLED_ID,
    sameLineStrays: 2,
    survivorWitnessNumbers: [
      SURVIVOR_CALL_ARG,
      SURVIVOR_EXPECTED_TOTAL,
      SURVIVOR_EXPECTED_TAX,
      SURVIVOR_MUTATED_TAX,
    ],
    killedWitnessNumbers: [KILLED_CALL_ARG, KILLED_EXPECTED, KILLED_MUTATED],
    baselineTotal: baseline.length,
    baselineFiles,
    killingCount: baselineIds.length,
    coveredByTotal: COVERED_BY_TOTAL,
    coveredByLimit: 50,
    claimingTests,
    sourceLines: 60,
    contextBefore: 6,
    contextAfter: 1,
  };

  return {
    reportText: JSON.stringify(report, null, 2),
    verdictText: JSON.stringify(verdict, null, 2),
    expected,
  };
}

/** `oath-42.1-negative-allowed` names the criterion `42.1`. */
function criterionOf(id: string): string {
  return need(/^oath-(\d+\.\d+)-/.exec(id)?.[1], `criterion of ${id}`);
}
