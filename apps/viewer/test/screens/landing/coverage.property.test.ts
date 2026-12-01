// Feature: bestiary-story, Property 12: The score branch is exclusive
// **Validates: Requirements 6.2, 6.5**
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { scoreFact, scoreView } from "../../../src/screens/landing-coverage.js";
import { coverageHeading } from "../../../src/screens/landing-text.js";

const small = fc.integer({ min: 0, max: 3 });
const stryker = fc.record({ detected: small, undetected: small, total: small });

describe("landing-coverage properties", () => {
  it("6.2 and 6.5 the Same score branch holds if and only if all three counts are equal", () => {
    fc.assert(
      fc.property(stryker, stryker, (before, after) => {
        const view = scoreView(before, after);
        const equal =
          before.detected === after.detected &&
          before.undetected === after.undetected &&
          before.total === after.total;
        const numbers = { baseline: 1, newTests: 1, killed: 1, guardedBefore: 0, guardedAfter: 1 };
        const heading = coverageHeading(view, numbers);
        const fact = scoreFact(view).heading;

        expect(heading.startsWith("Same score. ")).toBe(equal);
        expect(heading.startsWith("The score moved. ")).toBe(!equal);
        expect(fact === `${after.detected} of ${after.total}, before and after.`).toBe(equal);
      }),
    );
  });
});
