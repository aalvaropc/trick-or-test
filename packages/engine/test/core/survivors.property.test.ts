// Feature: mcp-server, Property 6: The Survivor_Rows of both kinds are the survivors, each once. Validates: Requirements 11.3, 11.4, 11.10
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import type { MutationTestingReport, ReportMutant } from "../../src/core/report.js";
import { isSpecMutantId } from "../../src/core/run-scope.js";
import { survivorRows } from "../../src/core/survivors.js";
import type { CriterionId, MutantId, MutantResult, Verdict } from "../../src/core/types.js";
import { verdict74 } from "../helpers/run-files-7-4.js";

const criterionArb = fc
  .tuple(fc.integer({ min: 1, max: 9 }), fc.integer({ min: 1, max: 9 }))
  .map(([a, b]) => `${a}.${b}`);
const statusArb = fc.constantFrom(
  "Killed",
  "Survived",
  "Timeout",
  "Ghost",
  "InvalidWitness",
  "CompileError",
  "NotApplicable",
) as fc.Arbitrary<MutantResult["status"]>;

// Spec mutant ids have the form oath-<criterion>-<slug> (at most 60 characters here); mechanical
// ids are 32 hexadecimal characters, as the engine makes them. File paths have at most 40.
const specArb = fc
  .record({
    criterion: criterionArb,
    slug: fc.stringMatching(/^[a-z0-9-]{1,40}$/),
    status: statusArb,
  })
  .map(
    ({ criterion, slug, status }): MutantResult => ({
      id: `oath-${criterion}-${slug}` as MutantId,
      species: "Oathbreaker",
      status,
      requirement: criterion as CriterionId,
      killingTests: [],
    }),
  );
const mechArb = fc.record({ id: fc.stringMatching(/^[0-9a-f]{32}$/), status: statusArb }).map(
  ({ id, status }): MutantResult => ({
    id: id as MutantId,
    species: "Hollow",
    status,
    killingTests: [],
  }),
);

const caseArb = fc
  .record({
    mutants: fc.uniqueArray(fc.oneof(specArb, mechArb), { selector: (m) => m.id, maxLength: 20 }),
    texts: fc.array(fc.tuple(criterionArb, fc.string({ maxLength: 300 })), { maxLength: 6 }),
    files: fc.array(fc.stringMatching(/^[a-z/]{1,40}$/), { minLength: 1, maxLength: 3 }),
    inReport: fc.array(fc.boolean(), { minLength: 20, maxLength: 20 }),
    replacement: fc.string({ maxLength: 200 }),
    line: fc.integer({ min: 1, max: 99_999 }),
  })
  .map(({ mutants, texts, files, inReport, replacement, line }) => {
    const verdict: Verdict = {
      ...verdict74,
      mutants,
      coverage: texts.map(([criterion, text]) => ({
        criterion: criterion as CriterionId,
        status: "unguarded" as const,
        text,
      })),
    };
    const perFile = new Map<string, ReportMutant[]>();
    mutants.forEach((m, i) => {
      if (!inReport[i]) return;
      const file = files[i % files.length] as string;
      const list = perFile.get(file) ?? [];
      list.push({
        id: m.id,
        mutatorName: "M",
        location: { start: { line, column: 1 }, end: { line, column: 2 } },
        status: "Survived",
        replacement,
      });
      perFile.set(file, list);
    });
    const report: MutationTestingReport = {
      schemaVersion: "2",
      thresholds: { high: 80, low: 60 },
      files: Object.fromEntries(
        [...perFile].map(([file, list]) => [
          file,
          { language: "typescript", source: "", mutants: list },
        ]),
      ),
    };
    return { verdict, report };
  });

describe("Property 6: survivor rows", () => {
  it("11.10 the rows of both kinds are the survivors, each once; promise rows are spec mutants", () => {
    fc.assert(
      fc.property(caseArb, ({ verdict, report }) => {
        const promise = survivorRows(verdict, report, "promise");
        const mechanical = survivorRows(verdict, report, "mechanical");
        const ids = [...promise, ...mechanical].map((r) => r.id).sort();
        const survivors = verdict.mutants
          .filter((m) => m.status === "Survived")
          .map((m) => m.id as string)
          .sort();
        expect(ids).toEqual(survivors);
        for (const row of promise) expect(isSpecMutantId(row.id as MutantId)).toBe(true);
      }),
    );
  });

  it("11.10 every row has a Token_Estimate of at most 60", () => {
    fc.assert(
      fc.property(caseArb, ({ verdict, report }) => {
        for (const kind of ["promise", "mechanical"] as const) {
          for (const row of survivorRows(verdict, report, kind)) {
            expect(Math.ceil(JSON.stringify(row).length / 4)).toBeLessThanOrEqual(60);
          }
        }
      }),
    );
  });
});
