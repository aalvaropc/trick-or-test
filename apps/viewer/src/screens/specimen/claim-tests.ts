import type { BaselineTest, TestKind } from "trick-or-test/report";
import { claimsOn } from "../verdict/claims.js";
import type { AutopsyBugState } from "./autopsy-headline.js";

export type ClaimSentenceKind = "held" | "not-held" | "unchecked";
export type ClaimTestView = {
  file: string | undefined;
  name: string;
  kind: TestKind;
  /** Criterion ids of every claim of the test, in claim order. */
  claimedIds: string[];
  /** Index of the first claim on the criterion inside `claimedIds`. */
  highlightIndex: number;
  claimSentence: { kind: ClaimSentenceKind; text: string };
  bugSentence: string | undefined;
  othersSentence: string | undefined;
};

/** The heading sentence of the section (26.1). */
export function claimTestsHeading(n: number, criterionId: string): string {
  if (n === 0) return `No test has a note that names promise ${criterionId}.`;
  if (n === 1) return `1 test has a note that names promise ${criterionId}.`;
  return `${n} tests have a note that names promise ${criterionId}.`;
}

function claimSentence(
  outcome: string | undefined,
  id: string,
): { kind: ClaimSentenceKind; text: string } {
  if (outcome === "held") return { kind: "held", text: `Its claim on ${id} held.` };
  if (outcome === "not-held") return { kind: "not-held", text: `Its claim on ${id} did not hold.` };
  return { kind: "unchecked", text: `Its claim on ${id} was not checked.` };
}

function othersSentence(others: number, isKilling: boolean): string | undefined {
  if (others === 0) return isKilling ? undefined : "No test caught the bug.";
  if (others === 1) return "1 other test caught the bug.";
  return `${others} other tests caught the bug.`;
}

/** One view for each Baseline test that holds a claim on the criterion, in Baseline order (26.1 to 26.4). */
export function buildClaimTests(
  criterionId: string,
  tests: readonly BaselineTest[],
  killingTests: readonly string[],
  bugState: AutopsyBugState,
): ClaimTestView[] {
  const views: ClaimTestView[] = [];
  for (const test of tests) {
    const first = claimsOn(test, criterionId)[0];
    if (first === undefined) continue;
    const id = String(test.id);
    const cut = id.indexOf("::");
    const claimedIds = (test.claims ?? []).map((c) => c.criterion);
    const isKilling = killingTests.includes(id);
    const ran = bugState === "survivor" || bugState === "killed";
    const others = killingTests.filter((k) => k !== id).length;
    views.push({
      file: cut === -1 ? undefined : id.slice(0, cut),
      name: cut === -1 ? id : id.slice(cut + 2),
      kind: test.kind,
      claimedIds,
      highlightIndex: claimedIds.indexOf(criterionId),
      claimSentence: claimSentence(first.outcome, criterionId),
      bugSentence: ran
        ? isKilling
          ? "It failed with this bug in place."
          : "It passed with this bug in place."
        : undefined,
      othersSentence: first.outcome === "not-held" ? othersSentence(others, isKilling) : undefined,
    });
  }
  return views;
}
