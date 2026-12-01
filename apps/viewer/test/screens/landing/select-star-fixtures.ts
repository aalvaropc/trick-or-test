import type {
  BaselineTest,
  CriterionCoverage,
  MutantResult,
  MutationTestingReport,
  Verdict,
} from "trick-or-test/report";
import type { Mutant, RunModel } from "../../../src/loader/run-model.js";

type Status = MutantResult["status"];

export type MutantSpec = {
  id: string;
  status: Status;
  requirement?: string | undefined;
  killingTests?: string[];
  line?: number;
};

export const test = (id: string, kind: "property" | "example" = "example"): BaselineTest =>
  ({ id, kind }) as BaselineTest;

export type RunSpec = {
  mutants: MutantSpec[];
  tests?: BaselineTest[];
  coverage?: { criterion: string; status: CriterionCoverage["status"] }[];
  requirements?: { requirement: number; title: string }[];
};

/** Builds a RunModel by hand: only the fields selectStar reads are filled in. */
export function run(spec: RunSpec): RunModel {
  const verdict = {
    coverage: (spec.coverage ?? []) as CriterionCoverage[],
    mutants: spec.mutants.map(
      (m) =>
        ({
          id: m.id,
          species: "Oathbreaker",
          status: m.status,
          ...(m.requirement === undefined ? {} : { requirement: m.requirement }),
          killingTests: m.killingTests ?? [],
        }) as unknown as MutantResult,
    ),
    witnesses: {},
    ignoreStaticRetried: false,
    metadata: {},
    baselineTests: spec.tests ?? [],
    requirements: spec.requirements ?? [{ requirement: 7, title: "Tax and Total" }],
  } as unknown as Verdict;
  const mutants = spec.mutants.map(
    (m) =>
      ({
        id: m.id,
        file: "src/a.ts",
        location: {
          start: { line: m.line ?? 3, column: 1 },
          end: { line: m.line ?? 3, column: 5 },
        },
        original: "a >= b",
        replacement: "a > b",
      }) as unknown as Mutant,
  );
  return {
    report: {} as MutationTestingReport,
    verdict,
    history: [],
    ignoredVerdictEntryCount: 0,
    mutants,
  };
}
