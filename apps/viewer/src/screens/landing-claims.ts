import type { BaselineTest } from "trick-or-test/report";

export type ClaimingTest = { testId: string; ids: readonly string[] };

/** The tests whose claims name the criterion, in baseline order, with the claimed ids in claims order. */
export function claimingTests(tests: readonly BaselineTest[], criterionId: string): ClaimingTest[] {
  const out: ClaimingTest[] = [];
  for (const t of tests) {
    const claims = t.claims ?? [];
    if (claims.some((c) => c.criterion === criterionId)) {
      out.push({ testId: t.id, ids: claims.map((c) => c.criterion) });
    }
  }
  return out;
}
