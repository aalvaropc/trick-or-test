import type { BaselineTest, VerdictWitness } from "trick-or-test/report";
import { computeCoverageView } from "../../bestiary/coverage.js";
import type { CreatureState } from "../../bestiary/state.js";
import type { Mutant, RunModel } from "../../loader/run-model.js";
import { autopsyBreadcrumb, type BreadcrumbItem, requirementNumber } from "./autopsy-breadcrumb.js";
import { type AutopsySubject, autopsyHeadline } from "./autopsy-headline.js";
import { buildPlateView, type PlateView } from "./autopsy-plate.js";
import { buildPromiseView, type PromiseView } from "./autopsy-promise.js";
import { buildProofView, type ProofView } from "./autopsy-proof.js";
import { buildCaughtBy, type CaughtByNoNames, type CaughtByView } from "./caught-by.js";
import { buildChangeBox, type ChangeBox } from "./change-box.js";
import { buildClaimTests, type ClaimTestView, claimTestsHeading } from "./claim-tests.js";
import { buildCoveredBy, type CoveredByView } from "./covered-by.js";
import { buildStrayCountSentence, type SameLineStray, sameLineStrays } from "./same-line-strays.js";

/** Most test names the Specimen screen lists (7.5, 7.6). */
export const MAX_TEST_NAMES = 50;

type WitnessOutcome = NonNullable<VerdictWitness["mutatedOutcome"]>;

export type OutcomeView = { kind: WitnessOutcome["kind"]; text: string };

export type TestList = {
  /** At most MAX_TEST_NAMES names. */
  names: string[];
  /** Names beyond the limit, not shown. */
  hidden: number;
};

/** Renders any JSON-ish value as text. Never throws. */
export const formatValue = (value: unknown): string => {
  try {
    return JSON.stringify(value) ?? String(value);
  } catch {
    return String(value);
  }
};

export const outcomeView = (outcome: WitnessOutcome): OutcomeView => {
  switch (outcome.kind) {
    case "value":
      return { kind: "value", text: formatValue(outcome.value) };
    case "error":
      return { kind: "error", text: outcome.className };
    case "timeout":
      return { kind: "timeout", text: outcome.message };
    case "no-outcome":
      return { kind: "no-outcome", text: outcome.message };
  }
};

export type AutopsyView = {
  subject: AutopsySubject;
  mutant: Mutant;
  headline: string;
  breadcrumb: BreadcrumbItem[];
  plate: PlateView;
  /** Undefined for a not-counted Bug: no creature is drawn (23.1). */
  creatureState: CreatureState | undefined;
  promise: PromiseView | undefined;
  /** The description of the Mutation_Report entry, absent when empty (24.2). */
  description: string | undefined;
  changeBox: ChangeBox;
  sameLineStrays: SameLineStray[];
  /** The count sentence of 24.9, absent for an other bug and a Run with no counted stray. */
  strayNote: string | undefined;
  proof: ProofView | undefined;
  claimTests: { heading: string; rows: ClaimTestView[] } | undefined;
  caughtBy: CaughtByView | CaughtByNoNames | undefined;
  coveredBy: CoveredByView | undefined;
};

const witnessOf = (run: RunModel, id: string): VerdictWitness | undefined =>
  Object.entries(run.verdict?.witnesses ?? {}).find(([key]) => key === id)?.[1] as
    | VerdictWitness
    | undefined;

/** The original and the mutated text of the changed lines, when the report holds the source. */
const changedText = (
  source: string,
  m: Mutant,
): { original: string | undefined; mutated: string | undefined } => {
  const { start, end } = m.location;
  const lines = source.split(/\r?\n/);
  const first = lines[start.line - 1];
  const last = lines[end.line - 1];
  if (source === "" || first === undefined || last === undefined || end.line < start.line) {
    return { original: undefined, mutated: undefined };
  }
  return {
    original: lines.slice(start.line - 1, end.line).join("\n"),
    mutated:
      m.replacement === undefined
        ? undefined
        : first.slice(0, start.column - 1) + m.replacement + last.slice(end.column - 1),
  };
};

/**
 * Builds everything the Autopsy screen shows for one Bug (Requirements 22 to 26). Pure. Undefined
 * for an unknown id (22.7).
 */
export const buildAutopsyView = (run: RunModel, mutantId: string): AutopsyView | undefined => {
  const mutant = run.mutants.find((m) => m.id === mutantId);
  if (mutant === undefined) return undefined;

  const reportMutant = run.report.files[mutant.file]?.mutants.find((m) => m.id === mutantId);
  const source = run.report.files[mutant.file]?.source;
  const subject: AutopsySubject =
    mutant.requirement === undefined
      ? { kind: "other", file: mutant.file, line: mutant.location.start.line }
      : { kind: "planted", criterionId: mutant.requirement };
  const state = mutant.state;

  const verdictTests = mutant.verdictEntry?.killingTests ?? [];
  const killing: readonly string[] =
    verdictTests.length > 0 ? verdictTests : (reportMutant?.killedBy ?? []);
  const timedOut = mutant.reportStatus === "Timeout";

  const baselineRaw: unknown = run.verdict?.baselineTests;
  const baseline: readonly BaselineTest[] | undefined = Array.isArray(baselineRaw)
    ? (baselineRaw as BaselineTest[])
    : undefined;
  const requirements = run.verdict?.requirements;
  const requirementTitle =
    subject.kind === "planted"
      ? requirements?.find((r) => String(r.requirement) === requirementNumber(subject.criterionId))
          ?.title
      : undefined;
  const coverage =
    subject.kind === "planted"
      ? computeCoverageView(run).find((c) => c.criterion === subject.criterionId)
      : undefined;

  const { mutated } = changedText(source ?? "", mutant);
  const { start, end } = mutant.location;
  const claimViews =
    subject.kind === "planted" && baseline !== undefined
      ? buildClaimTests(subject.criterionId, baseline, killing, state)
      : [];

  const strays = sameLineStrays(subject, mutant.file, start.line, end.line, run.mutants, source);
  const runHasCountedStray = run.mutants.some(
    (m) =>
      m.requirement === undefined &&
      (m.state === "survivor" || m.state === "killed" || m.state === "in-the-dark"),
  );

  return {
    subject,
    mutant,
    headline: autopsyHeadline(subject, state, killing.length, timedOut),
    breadcrumb: autopsyBreadcrumb(subject, requirementTitle, mutant.id),
    plate: buildPlateView(mutant.species, state, coverage, killing.length, baseline?.length),
    creatureState: state === "not-counted" ? undefined : state,
    promise: buildPromiseView(subject, coverage, requirementTitle),
    description:
      typeof reportMutant?.description === "string" && reportMutant.description !== ""
        ? reportMutant.description
        : undefined,
    changeBox: buildChangeBox(
      mutant.file,
      mutant.location,
      mutant.original,
      mutated,
      mutant.replacement,
      source,
    ),
    sameLineStrays: strays,
    strayNote:
      subject.kind === "planted" && runHasCountedStray
        ? buildStrayCountSentence(strays.length)
        : undefined,
    proof: buildProofView(witnessOf(run, mutantId)),
    claimTests:
      subject.kind === "planted" && claimViews.length > 0
        ? { heading: claimTestsHeading(claimViews.length, subject.criterionId), rows: claimViews }
        : undefined,
    caughtBy:
      state === "killed"
        ? buildCaughtBy(killing, baseline, mutant.verdictEntry?.killClass, timedOut)
        : undefined,
    coveredBy: buildCoveredBy(reportMutant?.coveredBy, state),
  };
};
