import type {
  BaselineTest,
  ClaimCounts,
  HistoryRecord,
  KillClass,
  MutantCounts,
  RequirementTitle,
  StrykerCounts,
  Verdict,
} from "trick-or-test/report";
import type { Mutant, RunModel } from "../../../src/loader/run-model.js";

export type MutantState = Mutant["state"];

export type MutantOptions = {
  /** A planted bug has a criterion id; a stray has none. */
  requirement?: string | undefined;
  state?: MutantState;
  killClass?: KillClass | undefined;
  file?: string;
  line?: number;
};

/** A Mutant of the Run_Model with only the fields the pure Verdict functions read. */
export function mutant(id: string, options: MutantOptions = {}): Mutant {
  const { requirement, state = "survivor", killClass, file = "src/cart.ts", line = 1 } = options;
  const verdictEntry =
    killClass === undefined ? undefined : { id, status: "Killed", killClass, killingTests: [] };
  return {
    id,
    file,
    location: { start: { line, column: 1 }, end: { line, column: 2 } },
    mutatorName: requirement === undefined ? "EqualityOperator" : "SpecMutant",
    reportStatus: "Survived",
    statusReason: undefined,
    original: undefined,
    replacement: undefined,
    requirement,
    verdictEntry,
    species: requirement === undefined ? "Borderling" : "Oathbreaker",
    state,
  } as unknown as Mutant;
}

/** Mutants named `m0`, `m1`, … in the order given. */
export function mutantsOf(list: readonly MutantOptions[]): Mutant[] {
  return list.map((o, i) => mutant(`m${i}`, o));
}

export type CoverageInput = {
  criterion: string;
  status: string;
  reason?: string;
  text?: string;
};

export function baselineTest(
  id: string,
  kind: "property" | "example" = "example",
  claims?: BaselineTest["claims"],
): BaselineTest {
  return (claims === undefined ? { id, kind } : { id, kind, claims }) as unknown as BaselineTest;
}

export type MetadataInput = {
  specName?: string;
  gitCommit?: string;
  timestamp?: string;
};

export type RunOptions = {
  /** `false` builds a Run with no Verdict_File. Default true. */
  verdict?: boolean;
  mutants?: Mutant[];
  coverage?: CoverageInput[];
  requirements?: RequirementTitle[];
  baselineTests?: BaselineTest[];
  claimCounts?: ClaimCounts;
  mutantCounts?: MutantCounts;
  strykerCounts?: StrykerCounts;
  /** Default `{}`: a Verdict_File whose metadata holds none of the optional parts. */
  metadata?: MetadataInput;
  history?: HistoryRecord[];
};

/** A Run_Model. Every optional field of the Verdict_File is absent unless the option gives it. */
export function runModel(options: RunOptions = {}): RunModel {
  const verdict =
    options.verdict === false
      ? undefined
      : ({
          coverage: options.coverage ?? [],
          mutants: [],
          witnesses: {},
          ignoreStaticRetried: false,
          metadata: options.metadata ?? {},
          ...(options.requirements === undefined ? {} : { requirements: options.requirements }),
          ...(options.baselineTests === undefined ? {} : { baselineTests: options.baselineTests }),
          ...(options.claimCounts === undefined ? {} : { claimCounts: options.claimCounts }),
          ...(options.mutantCounts === undefined ? {} : { mutantCounts: options.mutantCounts }),
          ...(options.strykerCounts === undefined ? {} : { strykerCounts: options.strykerCounts }),
        } as unknown as Verdict);
  return {
    report: { files: {} },
    verdict,
    history: options.history ?? [],
    ignoredVerdictEntryCount: 0,
    mutants: options.mutants ?? [],
  } as unknown as RunModel;
}

export function strykerCounts(detected: number, undetected: number, total: number): StrykerCounts {
  return { detected, undetected, total };
}
