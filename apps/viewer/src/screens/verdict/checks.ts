import type { MutantCounts } from "trick-or-test/report";

export type CheckBand = { heading: string; numbers: { value: number; caption: string }[] };

/** The check band of the Verdict (Requirement 16.1 to 16.5). `undefined` when no band is drawn. */
export function buildChecks(counts: MutantCounts | undefined): CheckBand | undefined {
  if (counts === undefined) return undefined;
  const s = counts.spec;
  const a =
    s.Killed +
    s.Survived +
    s.Timeout +
    s.Ghost +
    s.InvalidWitness +
    s.CompileError +
    s.NotApplicable;
  if (a < 1) return undefined;
  const applied = a - s.NotApplicable - s.CompileError;
  const proven = applied - s.InvalidWitness;
  const changing = proven - s.Ghost;
  const heading =
    changing === a
      ? a === 1
        ? "The planted bug passed every check."
        : `All ${a} planted bugs passed every check.`
      : `${changing} of ${a} planted ${a === 1 ? "bug" : "bugs"} passed every check.`;
  return {
    heading,
    numbers: [
      { value: a, caption: "written from the spec" },
      { value: applied, caption: "apply to the code and compile" },
      { value: proven, caption: "have a proof that holds on the original code" },
      { value: changing, caption: "change the answer when planted" },
    ],
  };
}
