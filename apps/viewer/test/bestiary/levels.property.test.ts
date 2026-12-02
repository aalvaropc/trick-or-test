// Feature: bestiary-story, Property 41: The level follows the render size and the state
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { levelFor, sizeLevel } from "../../src/bestiary/levels.js";

const renderSizes = fc.oneof(
  fc.double({ noNaN: false, noDefaultInfinity: false }),
  fc.integer({ min: -10, max: 300 }),
  fc.constantFrom(79, 79.5, 80, 199, 199.5, 200, 0, -0, undefined),
  fc.constantFrom(Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY),
);
const states = fc.constantFrom("survivor", "killed", "in-the-dark", "ghost" as const);

describe("Property 41", () => {
  it("37.3 sizeLevel is L when absent, not finite or at least 200, M from 80 to 199 and S under 80", () => {
    fc.assert(
      fc.property(renderSizes, (size) => {
        const expected =
          size === undefined || !Number.isFinite(size) || size >= 200
            ? "L"
            : size >= 80
              ? "M"
              : "S";
        expect(sizeLevel(size)).toBe(expected);
      }),
    );
  });

  it("37.4 levelFor follows sizeLevel and turns L into M for in-the-dark and ghost only", () => {
    fc.assert(
      fc.property(renderSizes, states, (size, state) => {
        const base = sizeLevel(size);
        const dim = state === "in-the-dark" || state === "ghost";
        expect(levelFor(size, state)).toBe(dim && base === "L" ? "M" : base);
      }),
    );
  });
});
