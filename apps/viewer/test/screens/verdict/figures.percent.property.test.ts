// Feature: bestiary-story, Property 23: The percent is the exact half-up value
import fc from "fast-check";
import { describe, it } from "vitest";
import { formatPercent } from "../../../src/screens/verdict/figures.js";

// Totals and detected counts that reach the ties (D x 1000 / T ends in .5) and the ends.
const pairArb = fc.oneof(
  fc
    .integer({ min: 1, max: 5000 })
    .chain((t) => fc.tuple(fc.integer({ min: 0, max: t }), fc.constant(t))),
  fc.integer({ min: 1, max: 300 }).chain((k) => {
    const t = 16 * k;
    return fc.tuple(fc.integer({ min: 0, max: t }), fc.constant(t));
  }),
  fc.constantFrom<[number, number]>([0, 1], [1, 1], [1, 16], [3, 16], [1, 8], [1, 2]),
);

describe("Property 23: The percent is the exact half-up value", () => {
  it("23 the text has one decimal and its tenths are the nearest to 1000 D over T, ties up", () => {
    // **Validates: Requirements 14.9**
    fc.assert(
      fc.property(pairArb, ([d, t]) => {
        const text = formatPercent(d, t);
        if (!/^\d+\.\d$/.test(text)) return false;
        const tenths = Number(text.replace(".", ""));
        // Nearest tenth, a tie going up: (2 tenths - 1) T <= 2000 D < (2 tenths + 1) T.
        return (2 * tenths - 1) * t <= 2000 * d && 2000 * d < (2 * tenths + 1) * t;
      }),
    );
  });
});
