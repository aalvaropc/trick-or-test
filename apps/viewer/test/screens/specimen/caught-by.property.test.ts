// Feature: bestiary-story, Property 29: The shown test names never exceed the limit and the remainder is exact
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { buildCaughtBy } from "../../../src/screens/specimen/caught-by.js";
import { buildCoveredBy } from "../../../src/screens/specimen/covered-by.js";

const testIds = fc.array(
  fc
    .tuple(fc.constantFrom("a", "b", "c", ""), fc.nat(500))
    .map(([f, n]) => (f === "" ? `loose${n}` : `${f}::t${n}`)),
  { maxLength: 130 },
);

describe("Property 29: The shown test names never exceed the limit and the remainder is exact", () => {
  it("29 caught-by: shown is min(length, 50), shown plus R is the length, group counts add up", () => {
    // **Validates: Requirements 26.6, 26.9, 26.11**
    fc.assert(
      fc.property(testIds, fc.boolean(), (ids, withBaseline) => {
        const baseline = withBaseline
          ? ids.map((id) => ({ id, kind: "example" }) as never)
          : undefined;
        const view = buildCaughtBy(ids, baseline, undefined, false);
        if (ids.length === 0) {
          expect(view.kind).toBe("no-names");
          return;
        }
        if (view.kind !== "names") throw new Error("expected names");
        const shown = Math.min(ids.length, 50);
        expect(view.shownCount).toBe(shown);
        expect(view.groups.flatMap((g) => g.tests)).toHaveLength(shown);
        expect(shown + view.hidden).toBe(ids.length);
        expect(view.groups.reduce((sum, g) => sum + g.k, 0)).toBe(shown);
        expect(view.hiddenSentence === undefined).toBe(view.hidden === 0);
      }),
    );
  });

  it("29 covered-by: shown is min(length, 50) and shown plus R is the length", () => {
    // **Validates: Requirements 26.6, 26.9, 26.11**
    fc.assert(
      fc.property(testIds, (ids) => {
        const view = buildCoveredBy(ids, "survivor");
        if (ids.length === 0) {
          expect(view).toBeUndefined();
          return;
        }
        expect(view?.names).toHaveLength(Math.min(ids.length, 50));
        expect((view?.names.length ?? 0) + (view?.hidden ?? -1)).toBe(ids.length);
      }),
    );
  });
});
