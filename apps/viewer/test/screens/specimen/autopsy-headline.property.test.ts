// Feature: bestiary-story, Property 25: The headline names its state sentence consistently
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import type {
  AutopsyBugState,
  AutopsySubject,
} from "../../../src/screens/specimen/autopsy-headline.js";
import { autopsyHeadline } from "../../../src/screens/specimen/autopsy-headline.js";

const subjects = fc.oneof(
  fc.record({
    kind: fc.constant("planted" as const),
    criterionId: fc.tuple(fc.nat(30), fc.nat(30)).map(([a, b]) => `${a}.${b}`),
  }),
  fc.record({
    kind: fc.constant("other" as const),
    file: fc.constantFrom("src/a.ts", "lib/b.ts", "src/deep/c.ts"),
    line: fc.integer({ min: 1, max: 9999 }),
  }),
) as fc.Arbitrary<AutopsySubject>;

const states = fc.constantFrom<AutopsyBugState>(
  "survivor",
  "killed",
  "in-the-dark",
  "ghost",
  "not-counted",
);

describe("autopsyHeadline properties", () => {
  it("22.10 the headline starts with Promise or Line by subject, names K only for killed with K at least 1, and is deterministic", () => {
    fc.assert(
      fc.property(
        subjects,
        states,
        fc.integer({ min: 0, max: 100000 }),
        fc.boolean(),
        (subject, state, k, timedOut) => {
          const text = autopsyHeadline(subject, state, k, timedOut);
          expect(typeof text).toBe("string");
          expect(text.startsWith("Promise ")).toBe(subject.kind === "planted");
          expect(text.startsWith("Line ")).toBe(subject.kind === "other");
          const first =
            subject.kind === "planted"
              ? `Promise ${subject.criterionId} was broken.`
              : `Line ${subject.line} of ${subject.file} was changed.`;
          expect(text.startsWith(`${first} `)).toBe(true);
          const stateSentence = text.slice(first.length + 1);
          expect(/\d/.test(stateSentence)).toBe(state === "killed" && k >= 1);
          if (state === "killed" && k >= 1) expect(stateSentence).toContain(String(k));
          expect(autopsyHeadline(subject, state, k, timedOut)).toBe(text);
        },
      ),
    );
  });
});
