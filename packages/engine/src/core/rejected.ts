// The reason and the fix of a Spec_Mutant that the engine refused (mcp-server Requirement 6.4).
// Pure: no `node:` import.
import { cutText } from "./cut-text.js";
import type { InvalidWitnessRecord, MutantStatus } from "./types.js";
import type { WitnessExpectation, WitnessOutcome } from "./witness-compare.js";

export type RejectedStatus = "Ghost" | "InvalidWitness" | "CompileError" | "NotApplicable";

/** A refused Spec_Mutant counts as neither killed nor survived. */
export const isRejectedStatus = (status: MutantStatus): status is RejectedStatus =>
  status === "Ghost" ||
  status === "InvalidWitness" ||
  status === "CompileError" ||
  status === "NotApplicable";

/** The longest `reason`. */
export const REASON_MAX = 160;

/** The fixed text that says how to repair a Spec_Mutant of each refused status. */
export const REJECTED_FIX: Readonly<Record<RejectedStatus, string>> = {
  NotApplicable:
    "Copy original from the current source, character for character, so that it occurs exactly once in file.",
  CompileError: "Change mutated so that the project still type-checks.",
  InvalidWitness:
    "Fix the witness: on the original code, export(...args) must give expected or throw expectedError.",
  Ghost: "Choose witness args for which the mutated code gives a different outcome.",
};

const GHOST_REASON = "the witness gives the same outcome on the original and on the mutated code";
const NO_REASON = "the engine recorded no reason";

const jsonText = (value: unknown): string => JSON.stringify(value) ?? "undefined";

/** An outcome in words: a value as compact JSON, or `throws <Class>`, `timeout`, `no outcome`. */
export const outcomeText = (outcome: WitnessOutcome): string => {
  switch (outcome.kind) {
    case "value":
      return jsonText(outcome.value);
    case "error":
      return `throws ${outcome.className}`;
    case "timeout":
      return "timeout";
    case "no-outcome":
      return "no outcome";
  }
};

/** An expectation in words: the expected value as compact JSON, or `throws <Class>`. */
export const expectationText = (expectation: WitnessExpectation): string =>
  "expectedError" in expectation
    ? `throws ${expectation.expectedError}`
    : jsonText(expectation.expected);

/**
 * The message that `writeReports` wrote into the description as `<why> (<message>)`, or the whole
 * description when it has another form.
 */
const messageOf = (description: string | undefined, why: string | undefined): string => {
  if (description === undefined) return NO_REASON;
  if (why !== undefined && description.startsWith(`${why} (`) && description.endsWith(")")) {
    return description.slice(why.length + 2, -1);
  }
  return description;
};

/** The reason the engine recorded for one refused Spec_Mutant, cut to 160 characters. */
export const rejectedReason = (input: {
  readonly status: RejectedStatus;
  /** The `description` of the mutant in the Mutation_Report. */
  readonly description?: string;
  /** The `why` of the Spec_Mutant file. */
  readonly why?: string;
  /** The `invalidWitness` record of the Verdict_File. */
  readonly invalidWitness?: InvalidWitnessRecord;
}): string => {
  if (input.status === "Ghost") return GHOST_REASON;
  if (input.status === "InvalidWitness" && input.invalidWitness !== undefined) {
    const { expected, originalOutcome } = input.invalidWitness;
    return cutText(
      `on the original code the witness gave ${outcomeText(originalOutcome)}, but it expects ${expectationText(expected)}`,
      REASON_MAX,
    );
  }
  return cutText(messageOf(input.description, input.why), REASON_MAX);
};
