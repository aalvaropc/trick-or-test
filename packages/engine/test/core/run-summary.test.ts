import { describe, expect, it } from "vitest";
import { runSummary } from "../../src/core/run-summary.js";
import type { CriterionId, MutantId, Verdict } from "../../src/core/types.js";
import {
  ID_2_1,
  ID_7_4,
  report74,
  specMutant21,
  specMutant74,
  TEXT_7_4,
  verdict74,
} from "../helpers/run-files-7-4.js";

describe("runSummary", () => {
  it("6.2 counts are the mutantCounts of the Verdict_File without the zero statuses", () => {
    expect(runSummary(verdict74, report74, [specMutant74, specMutant21]).counts).toEqual({
      spec: { Killed: 1, Survived: 1, NotApplicable: 1 },
      mechanical: { Survived: 1 },
    });
  });

  it("6.2 twinsMerged is given only above 0, and mechanical only when the Verdict_File has it", () => {
    const counts = runSummary(
      {
        ...verdict74,
        mutantCounts: {
          spec: {
            Killed: 2,
            Survived: 0,
            Timeout: 0,
            Ghost: 0,
            InvalidWitness: 0,
            CompileError: 0,
            NotApplicable: 0,
          },
          twinsMerged: 3,
        },
      },
      report74,
      [],
    ).counts;
    expect(counts).toEqual({ spec: { Killed: 2 }, twinsMerged: 3 });
  });

  it("6.2 a Verdict_File without mutantCounts is counted with computeMutantCounts", () => {
    const { mutantCounts: _none, ...withoutCounts } = verdict74;
    expect(runSummary(withoutCounts, report74, []).counts).toEqual({
      spec: { Killed: 1, Survived: 1, NotApplicable: 1 },
      mechanical: { Survived: 1 },
    });
  });

  it("6.3 unguarded: the unguarded criteria in the order of coverage with their sorted survivors", () => {
    expect(runSummary(verdict74, report74, [specMutant74]).unguarded).toEqual([
      { criterion: "7.4", text: TEXT_7_4, survivors: [ID_7_4] },
    ]);
  });

  it("6.3 the criterion text is cut to 160 characters with …, and survivors are sorted", () => {
    const verdict: Verdict = {
      ...verdict74,
      coverage: [
        { criterion: "1.1" as CriterionId, status: "unguarded", text: "t".repeat(200) },
        { criterion: "1.2" as CriterionId, status: "unguarded" },
      ],
      mutants: [
        {
          id: "oath-1.1-b" as MutantId,
          species: "Oathbreaker",
          status: "Survived",
          requirement: "1.1" as CriterionId,
          killingTests: [],
        },
        {
          id: "oath-1.1-a" as MutantId,
          species: "Oathbreaker",
          status: "Survived",
          requirement: "1.1" as CriterionId,
          killingTests: [],
        },
        {
          id: "oath-1.2-a" as MutantId,
          species: "Oathbreaker",
          status: "Survived",
          requirement: "1.2" as CriterionId,
          killingTests: [],
        },
      ],
    };
    expect(runSummary(verdict, report74, []).unguarded).toEqual([
      { criterion: "1.1", text: `${"t".repeat(159)}…`, survivors: ["oath-1.1-a", "oath-1.1-b"] },
      { criterion: "1.2", text: "", survivors: ["oath-1.2-a"] },
    ]);
  });

  it("6.4 rejected: the refused spec mutants sorted by id, with reason and fix", () => {
    expect(runSummary(verdict74, report74, [specMutant74, specMutant21]).rejected).toEqual([
      {
        id: ID_2_1,
        status: "NotApplicable",
        reason: "original text appears 0 times in src/percent.ts, expected 1",
        fix: "Copy original from the current source, character for character, so that it occurs exactly once in file.",
      },
    ]);
  });

  it("6.4 only the four refused statuses of spec mutants are rejected", () => {
    const verdict: Verdict = {
      ...verdict74,
      mutants: [
        {
          id: "oath-1.1-z" as MutantId,
          species: "Oathbreaker",
          status: "Ghost",
          requirement: "1.1" as CriterionId,
          killingTests: [],
        },
        {
          id: "oath-1.1-y" as MutantId,
          species: "Oathbreaker",
          status: "Timeout",
          requirement: "1.1" as CriterionId,
          killingTests: [],
        },
        {
          id: "oath-1.1-x" as MutantId,
          species: "Oathbreaker",
          status: "CompileError",
          requirement: "1.1" as CriterionId,
          killingTests: [],
        },
        { id: "abc" as MutantId, species: "Hollow", status: "CompileError", killingTests: [] },
      ],
    };
    expect(runSummary(verdict, undefined, []).rejected.map((r) => [r.id, r.status])).toEqual([
      ["oath-1.1-x", "CompileError"],
      ["oath-1.1-z", "Ghost"],
    ]);
  });
});
