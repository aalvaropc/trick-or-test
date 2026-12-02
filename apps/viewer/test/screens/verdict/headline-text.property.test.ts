// Feature: bestiary-story, Property 15: The headline is consistent with the counts
import fc from "fast-check";
import { describe, it } from "vitest";
import { verdictHeadline } from "../../../src/screens/verdict/headline-text.js";
import { plantedCounts } from "../../../src/screens/verdict/planted.js";
import { type MutantOptions, mutantsOf, runModel } from "./model-fixtures.js";

const mutantArb: fc.Arbitrary<MutantOptions> = fc.record({
  requirement: fc.constantFrom(undefined, "1.1", "2.3"),
  state: fc.constantFrom("survivor", "killed", "in-the-dark", "ghost", "not-counted"),
});

describe("Property 15: The headline is consistent with the counts", () => {
  it("15 caught is at most total, N is the rest, the digits are those of C, T and N, and the text is stable", () => {
    // **Validates: Requirements 14.1, 14.2, 14.5**
    fc.assert(
      fc.property(fc.array(mutantArb, { maxLength: 60 }), (list) => {
        const model = runModel({ mutants: mutantsOf(list) });
        const counts = plantedCounts(model);
        const planted = list.filter(
          (m) =>
            m.requirement !== undefined &&
            ["survivor", "killed", "in-the-dark"].includes(m.state ?? ""),
        );
        const c = planted.filter((m) => m.state === "killed").length;
        const t = planted.length;
        const n = t - c;
        if (counts.caught !== c || counts.total !== t) return false;
        if (counts.caught > counts.total || counts.gotThrough !== counts.total - counts.caught) {
          return false;
        }
        const text = verdictHeadline(counts);
        if (text !== verdictHeadline(plantedCounts(model))) return false;
        if (t === 0) return text === "No planted bug was counted.";
        const digits = text.match(/\d+/g) ?? [];
        const expected = n >= 2 ? [c, t, n] : [c, t];
        if (digits.join(",") !== expected.join(",")) return false;
        return text.includes("planted bug caught.") === (t === 1);
      }),
    );
  });
});
