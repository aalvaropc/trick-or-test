// The parts of `show_mutant`: the change of a mutant, the call of its witness, the differences
// between what the spec demands and what the bug gives, and the Claims of a criterion
// (mcp-server Requirement 12). Pure: no `node:` import.
import { cutText } from "./cut-text.js";
import type { MutationTestingReport } from "./report.js";
import { indexReportMutants } from "./report-index.js";
import type { BaselineTest, ClaimOutcome, SpecMutant, TestKind, Witness } from "./types.js";
import type { WitnessExpectation, WitnessOutcome } from "./witness-compare.js";

export const CHANGE_TEXT_MAX = 300;
export const CALL_TEXT_MAX = 200;
export const DIFFERENCE_STRING_MAX = 80;
/** Stands for a key or an index that one side of a difference lacks. */
export const MISSING = "(missing)";

export interface MutantChange {
  readonly file: string;
  readonly line: number;
  readonly original: string;
  readonly mutated: string;
}

/** The source between two 1-based positions; the end column is exclusive, as the report stores it. */
const sliceSource = (
  source: string,
  start: { line: number; column: number },
  end: { line: number; column: number },
): string => {
  const lines = source.split("\n");
  if (start.line === end.line) {
    return (lines[start.line - 1] ?? "").slice(start.column - 1, end.column - 1);
  }
  const parts = [(lines[start.line - 1] ?? "").slice(start.column - 1)];
  for (let n = start.line + 1; n < end.line; n++) parts.push(lines[n - 1] ?? "");
  parts.push((lines[end.line - 1] ?? "").slice(0, end.column - 1));
  return parts.join("\n");
};

/**
 * The change of one mutant: for a Spec_Mutant the fields of its file and the line of the report;
 * for a mechanical mutant the source at its location and its replacement. Undefined when neither
 * the Spec_Mutant nor the report knows the id.
 */
export const mutantChange = (
  report: MutationTestingReport | undefined,
  id: string,
  specMutant?: SpecMutant,
): MutantChange | undefined => {
  const entry = indexReportMutants(report).get(id);
  if (specMutant !== undefined) {
    return {
      file: specMutant.file,
      line: entry?.mutant.location.start.line ?? 0,
      original: cutText(specMutant.original, CHANGE_TEXT_MAX),
      mutated: cutText(specMutant.mutated, CHANGE_TEXT_MAX),
    };
  }
  if (entry === undefined) return undefined;
  const { location } = entry.mutant;
  return {
    file: entry.file,
    line: location.start.line,
    original: cutText(sliceSource(entry.source, location.start, location.end), CHANGE_TEXT_MAX),
    mutated: cutText(entry.mutant.replacement ?? "", CHANGE_TEXT_MAX),
  };
};

/** `<export>(<args as compact JSON>)`, cut to 200 characters. */
export const witnessCall = (witness: Witness): string =>
  cutText(
    `${witness.export}(${(JSON.stringify(witness.args) ?? "[]").slice(1, -1)})`,
    CALL_TEXT_MAX,
  );

export interface Difference {
  readonly path: string;
  readonly spec: unknown;
  readonly bug: unknown;
}

/** The JSON form of a value, as `matchesExpectation` compares values. */
const jsonForm = (value: unknown): unknown => {
  try {
    const text = JSON.stringify(value);
    return text === undefined ? undefined : JSON.parse(text);
  } catch {
    return value;
  }
};

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const shown = (value: unknown): unknown =>
  typeof value === "string" ? cutText(value, DIFFERENCE_STRING_MAX) : value;

const keyPath = (path: string, key: string): string => (path === "" ? key : `${path}.${key}`);

/** Each leaf where two JSON values differ; equal values give no entry. */
const walk = (spec: unknown, bug: unknown, path: string, out: Difference[]): void => {
  if (Array.isArray(spec) && Array.isArray(bug)) {
    for (let i = 0; i < Math.max(spec.length, bug.length); i++) {
      const at = `${path}[${i}]`;
      if (i >= spec.length) out.push({ path: at, spec: MISSING, bug: shown(bug[i]) });
      else if (i >= bug.length) out.push({ path: at, spec: shown(spec[i]), bug: MISSING });
      else walk(spec[i], bug[i], at, out);
    }
    return;
  }
  if (isPlainObject(spec) && isPlainObject(bug)) {
    const keys = [...new Set([...Object.keys(spec), ...Object.keys(bug)])];
    for (const key of keys) {
      const at = keyPath(path, key);
      if (!Object.hasOwn(spec, key)) out.push({ path: at, spec: MISSING, bug: shown(bug[key]) });
      else if (!Object.hasOwn(bug, key))
        out.push({ path: at, spec: shown(spec[key]), bug: MISSING });
      else walk(spec[key], bug[key], at, out);
    }
    return;
  }
  if (!Object.is(spec, bug)) out.push({ path, spec: shown(spec), bug: shown(bug) });
};

const outcomeShown = (outcome: WitnessOutcome): unknown => {
  switch (outcome.kind) {
    case "value":
      return shown(jsonForm(outcome.value));
    case "error":
      return `throws ${outcome.className}`;
    case "timeout":
      return "timeout";
    case "no-outcome":
      return "no outcome";
  }
};

/**
 * The places where the outcome that the spec demands differs from the outcome of the mutated code,
 * sorted by path. Empty if and only if `matchesExpectation` finds that they match.
 */
export const outcomeDifferences = (
  expectation: WitnessExpectation,
  outcome: WitnessOutcome,
): Difference[] => {
  if ("expectedError" in expectation) {
    if (outcome.kind === "error" && outcome.className === expectation.expectedError) return [];
    return [{ path: "", spec: `throws ${expectation.expectedError}`, bug: outcomeShown(outcome) }];
  }
  const spec = jsonForm(expectation.expected);
  if (outcome.kind !== "value") {
    return [{ path: "", spec: shown(spec), bug: outcomeShown(outcome) }];
  }
  const out: Difference[] = [];
  walk(spec, jsonForm(outcome.value), "", out);
  return out.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
};

export interface ClaimOfTest {
  readonly test: string;
  readonly kind: TestKind;
  readonly outcome: ClaimOutcome;
}

/** The tests that hold a Claim for the criterion, in the order of `baselineTests`. */
export const claimsOf = (
  baselineTests: readonly BaselineTest[],
  criterion: string,
): ClaimOfTest[] =>
  baselineTests.flatMap((test) =>
    (test.claims ?? [])
      .filter((claim) => claim.criterion === criterion)
      .map((claim) => ({ test: test.id as string, kind: test.kind, outcome: claim.outcome })),
  );
