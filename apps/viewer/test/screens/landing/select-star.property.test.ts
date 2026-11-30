// Feature: bestiary-story, Property 8: A ghost is never the Star
// **Validates: Requirements 1.1, 1.2**
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { selectStar } from "../../../src/screens/landing-select-star.js";
import { type MutantSpec, run, test } from "./select-star-fixtures.js";

const IDS = ["oath-1.1-a", "oath-1.2-b", "oath-2.1-c", "oath-3.1-d"];
const STATUSES = ["Survived", "Killed", "Timeout", "Ghost"] as const;

const specsArb = fc.array(
  fc.record({
    status: fc.constantFrom(...STATUSES),
    stray: fc.boolean(),
  }),
  { minLength: IDS.length, maxLength: IDS.length },
);

const toSpecs = (rows: { status: (typeof STATUSES)[number]; stray: boolean }[]): MutantSpec[] =>
  rows.map((r, i) => {
    const id = IDS[i] as string;
    return {
      id,
      status: r.status,
      requirement: r.stray ? undefined : id.split("-")[1],
    };
  });

const OLD = [test("a.test.ts::one")];
const NEW = [...OLD, test("b.test.ts::two")];

describe("selectStar properties", () => {
  it("8 a ghost is never the Star, and anything but exactly one candidate is not ok", () => {
    fc.assert(
      fc.property(specsArb, specsArb, (b, a) => {
        const beforeSpecs = toSpecs(b);
        const afterSpecs = toSpecs(a);
        const result = selectStar(
          run({
            mutants: beforeSpecs,
            tests: OLD,
            requirements: [1, 2, 3].map((n) => ({ requirement: n, title: "t" })),
          }),
          run({ mutants: afterSpecs, tests: NEW }),
        );
        const qualifying = IDS.filter((_, i) => {
          const x = beforeSpecs[i] as MutantSpec;
          const y = afterSpecs[i] as MutantSpec;
          return (
            x.status === "Survived" &&
            x.requirement !== undefined &&
            (y.status === "Killed" || y.status === "Timeout")
          );
        });
        if (qualifying.length !== 1) {
          expect(result.ok).toBe(false);
          return;
        }
        expect(result.ok).toBe(true);
        if (result.ok) {
          expect(result.star.id).toBe(qualifying[0]);
          const idx = IDS.indexOf(result.star.id);
          expect((beforeSpecs[idx] as MutantSpec).status).not.toBe("Ghost");
          expect((afterSpecs[idx] as MutantSpec).status).not.toBe("Ghost");
        }
      }),
    );
  });
});
