import type { Numbers } from "./landing-select-star.js";

export type Step = "broken" | "unnoticed" | "caught";

/** Minimal shape of the Story_Entry that this module reads. */
export type StoryEntryHeading = { brokenHeading: string };

/** Criterion 2.1. */
export function headline(n: Numbers): [string, string] {
  return ["We planted a bug.", `All ${n.baseline} tests still pass.`];
}

const BROKEN_FALLBACK = "We planted one bug.";

/** Criteria 3.2 and 3.3. Always a string. */
export function stepHeading(step: Step, n: Numbers, story: StoryEntryHeading | undefined): string {
  if (step === "broken") return story?.brokenHeading ?? BROKEN_FALLBACK;
  if (step === "unnoticed") {
    return `${n.baseline} of ${n.baseline} tests pass with the bug in place. Nobody noticed.`;
  }
  const { killed: k, newTests: m } = n;
  if (k === 0) return `0 of ${m} new tests catch the bug: all pass while it is in place.`;
  if (m === 1) return "1 of 1 new test catches the bug: it fails while it is in place.";
  if (k === 1) return `1 of ${m} new tests catches the bug: it fails while it is in place.`;
  return `${k} of ${m} new tests catch the bug: they fail while it is in place.`;
}

/** Criterion 3.2. */
export function stepLine(step: Step, n: Numbers): string {
  if (step === "broken") return `The ${n.baseline} tests have not run against it yet.`;
  if (step === "unnoticed") return "The bug is still in the code. It is a survivor.";
  return `Promises guarded ${n.guardedBefore} → ${n.guardedAfter}.`;
}

/** Criterion 3.4. */
export function underCreature(
  step: Step,
  criterionId: string,
  n: Numbers,
): { label: string; sub: string } {
  if (step === "broken") return { label: "bug planted", sub: "no test has run yet" };
  if (step === "unnoticed") {
    return {
      label: `${criterionId} unguarded`,
      sub: n.baseline === 1 ? "survived 1 test" : `survived ${n.baseline} tests`,
    };
  }
  return {
    label: `${criterionId} guarded`,
    sub: n.killed === 1 ? "killed by 1 new test" : `killed by ${n.killed} new tests`,
  };
}
