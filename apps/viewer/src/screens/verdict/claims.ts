import type { BaselineTest, ClaimCounts } from "trick-or-test/report";
import type { RunModel } from "../../loader/run-model.js";

export type ClaimOutcome = "held" | "not-held-others" | "not-held-none" | "unchecked" | "unknown";
export type ClaimRow = {
  file: string | undefined;
  name: string;
  claims: { criterion: string; outcome: ClaimOutcome }[];
};

const OUTCOMES: ClaimOutcome[] = [
  "held",
  "not-held-others",
  "not-held-none",
  "unchecked",
  "unknown",
];

/** Text of a mark in a row. */
export const OUTCOME_TEXT: Record<ClaimOutcome, string> = {
  held: "held",
  "not-held-others": "did not hold, another test caught the bug",
  "not-held-none": "did not hold, no test caught the bug",
  unchecked: "not checked, no bug was planted",
  unknown: "not in the spec",
};

/** Text of a legend entry. */
export const OUTCOME_LEGEND: Record<ClaimOutcome, string> = {
  held: "held",
  "not-held-others": "did not hold, another test caught the bug",
  "not-held-none": "did not hold, no test caught it",
  unchecked: "not checked: no bug was planted",
  unknown: "not in the spec",
};

/** The block is drawn when claimCounts exists and a baseline test holds a claim (16.15). */
export function hasClaimBlock(model: RunModel): boolean {
  const verdict = model.verdict;
  return (
    verdict?.claimCounts !== undefined &&
    (verdict.baselineTests ?? []).some((t) => (t.claims?.length ?? 0) > 0)
  );
}

function outcomeOf(claim: NonNullable<BaselineTest["claims"]>[number]): ClaimOutcome {
  switch (claim.outcome) {
    case "held":
      return "held";
    case "not-held":
      return claim.otherTestsKilledAll === true ? "not-held-others" : "not-held-none";
    case "unchecked":
      return "unchecked";
    default:
      return "unknown";
  }
}

export function buildClaimRows(tests: readonly BaselineTest[]): ClaimRow[] {
  const rows: ClaimRow[] = [];
  for (const test of tests) {
    const claims = test.claims ?? [];
    if (claims.length === 0) continue;
    const id = String(test.id);
    const cut = id.indexOf("::");
    rows.push({
      file: cut === -1 ? undefined : id.slice(0, cut),
      name: cut === -1 ? id : id.slice(cut + 2),
      claims: claims.map((c) => ({ criterion: c.criterion, outcome: outcomeOf(c) })),
    });
  }
  return rows;
}

export function claimsHeading(counts: ClaimCounts): string {
  const c = counts.held + counts.notHeld;
  if (c === 0) return "No claim was checked.";
  return `${c} ${c === 1 ? "claim" : "claims"} checked. ${counts.held} held.`;
}

/** The sentence under the heading, `undefined` when C is 0 (16.16). */
export function claimsSentence(counts: ClaimCounts): string | undefined {
  const f = counts.notHeld;
  const x = counts.notHeldOthersKilledAll;
  const y = counts.notHeldOthersDidNot;
  if (counts.held + f === 0) return undefined;
  if (f === 0) return "Every checked claim held.";
  if (x + y !== f) return `${f} did not hold.`;
  if (y === 0) {
    return f === 1
      ? "1 did not hold, and another test caught the bug."
      : `${f} did not hold, and another test caught the bug each time.`;
  }
  if (x === 0) {
    return f === 1
      ? "1 did not hold, and no test caught the bug."
      : `${f} did not hold, and no test caught any of the bugs.`;
  }
  return `${f} did not hold: another test caught ${x} of the bugs, and no test caught ${y}.`;
}

/** One entry per outcome present in the rows (16.19). */
export function claimsLegend(rows: readonly ClaimRow[]): { outcome: ClaimOutcome; text: string }[] {
  return OUTCOMES.filter((o) => rows.some((r) => r.claims.some((c) => c.outcome === o))).map(
    (outcome) => ({ outcome, text: OUTCOME_LEGEND[outcome] }),
  );
}

/** The claims of a test on one criterion, in claim order. Shared with the Autopsy (26.1, 26.3). */
export function claimsOn(
  test: BaselineTest,
  criterionId: string,
): NonNullable<BaselineTest["claims"]> {
  return (test.claims ?? []).filter((c) => c.criterion === criterionId);
}
