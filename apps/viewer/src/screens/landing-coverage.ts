import type {
  ClaimCounts,
  CriterionCoverage,
  MutationTestingReport,
  StrykerCounts,
} from "trick-or-test/report";
import type { Star } from "./landing-select-star.js";

export type ScoreView =
  | { same: true; detected: number; total: number }
  | { same: false; before: StrykerCounts; after: StrykerCounts };

/** Criteria 6.2 and 6.5. The single branch that the heading, the line and fact 1 share. */
export function scoreView(before: StrykerCounts, after: StrykerCounts): ScoreView {
  const same =
    before.detected === after.detected &&
    before.undetected === after.undetected &&
    before.total === after.total;
  return same
    ? { same: true, detected: after.detected, total: after.total }
    : { same: false, before, after };
}

/** Criterion 6.5: heading of fact 1, and its fixed line in the equal case only. */
export function scoreFact(view: ScoreView): { heading: string; line?: string } {
  if (view.same) {
    return {
      heading: `${view.detected} of ${view.total}, before and after.`,
      line: "StrykerJS caught the same share of its own changes in both runs. Its score did not move.",
    };
  }
  return {
    heading: `${view.before.detected} of ${view.before.total} before. ${view.after.detected} of ${view.after.total} after.`,
  };
}

const CHANGES: Record<number, string> = { 1: "one change", 2: "two changes" };
const TIMES: Record<number, string> = { 1: "once", 2: "twice" };

/**
 * Criterion 6.11. Returns the heading, the "StrykerJS made" sentence, the caught sentence (none for Y = 0),
 * the optional story sentence, then the replacements in report order. Undefined when X is 0.
 */
export function lineFact(
  report: MutationTestingReport,
  star: Star,
  neitherSentence?: string,
): string[] | undefined {
  const view = lineFactView(report, star, neitherSentence);
  return view === undefined ? undefined : [view.heading, ...view.sentences, ...view.replacements];
}

/** Criterion 6.11, split into its three kinds of text so that a screen can draw the replacements as code. */
export function lineFactView(
  report: MutationTestingReport,
  star: Star,
  neitherSentence?: string,
): { heading: string; sentences: string[]; replacements: string[] } | undefined {
  const file = report.files[star.file];
  const found = (file?.mutants ?? []).filter(
    (m) =>
      m.requirement === undefined &&
      m.species !== "Oathbreaker" &&
      m.location.start.line === star.line &&
      m.location.end.line === star.line,
  );
  const x = found.length;
  if (x === 0) return undefined;
  const y = found.filter((m) => m.status === "Killed" || m.status === "Timeout").length;

  const heading = `Line ${star.line} was changed ${TIMES[x] ?? `${x} times`}.`;
  const out = [`StrykerJS made ${CHANGES[x] ?? `${x} changes`} on this line.`];
  if (y >= 1) {
    if (y === x)
      out.push(
        x === 1
          ? "The tests caught it."
          : x === 2
            ? "The tests caught both."
            : `The tests caught all ${x}.`,
      );
    else out.push(`The tests caught ${y} of ${x}.`);
  }
  if (neitherSentence !== undefined) out.push(neitherSentence);
  return { heading, sentences: out, replacements: found.map((m) => m.replacement ?? "") };
}

/** Criterion 6.12. C counts the checked claims, never `claimCounts.total`. */
export function claimFact(
  c: ClaimCounts | undefined,
): { heading: string; lines: string[] } | undefined {
  if (c === undefined) return undefined;
  const checked = c.held + c.notHeld;
  const lines = ["A claim is a test annotated as validating a promise."];
  if (c.notHeld > 0) lines.push(`In ${c.notHeld}, that test missed the planted bug.`);
  if (c.notHeldOthersKilledAll > 0) {
    lines.push(`Other tests caught ${c.notHeldOthersKilledAll} of them.`);
  }
  if (c.notHeldOthersDidNot > 0) lines.push(`None caught ${c.notHeldOthersDidNot}.`);
  return {
    heading: `${checked} ${checked === 1 ? "claim" : "claims"} checked. ${c.held} held.`,
    lines,
  };
}

/** Criterion 6.3: groups by the integer prefix of the criterion id, ascending, list order inside. */
export function sealRows(
  coverage: readonly CriterionCoverage[],
): { requirement: number; seals: CriterionCoverage[] }[] {
  const groups = new Map<number, CriterionCoverage[]>();
  for (const c of coverage) {
    const requirement = Number.parseInt(c.criterion.split(".")[0] ?? "", 10);
    const list = groups.get(requirement);
    if (list === undefined) groups.set(requirement, [c]);
    else list.push(c);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => a - b)
    .map(([requirement, seals]) => ({ requirement, seals }));
}
