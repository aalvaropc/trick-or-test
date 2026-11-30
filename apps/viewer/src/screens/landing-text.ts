import type { RunModel } from "../loader/run-model.js";
import type { Numbers, Star } from "./landing-select-star.js";

/** Structural shape of a MarkGroup of landing-marks.ts: only the label is read here. */
type LabelledGroup = { label: string };
/** Structural shape of a ClaimingTest of landing-claims.ts. */
type ClaimedIds = { testId: string; ids: readonly string[] };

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

const plural = (count: number, one: string, many: string): string => (count === 1 ? one : many);

/** Criterion 3.9, first line under the marks. Caught has none: its label is `newTestsLabel`. */
export function marksCaption(step: Step, criterionId: string, _n: Numbers): string {
  if (step === "broken") return "Not run yet.";
  if (step === "unnoticed")
    return `The ringed test is annotated for ${criterionId}. It passed too.`;
  return "";
}

/** Criterion 3.9, Caught. One file gives its whole file name, several files give the count only. */
export function newTestsLabel(groups: readonly LabelledGroup[], n: Numbers): string {
  const count = `${n.newTests} ${plural(n.newTests, "new test", "new tests")}`;
  const [only] = groups;
  return groups.length === 1 && only !== undefined ? `${only.label}.test.ts · ${count}` : count;
}

/** Criterion 3.9. The cross is named on Caught only. */
export function legend(step: Step, criterionId: string): string {
  const base = `Diamond: property test. Square: example test. Ring: annotated for ${criterionId}.`;
  return step === "caught" ? `${base} Cross: fails with the bug in place.` : base;
}

/** Criterion 3.15, without the story part. */
export function testsLabel(n: Numbers): string {
  return `${n.baseline} ${plural(n.baseline, "test", "tests")}`;
}

/** Criterion 3.16. */
export function plateCaption(species: string, criterionId: string): string {
  return `${species} · planted for promise ${criterionId}`;
}

/** Criterion 3.5. */
export function promiseLabel(star: Star): string {
  return `The promise · Requirement ${star.requirement.requirement}, ${star.requirement.title}`;
}

/** Criterion 3.10. The spec name segment is left out when the run does not hold one. */
export function footer(before: RunModel): string {
  const metadata: { specName?: string; gitCommit?: string } = before.verdict?.metadata ?? {};
  const parts = ["Replay of two recorded runs"];
  if (metadata.specName !== undefined) parts.push(metadata.specName);
  parts.push(`commit ${(metadata.gitCommit ?? "").slice(0, 7)}`);
  return parts.join(" · ");
}

/** Criteria 5.4 to 5.6: one sentence for each claiming test, none when there is no claiming test. */
export function whyNobodyNoticed(tests: readonly ClaimedIds[]): string[] {
  return tests.map(
    (t) =>
      `1 test is annotated “Validates: Requirements ${t.ids.join(", ")}”. It passed with the bug in place.`,
  );
}
