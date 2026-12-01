// Feature: bestiary-story, Property 5: Baseline grouping is a partition
// **Validates: Requirements 3.7**
import fc from "fast-check";
import type { BaselineTest } from "trick-or-test/report";
import { describe, expect, it } from "vitest";
import { groupBaselineTests } from "../../../src/screens/landing-marks.js";

const baselineTest = fc
  .record({
    file: fc.constantFrom("a", "b", "c", "d"),
    name: fc.stringMatching(/^[a-z]{1,4}$/),
    kind: fc.constantFrom("property", "example"),
  })
  .map(({ file, name, kind }) => ({ id: `${file}.test.ts::${name}`, kind }) as BaselineTest);

describe("landing-marks properties", () => {
  it("3.7 grouping is a partition that keeps input order and first-appearance file order", () => {
    fc.assert(
      fc.property(fc.array(baselineTest, { maxLength: 20 }), (tests) => {
        const groups = groupBaselineTests(tests, "7.4");
        const ids = groups.flatMap((g) => g.marks.map((m) => m.testId));
        expect(ids).toHaveLength(tests.length);
        expect([...ids].sort()).toEqual(tests.map((t) => t.id).sort());

        const fileOf = (id: string) => id.split("::")[0] ?? "";
        const firstSeen = [...new Set(tests.map((t) => fileOf(t.id)))];
        expect(groups.map((g) => `${g.label}.test.ts`)).toEqual(firstSeen);
        for (const g of groups) {
          expect(g.marks.map((m) => m.testId)).toEqual(
            tests.map((t) => t.id).filter((id) => `${fileOf(id)}` === `${g.label}.test.ts`),
          );
        }
      }),
    );
  });
});
