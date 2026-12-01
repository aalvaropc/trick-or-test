// Feature: bestiary-story, Property 14: The promise line keeps the shared run and adds or removes nothing that the other string already holds
// **Validates: Requirements 3.5, 3.6**
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { type DiffPart, promiseLineParts } from "../../../src/screens/landing-diff.js";

// The context alphabet is disjoint from the changed text, so the first
// occurrence of `original` in the line is the one that was placed there.
const context = fc.stringMatching(/^[x-z]{0,6}$/);
const changed = fc.stringMatching(/^[a-c]{0,8}$/);
const nonEmpty = fc.stringMatching(/^[a-c]{1,8}$/);

const join = (parts: DiffPart[], skip: DiffPart["kind"]): string =>
  parts
    .filter((p) => p.kind !== skip)
    .map((p) => p.text)
    .join("");

describe("promiseLineParts properties", () => {
  it("3.5 3.6 parts that are not added join to the line, parts that are not removed join to the replaced line", () => {
    fc.assert(
      fc.property(context, nonEmpty, changed, context, (before, original, replacement, after) => {
        const parts = promiseLineParts(before + original + after, original, replacement);
        expect(join(parts, "added")).toBe(before + original + after);
        expect(join(parts, "removed")).toBe(before + replacement + after);
      }),
    );
  });

  it("3.5 no part is added when the original holds the replacement as a substring", () => {
    fc.assert(
      fc.property(
        context,
        changed,
        changed,
        changed,
        context,
        (before, head, replacement, tail, after) => {
          const original = head + replacement + tail;
          fc.pre(original !== "");
          const parts = promiseLineParts(before + original + after, original, replacement);
          expect(parts.some((p) => p.kind === "added")).toBe(false);
        },
      ),
    );
  });

  it("3.6 no part is removed when the replacement holds the original as a substring", () => {
    fc.assert(
      fc.property(
        context,
        changed,
        nonEmpty,
        changed,
        context,
        (before, head, original, tail, after) => {
          const replacement = head + original + tail;
          const parts = promiseLineParts(before + original + after, original, replacement);
          expect(parts.some((p) => p.kind === "removed")).toBe(false);
        },
      ),
    );
  });
});
