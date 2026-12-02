// Feature: bestiary-story, Property 28: The claim and Bug sentences follow the Verdict's own outcome rule
import fc from "fast-check";
import type { BaselineTest } from "trick-or-test/report";
import { describe, expect, it } from "vitest";
import { buildClaimTests } from "../../../src/screens/specimen/claim-tests.js";

const ID = "4.3";
const POOL = ["a::t1", "a::t2", "b::t3", "b::t4", "loose", "c::t5"];

const claim = fc.record({
  criterion: fc.constantFrom(ID, "1.1", "9.9"),
  outcome: fc.constantFrom("held", "not-held", "unchecked", "unknown-criterion"),
});

const tests = fc
  .uniqueArray(fc.constantFrom(...POOL), { maxLength: POOL.length })
  .chain((ids) =>
    fc.tuple(
      ...ids.map((id) => fc.array(claim, { maxLength: 4 }).map((claims) => ({ id, claims }))),
    ),
  )
  .map(
    (list) =>
      list.map((x) => ({
        id: x.id,
        kind: "example",
        claims: x.claims.map((c) =>
          c.outcome === "not-held" ? { ...c, otherTestsKilledAll: false } : c,
        ),
      })) as unknown as BaselineTest[],
  );

describe("Property 28: The claim and Bug sentences follow the Verdict's own outcome rule", () => {
  it("28 Claim by first claim outcome, Bug iff killing, Others iff not held and not the sole catcher", () => {
    // **Validates: Requirements 26.3, 26.4, 26.11**
    fc.assert(
      fc.property(
        tests,
        fc.uniqueArray(fc.constantFrom(...POOL), { maxLength: POOL.length }),
        fc.constantFrom("survivor", "killed") as fc.Arbitrary<"survivor" | "killed">,
        (baseline, killing, state) => {
          const views = buildClaimTests(ID, baseline, killing, state);
          const claiming = baseline.filter((b) => (b.claims ?? []).some((c) => c.criterion === ID));
          expect(views).toHaveLength(claiming.length);
          views.forEach((view, i) => {
            const test = claiming[i] as BaselineTest;
            const id = String(test.id);
            const first = (test.claims ?? []).find((c) => c.criterion === ID);
            const expectedKind =
              first?.outcome === "held"
                ? "held"
                : first?.outcome === "not-held"
                  ? "not-held"
                  : "unchecked";
            expect(view.claimSentence.kind).toBe(expectedKind);
            const isKilling = killing.includes(id);
            expect(view.bugSentence === "It failed with this bug in place.").toBe(isKilling);
            const others = killing.filter((k) => k !== id).length;
            const present = expectedKind === "not-held" && !(isKilling && others === 0);
            expect(view.othersSentence !== undefined).toBe(present);
          });
        },
      ),
    );
  });
});
