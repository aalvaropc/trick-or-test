// The summary of a finished run for an agent: counts, unguarded criteria and refused Spec_Mutants
// (mcp-server Requirement 6). Every value is read from the Run_Files. Pure: no `node:` import.
import { cutText } from "./cut-text.js";
import { isRejectedStatus, REJECTED_FIX, type RejectedStatus, rejectedReason } from "./rejected.js";
import type { MutationTestingReport } from "./report.js";
import { indexReportMutants } from "./report-index.js";
import { scopeOf } from "./run-scope.js";
import { computeMutantCounts } from "./totals.js";
import type { MutantStatus, SpecMutant, StatusCounts, Verdict } from "./types.js";

/** The longest criterion text of an unguarded entry. */
export const UNGUARDED_TEXT_MAX = 160;

export type NonZeroCounts = Partial<Record<MutantStatus, number>>;

export interface SummaryCounts {
  readonly spec: NonZeroCounts;
  readonly mechanical?: NonZeroCounts;
  readonly twinsMerged?: number;
}

export interface UnguardedEntry {
  readonly criterion: string;
  readonly text: string;
  readonly survivors: string[];
}

export interface RejectedEntry {
  readonly id: string;
  readonly status: RejectedStatus;
  readonly reason: string;
  readonly fix: string;
}

export interface RunSummary {
  readonly counts: SummaryCounts;
  /** Every unguarded criterion, in the order of `coverage`. */
  readonly unguarded: UnguardedEntry[];
  /** Every refused Spec_Mutant, sorted by id. */
  readonly rejected: RejectedEntry[];
}

const OATHBREAKER = "Oathbreaker";

const nonZero = (counts: StatusCounts): NonZeroCounts =>
  Object.fromEntries(Object.entries(counts).filter(([, n]) => n > 0)) as NonZeroCounts;

const byText = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

/** Summarises a Verdict_File with its Mutation_Report and the Spec_Mutant files of its spec. */
export const runSummary = (
  verdict: Verdict,
  report: MutationTestingReport | undefined,
  specMutants: readonly SpecMutant[],
): RunSummary => {
  // A Verdict_File without mutantCounts is counted by the function that writes the field (8.22).
  const mutantCounts =
    verdict.mutantCounts ??
    computeMutantCounts(
      verdict.mutants.map((m) => ({
        kind: m.species === OATHBREAKER ? ("spec" as const) : ("mechanical" as const),
        status: m.status,
      })),
      0,
      scopeOf(verdict.metadata),
    );
  const counts: SummaryCounts = {
    spec: nonZero(mutantCounts.spec),
    ...(mutantCounts.mechanical === undefined
      ? {}
      : { mechanical: nonZero(mutantCounts.mechanical) }),
    ...(mutantCounts.twinsMerged > 0 ? { twinsMerged: mutantCounts.twinsMerged } : {}),
  };

  const unguarded = verdict.coverage
    .filter((c) => c.status === "unguarded")
    .map((c) => ({
      criterion: c.criterion as string,
      text: cutText(c.text ?? "", UNGUARDED_TEXT_MAX),
      survivors: verdict.mutants
        .filter(
          (m) =>
            m.species === OATHBREAKER && m.requirement === c.criterion && m.status === "Survived",
        )
        .map((m) => m.id as string)
        .sort(byText),
    }));

  const reportIndex = indexReportMutants(report);
  const whyOf = new Map(specMutants.map((m) => [m.id as string, m.why]));
  const rejected = verdict.mutants
    .filter((m) => m.species === OATHBREAKER)
    .flatMap((m): RejectedEntry[] => {
      if (!isRejectedStatus(m.status)) return [];
      const description = reportIndex.get(m.id)?.mutant.description;
      const why = whyOf.get(m.id);
      return [
        {
          id: m.id,
          status: m.status,
          reason: rejectedReason({
            status: m.status,
            ...(description === undefined ? {} : { description }),
            ...(why === undefined ? {} : { why }),
            ...(m.invalidWitness === undefined ? {} : { invalidWitness: m.invalidWitness }),
          }),
          fix: REJECTED_FIX[m.status],
        },
      ];
    })
    .sort((a, b) => byText(a.id, b.id));

  return { counts, unguarded, rejected };
};
