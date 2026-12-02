import type { AutopsyBugState } from "./autopsy-headline.js";
import { hiddenSentence } from "./caught-by.js";
import { MAX_TEST_NAMES, type TestList } from "./specimen-view.js";

export type CoveredByView = TestList & { hiddenSentence: string | undefined };

/** Tests that ran the code of a survivor and passed (26.9). `undefined` for any other state or no entry. */
export function buildCoveredBy(
  coveredBy: readonly string[] | undefined,
  state: AutopsyBugState,
): CoveredByView | undefined {
  if (state !== "survivor" || coveredBy === undefined || coveredBy.length === 0) return undefined;
  const hidden = Math.max(0, coveredBy.length - MAX_TEST_NAMES);
  return {
    names: coveredBy.slice(0, MAX_TEST_NAMES),
    hidden,
    hiddenSentence: hiddenSentence(hidden),
  };
}
