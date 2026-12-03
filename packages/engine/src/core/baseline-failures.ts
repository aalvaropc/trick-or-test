// The failing tests of a Baseline_Run with their first failure message (mcp-server Requirement
// 8.1). Pure: no `node:` import.
import { cutText, firstNonEmptyLine } from "./cut-text.js";

/** The longest `message` of a failing test. */
export const FAILURE_MESSAGE_MAX = 160;

export type BaselineFailure = {
  /** Path of the test file, relative to the run root. */
  readonly file: string;
  /** The full name of the test, or the file path for a failure of the whole file. */
  readonly name: string;
  /** The first non-empty line of the first failure message, cut, or `""`. */
  readonly message: string;
};

/** The parts of a suite result that this function reads (a `SuiteResult` fits). */
export type SuiteFailuresInput = {
  readonly files: readonly {
    readonly path: string;
    readonly tests: readonly { readonly name: string; readonly status: string }[];
  }[];
  readonly failureMessages?: readonly (readonly (string | null)[])[];
};

/**
 * Each failing test, in file order, named as `runBaselineAndMechanical` names it: a file-level
 * failure is a test named after its file.
 */
export const baselineFailures = (suite: SuiteFailuresInput): BaselineFailure[] =>
  suite.files.flatMap((file, k) =>
    file.tests.flatMap((test, i) => {
      if (test.status !== "failed") return [];
      const raw = suite.failureMessages?.[k]?.[i] ?? null;
      const message = raw === null ? "" : cutText(firstNonEmptyLine(raw), FAILURE_MESSAGE_MAX);
      return [{ file: file.path, name: test.name, message }];
    }),
  );
