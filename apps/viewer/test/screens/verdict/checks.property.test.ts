// Feature: bestiary-story, Property 17: The numbers of the check band never grow
import fc from "fast-check";
import { describe, it } from "vitest";
import { buildChecks } from "../../../src/screens/verdict/checks.js";

const n = fc.integer({ min: 0, max: 50 });

describe("Property 17: The numbers of the check band never grow", () => {
  it("17 four integers, the first equal to A, each at most the one before and at least 0", () => {
    // **Validates: Requirements 16.4, 16.5**
    fc.assert(
      fc.property(fc.tuple(n, n, n, n, n, n, n), (t) => {
        const [Killed, Survived, Timeout, Ghost, InvalidWitness, CompileError, NotApplicable] = t;
        const a = t.reduce((x, y) => x + y, 0);
        const band = buildChecks({
          spec: { Killed, Survived, Timeout, Ghost, InvalidWitness, CompileError, NotApplicable },
          twinsMerged: 0,
        });
        if (a < 1) return band === undefined;
        if (band === undefined || band.numbers.length !== 4) return false;
        const values = band.numbers.map((x) => x.value);
        return (
          values[0] === a &&
          values.every(
            (v, i) => Number.isInteger(v) && v >= 0 && (i === 0 || v <= (values[i - 1] ?? -1)),
          )
        );
      }),
    );
  });
});
