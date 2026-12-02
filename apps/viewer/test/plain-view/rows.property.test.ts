// Feature: bestiary-story, Property 38: The Plain_Table holds one row per Mutant, and Kind of change and Caught by are total

import * as fc from "fast-check";
import { killClassSchema, reportStatusSchema, speciesSchema } from "trick-or-test/report";
import { describe, expect, it } from "vitest";
import type { Mutant, RunModel } from "../../src/loader/run-model.js";
import { caughtByText } from "../../src/plain-view/caught-by.js";
import { buildRows } from "../../src/plain-view/columns.js";
import { kindOfChangeText } from "../../src/plain-view/kind-of-change.js";

const mutantArb = (index: number): fc.Arbitrary<Mutant> =>
  fc
    .record({
      species: fc.constantFrom(...speciesSchema.options),
      reportStatus: fc.constantFrom(...reportStatusSchema.options),
      state: fc.constantFrom(
        "survivor" as const,
        "killed" as const,
        "in-the-dark" as const,
        "ghost" as const,
        "not-counted" as const,
      ),
      killClass: fc.option(fc.constantFrom(...killClassSchema.options), { nil: undefined }),
      line: fc.integer({ min: 1, max: 200 }),
    })
    .map(
      (v): Mutant => ({
        id: `m${index}`,
        file: "src/a.ts",
        location: { start: { line: v.line, column: 1 }, end: { line: v.line, column: 2 } },
        mutatorName: "EqualityOperator",
        reportStatus: v.reportStatus,
        statusReason: undefined,
        original: undefined,
        replacement: undefined,
        requirement: undefined,
        verdictEntry:
          v.killClass === undefined
            ? undefined
            : ({ id: `m${index}`, killClass: v.killClass } as unknown as Mutant["verdictEntry"]),
        species: v.species,
        state: v.state,
      }),
    );

// Only `mutants` is read by buildRows.
const runArb: fc.Arbitrary<RunModel> = fc
  .integer({ min: 0, max: 15 })
  .chain((n) => fc.tuple(...Array.from({ length: n }, (_, i) => mutantArb(i))))
  .map((mutants) => ({ mutants }) as unknown as RunModel);

describe("Plain_Table rows and texts", () => {
  it("33.6 33.14 buildRows gives one row for each Mutant, ghosts and not-counted ones included", () => {
    fc.assert(
      fc.property(runArb, (model) => {
        const rows = buildRows(model);
        expect(rows.map((r) => r.mutantId)).toEqual(model.mutants.map((m) => m.id));
      }),
    );
  });

  it("33.13 kindOfChangeText is non-empty for every Species", () => {
    fc.assert(
      fc.property(fc.constantFrom(...speciesSchema.options), (species) => {
        expect(kindOfChangeText(species).length).toBeGreaterThan(0);
      }),
    );
  });

  it("33.6 caughtByText is non-empty if and only if the class is both, properties-only or examples-only", () => {
    fc.assert(
      fc.property(
        fc.option(fc.constantFrom(...killClassSchema.options), { nil: undefined }),
        (killClass) => {
          const named =
            killClass === "both" ||
            killClass === "properties-only" ||
            killClass === "examples-only";
          expect(caughtByText(killClass) !== "").toBe(named);
        },
      ),
    );
  });
});
