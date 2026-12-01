import type { StrykerCounts } from "trick-or-test/report";
import type { PlantedCounts } from "./planted.js";

export type LeadInput = {
  /** Number of baseline tests, `undefined` when the Verdict_File lacks the list. */
  tests: number | undefined;
  stryker: StrykerCounts | undefined;
  planted: PlantedCounts;
  /** Coverage entries whose seal is unguarded. */
  unguarded: number;
  /** Length of the coverage list. */
  coverage: number;
};

/** The sentences of the Lead that exist, in order. An empty list means no Lead. */
export function leadSentences(input: LeadInput): string[] {
  const { tests, stryker, planted, unguarded, coverage } = input;
  const sentences: string[] = [];
  const hasTests = tests !== undefined && tests >= 1;
  if (hasTests) sentences.push(tests === 1 ? "The only test passes." : `All ${tests} tests pass.`);
  if (stryker !== undefined) {
    const subject = !hasTests ? "the tests" : tests === 1 ? "it" : "them";
    sentences.push(`StrykerJS scores ${subject} ${stryker.detected} of ${stryker.total}.`);
  }
  if (planted.total >= 1 && coverage >= 1) {
    sentences.push(
      unguarded === 0
        ? "Every broken promise made a test fail."
        : unguarded === 1
          ? "One promise was broken and no test failed."
          : `${unguarded} promises were broken and no test failed.`,
    );
  }
  return sentences;
}
