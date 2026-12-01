// Feature: bestiary-story, Property 7: Step text pluralises over every count
// **Validates: Requirements 2.1, 3.2, 3.3, 3.4**
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import type { Numbers } from "../../../src/screens/landing-select-star.js";
import {
  headline,
  stepHeading,
  stepLine,
  underCreature,
} from "../../../src/screens/landing-text.js";

const count = fc.oneof(fc.integer({ min: 0, max: 3 }), fc.nat({ max: 100000 }));
const numbersArb = fc.record({
  baseline: count,
  newTests: count,
  killed: count,
  guardedBefore: count,
  guardedAfter: count,
});

const printed = (texts: readonly string[]): number[] =>
  texts.flatMap((t) => (t.match(/\d+/g) ?? []).map(Number));

const allTexts = (n: Numbers): string[] => {
  const [a, b] = headline(n);
  const out = [a, b];
  for (const step of ["broken", "unnoticed", "caught"] as const) {
    out.push(stepHeading(step, n, undefined), stepLine(step, n));
    const u = underCreature(step, "x", n);
    out.push(u.label, u.sub);
  }
  return out;
};

describe("Property 7: Step text pluralises over every count", () => {
  it("2.1 and 3.4 the singular form is used if and only if the count is 1", () => {
    fc.assert(
      fc.property(numbersArb, (n) => {
        const survived = underCreature("unnoticed", "x", n).sub;
        expect(survived).toBe(
          n.baseline === 1 ? `survived 1 test` : `survived ${n.baseline} tests`,
        );
        const killed = underCreature("caught", "x", n).sub;
        expect(killed).toBe(
          n.killed === 1 ? "killed by 1 new test" : `killed by ${n.killed} new tests`,
        );
      }),
    );
  });

  it("3.3 the Caught heading follows the first matching rule", () => {
    fc.assert(
      fc.property(numbersArb, (n) => {
        const { killed: k, newTests: m } = n;
        const expected =
          k === 0
            ? `0 of ${m} new tests catch the bug: all pass while it is in place.`
            : m === 1
              ? "1 of 1 new test catches the bug: it fails while it is in place."
              : k === 1
                ? `1 of ${m} new tests catches the bug: it fails while it is in place.`
                : `${k} of ${m} new tests catch the bug: they fail while it is in place.`;
        expect(stepHeading("caught", n, undefined)).toBe(expected);
      }),
    );
  });

  it("3.2 every printed number is one of N, M, K, A, B", () => {
    fc.assert(
      fc.property(numbersArb, (n) => {
        const allowed = new Set([
          n.baseline,
          n.newTests,
          n.killed,
          n.guardedBefore,
          n.guardedAfter,
        ]);
        for (const num of printed(allTexts(n))) expect(allowed.has(num)).toBe(true);
      }),
    );
  });
});
