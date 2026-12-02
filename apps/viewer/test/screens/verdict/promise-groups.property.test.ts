// Feature: bestiary-story, Property 18: Promise groups partition the coverage list
import fc from "fast-check";
import { describe, it } from "vitest";
import { computeCoverageView } from "../../../src/bestiary/coverage.js";
import { groupPromises, promiseLegend } from "../../../src/screens/verdict/promise-groups.js";
import { runModel } from "./model-fixtures.js";

const entryArb = fc.record({
  number: fc.integer({ min: 1, max: 5 }),
  status: fc.constantFrom("guarded", "unguarded", "unattacked", "skipped", "other"),
});

describe("Property 18: Promise groups partition the coverage list", () => {
  it("18 rows, group counts and legend counts all add up to the length of the list", () => {
    // **Validates: Requirements 16.8, 16.13**
    fc.assert(
      fc.property(fc.array(entryArb, { maxLength: 30 }), (list) => {
        const model = runModel({
          coverage: list.map((e, i) => ({ criterion: `${e.number}.${i}`, status: e.status })),
        });
        const entries = computeCoverageView(model);
        const groups = groupPromises(entries, undefined);
        const rows = groups.flatMap((g) => g.rows);
        if (rows.length !== list.length) return false;
        if (new Set(rows.map((r) => r.criterion)).size !== list.length) return false;
        const countsOk = groups.every(
          (g) => g.counts.reduce((s, c) => s + c.count, 0) === g.rows.length,
        );
        const legend = promiseLegend(entries).reduce((s, l) => s + l.count, 0);
        return countsOk && legend === list.length;
      }),
    );
  });
});
