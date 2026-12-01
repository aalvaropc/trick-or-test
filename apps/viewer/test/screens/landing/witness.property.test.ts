// Feature: bestiary-story, Property 9: Witness rows follow the expected value
// Validates: Requirements 5.2, 5.10
import { isDeepStrictEqual } from "node:util";
import * as fc from "fast-check";
import type { VerdictWitness } from "trick-or-test/report";
import { describe, it } from "vitest";
import { witnessView } from "../../../src/screens/landing-witness.js";

const jsonObject = fc
  .dictionary(fc.string({ minLength: 1, maxLength: 3 }), fc.jsonValue({ maxDepth: 2 }), {
    maxKeys: 5,
  })
  .map((o) => JSON.parse(JSON.stringify(o)) as Record<string, unknown>);

describe("witnessView", () => {
  it("5.2 rows follow the expected value's keys and differ exactly when values are not deeply equal", () => {
    fc.assert(
      fc.property(jsonObject, jsonObject, (expected, mutated) => {
        const w = {
          from: "src/a.ts",
          export: "f",
          args: [],
          expected,
          mutatedOutcome: { kind: "value", value: mutated },
        } as unknown as VerdictWitness;
        const view = witnessView(w);
        if (view.kind !== "table") return false;
        const keys = Object.keys(expected);
        if (
          !isDeepStrictEqual(
            view.rows.map((r) => r.field),
            keys,
          )
        )
          return false;
        return view.rows.every((row) => {
          const inMutated = Object.hasOwn(mutated, row.field);
          return (
            row.differs ===
            !(inMutated && isDeepStrictEqual(expected[row.field], mutated[row.field]))
          );
        });
      }),
    );
  });
});
