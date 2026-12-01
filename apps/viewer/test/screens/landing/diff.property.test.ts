// Feature: bestiary-story, Property 6: The promise-line diff round-trips
// **Validates: Requirements 3.5, 3.6**
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { diffReplacement } from "../../../src/screens/landing-diff.js";

// The context alphabet is disjoint from the changed text, so the first
// occurrence of `original` in the line is the one that was placed there.
const context = fc.stringMatching(/^[x-z]{0,8}$/);
const changed = fc.stringMatching(/^[a-c]{0,8}$/);
const nonEmpty = fc.stringMatching(/^[a-c]{1,8}$/);

describe("landing-diff properties", () => {
  it("3.5 3.6 parts that are not added join to the line, parts that are not removed join to the replaced line", () => {
    fc.assert(
      fc.property(context, nonEmpty, changed, context, (before, original, replacement, after) => {
        const line = before + original + after;
        const replaced = before + replacement + after;
        const parts = diffReplacement(line, original, replacement);
        expect(
          parts
            .filter((p) => p.kind !== "added")
            .map((p) => p.text)
            .join(""),
        ).toBe(line);
        expect(
          parts
            .filter((p) => p.kind !== "removed")
            .map((p) => p.text)
            .join(""),
        ).toBe(replaced);
      }),
    );
  });
});
