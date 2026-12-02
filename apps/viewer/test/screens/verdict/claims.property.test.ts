// Feature: bestiary-story, Property 21: The claims sentence follows the first matching rule
import fc from "fast-check";
import { describe, it } from "vitest";
import { claimsSentence } from "../../../src/screens/verdict/claims.js";

const n = fc.integer({ min: 0, max: 40 });

describe("Property 21: The claims sentence follows the first matching rule", () => {
  it("21 the rule, the numbers printed, the singular and the length", () => {
    // **Validates: Requirements 16.15, 16.16**
    fc.assert(
      fc.property(n, n, n, n, (held, f, x, y) => {
        const sentence = claimsSentence({
          total: held + f + 5,
          held,
          notHeld: f,
          unchecked: 5,
          unknownCriterion: 0,
          notHeldOthersKilledAll: x,
          notHeldOthersDidNot: y,
        });
        if (held + f === 0) return sentence === undefined;
        if (sentence === undefined) return false;
        if (sentence.split(" ").length > 20) return false;
        const numbers = (sentence.match(/\d+/g) ?? []).map(Number);
        let expected: string;
        let printed: number[];
        if (f === 0) {
          expected = "Every checked claim held.";
          printed = [];
        } else if (x + y !== f) {
          expected = `${f} did not hold.`;
          printed = [f];
        } else if (y === 0) {
          expected =
            f === 1
              ? "1 did not hold, and another test caught the bug."
              : `${f} did not hold, and another test caught the bug each time.`;
          printed = [f];
        } else if (x === 0) {
          expected =
            f === 1
              ? "1 did not hold, and no test caught the bug."
              : `${f} did not hold, and no test caught any of the bugs.`;
          printed = [f];
        } else {
          expected = `${f} did not hold: another test caught ${x} of the bugs, and no test caught ${y}.`;
          printed = [f, x, y];
        }
        const singular = /\bthe bug\b/.test(sentence) || /\bbug\.$/.test(sentence);
        const plural = /bugs|each time/.test(sentence);
        const singularOk = f !== 1 || x + y !== f || (singular && !plural);
        return sentence === expected && numbers.join() === printed.join() && singularOk;
      }),
    );
  });
});
