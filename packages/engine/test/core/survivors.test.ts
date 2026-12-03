import { describe, expect, it } from "vitest";
import { survivorRows } from "../../src/core/survivors.js";
import type { CriterionId, MutantId, Verdict } from "../../src/core/types.js";
import { ID_7_4, ID_MECH, report74, TEXT_7_4, verdict74 } from "../helpers/run-files-7-4.js";

const survived = (id: string, requirement?: string) => ({
  id: id as MutantId,
  species: requirement === undefined ? ("Hollow" as const) : ("Oathbreaker" as const),
  status: "Survived" as const,
  killingTests: [],
  ...(requirement === undefined ? {} : { requirement: requirement as CriterionId }),
});

describe("survivorRows", () => {
  it("11.3 a promise row is id, criterion, file, line and the criterion text", () => {
    expect(survivorRows(verdict74, report74, "promise")).toEqual([
      { id: ID_7_4, criterion: "7.4", file: "src/price.ts", line: 24, text: TEXT_7_4 },
    ]);
  });

  it("11.4 a mechanical row is id, species, file, line and the replacement", () => {
    expect(survivorRows(verdict74, report74, "mechanical")).toEqual([
      { id: ID_MECH, species: "Hollow", file: "src/price.ts", line: 10, replacement: "1 - 2" },
    ]);
  });

  it("11.3 promise rows follow the position of their criterion in coverage, then the id", () => {
    const verdict: Verdict = {
      ...verdict74,
      coverage: [
        { criterion: "2.1" as CriterionId, status: "unguarded" },
        { criterion: "1.1" as CriterionId, status: "unguarded" },
      ],
      mutants: [
        survived("oath-1.1-a", "1.1"),
        survived("oath-2.1-b", "2.1"),
        survived("oath-2.1-a", "2.1"),
      ],
    };
    expect(survivorRows(verdict, report74, "promise").map((r) => r.id)).toEqual([
      "oath-2.1-a",
      "oath-2.1-b",
      "oath-1.1-a",
    ]);
  });

  it("11.4 mechanical rows are ordered by file, line and id", () => {
    const verdict: Verdict = {
      ...verdict74,
      mutants: [survived("c"), survived("b"), survived("a")],
    };
    const at = (id: string, line: number) => ({
      id,
      mutatorName: "M",
      location: { start: { line, column: 1 }, end: { line, column: 2 } },
      status: "Survived" as const,
      replacement: "r",
    });
    const report = {
      ...report74,
      files: {
        "src/b.ts": { language: "typescript", source: "", mutants: [at("a", 1)] },
        "src/a.ts": { language: "typescript", source: "", mutants: [at("c", 5), at("b", 5)] },
      },
    };
    expect(survivorRows(verdict, report, "mechanical").map((r) => [r.id, r.file, r.line])).toEqual([
      ["b", "src/a.ts", 5],
      ["c", "src/a.ts", 5],
      ["a", "src/b.ts", 1],
    ]);
  });

  it("11.3 the text is cut to at most 100 characters, and 11.4 the replacement to at most 60", () => {
    const verdict: Verdict = {
      ...verdict74,
      coverage: [{ criterion: "7.4" as CriterionId, status: "unguarded", text: "x".repeat(150) }],
    };
    expect(survivorRows(verdict, report74, "promise")[0]?.text).toBe(`${"x".repeat(99)}…`);
    const report = structuredClone(report74);
    const mech = report.files["src/price.ts"]?.mutants[0];
    if (mech !== undefined) mech.replacement = "r".repeat(90);
    expect(survivorRows(verdict74, report, "mechanical")[0]?.replacement).toBe(
      `${"r".repeat(59)}…`,
    );
  });

  it('11.5 a mutant that the Mutation_Report lacks gets file "" and line 0', () => {
    expect(survivorRows(verdict74, undefined, "promise")[0]).toMatchObject({ file: "", line: 0 });
  });

  it("11.10 each row of the 7.4 run fits 60 tokens", () => {
    for (const kind of ["promise", "mechanical"] as const) {
      for (const row of survivorRows(verdict74, report74, kind)) {
        expect(Math.ceil(JSON.stringify(row).length / 4)).toBeLessThanOrEqual(60);
      }
    }
  });
});
