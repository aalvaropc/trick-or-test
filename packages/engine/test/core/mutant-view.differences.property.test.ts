// Feature: mcp-server, Property 3: The differences of a proof agree with the engine's comparison. Validates: Requirements 12.4, 12.5
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { outcomeDifferences } from "../../src/core/mutant-view.js";
import {
  matchesExpectation,
  type WitnessExpectation,
  type WitnessOutcome,
} from "../../src/core/witness-compare.js";

const errorClass = fc.constantFrom("RangeError", "TypeError", "ValidationError");

/** Changes one leaf of a JSON value, or returns it unchanged, so equal pairs are common. */
const nearValue = (value: unknown): fc.Arbitrary<unknown> =>
  fc.oneof(fc.constant(structuredClone(value)), fc.jsonValue(), fc.constant({ wrapped: value }));

const pairArb: fc.Arbitrary<[WitnessExpectation, WitnessOutcome]> = fc.oneof(
  fc.jsonValue().chain((expected) =>
    fc.oneof(
      nearValue(expected).map(
        (value) => [{ expected }, { kind: "value", value }] as [WitnessExpectation, WitnessOutcome],
      ),
      errorClass.map(
        (className) =>
          [{ expected }, { kind: "error", className }] as [WitnessExpectation, WitnessOutcome],
      ),
      fc
        .constantFrom<WitnessOutcome>(
          { kind: "timeout", message: "t" },
          { kind: "no-outcome", message: "n" },
        )
        .map((outcome) => [{ expected }, outcome] as [WitnessExpectation, WitnessOutcome]),
    ),
  ),
  fc
    .tuple(errorClass, errorClass, fc.jsonValue())
    .chain(([expectedError, className, value]) =>
      fc.constantFrom<[WitnessExpectation, WitnessOutcome]>(
        [{ expectedError }, { kind: "error", className }],
        [{ expectedError }, { kind: "value", value }],
        [{ expectedError }, { kind: "timeout", message: "t" }],
      ),
    ),
);

describe("Property 3: outcome differences agree with matchesExpectation", () => {
  it("12.5 the differences are empty if and only if the outcome matches the expectation", () => {
    fc.assert(
      fc.property(pairArb, ([expectation, outcome]) => {
        const differences = outcomeDifferences(expectation, outcome);
        expect(differences.length === 0).toBe(matchesExpectation(expectation, outcome));
      }),
    );
  });

  it("12.4 every difference with a path names two sides that differ", () => {
    fc.assert(
      fc.property(pairArb, ([expectation, outcome]) => {
        for (const entry of outcomeDifferences(expectation, outcome)) {
          if (entry.path === "") continue;
          expect(JSON.stringify(entry.spec)).not.toBe(JSON.stringify(entry.bug));
        }
      }),
    );
  });
});
