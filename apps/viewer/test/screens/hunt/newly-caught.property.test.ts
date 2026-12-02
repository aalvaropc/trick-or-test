// Feature: bestiary-story, Property 36: The Newly caught and Newly guarded sentences follow the run position and the counts
// Validates: Requirements 31.6, 31.7, 31.12
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  firstRunSentence,
  newlyGuardedSentence,
  sinceRunSentence,
} from "../../../src/screens/hunt/newly-caught.js";

const count = fc.oneof(fc.integer({ min: 0, max: 2 }), fc.integer({ min: 0, max: 500 }));

const status = fc.constantFrom("guarded", "unguarded", "skipped", "unattacked");

/** Two lists over the same distinct ids, so that statuses can differ between them. */
const listPair = fc
  .integer({ min: 0, max: 14 })
  .chain((length) =>
    fc.tuple(
      fc.array(status, { minLength: length, maxLength: length }),
      fc.array(status, { minLength: length, maxLength: length }),
      fc.shuffledSubarray(
        Array.from({ length }, (_, i) => `${(i % 4) + 1}.${i + 1}`),
        { minLength: length, maxLength: length },
      ),
    ),
  )
  .map(([before, after, order]) => ({
    previous: order.map((criterion, i) => ({ criterion, status: before[i] ?? "guarded" })),
    current: [...order]
      .reverse()
      .map((criterion, i) => ({ criterion, status: after[i] ?? "guarded" })),
  }));

describe("Property 36", () => {
  it("31.6 the run 1 sentence is defined if and only if the count is at least 1", () => {
    fc.assert(
      fc.property(count, (m) => {
        const sentence = firstRunSentence(m);
        expect(sentence !== undefined).toBe(m >= 1);
        if (sentence !== undefined) expect(sentence).toBe(`${m} caught in this first run`);
      }),
    );
  });

  it("31.7 the run N sentence reads no bug for 0, the singular for 1 and the plural otherwise", () => {
    fc.assert(
      fc.property(fc.integer({ min: 2, max: 400 }), count, (n, m) => {
        const sentence = sinceRunSentence(n, m);
        const tail =
          m === 0
            ? "no bug newly caught"
            : m === 1
              ? "1 bug newly caught"
              : `${m} bugs newly caught`;
        expect(sentence).toBe(`Since run ${n - 1}: ${tail}.`);
      }),
    );
  });

  it("31.7 31.12 the Newly guarded sentence names exactly the ids unguarded before and guarded now, in the current order, at most five", () => {
    fc.assert(
      fc.property(listPair, ({ previous, current }) => {
        const before = new Map(previous.map((e) => [e.criterion, e.status]));
        const qualifying = current
          .filter((e) => e.status === "guarded" && before.get(e.criterion) === "unguarded")
          .map((e) => e.criterion);
        const sentence = newlyGuardedSentence(previous, current);
        if (qualifying.length === 0) {
          expect(sentence).toBeUndefined();
          return;
        }
        expect(sentence).toBeDefined();
        const text = sentence ?? "";
        expect(text.endsWith(" newly guarded.")).toBe(true);
        const named = qualifying.slice(0, 5);
        for (const id of named) expect(text).toContain(id);
        // ids appear in the order of the current list
        const positions = named.map((id) => text.indexOf(id));
        expect([...positions].sort((a, b) => a - b)).toEqual(positions);
        // ids that are not named do not appear, and the remainder is counted
        for (const id of qualifying.slice(5)) expect(text.split(/[ ,]+/)).not.toContain(id);
        const rest = qualifying.length - named.length;
        expect(text.includes(` and ${rest} more `)).toBe(rest > 0);
        expect(text.startsWith(named.length === 1 && rest === 0 ? "Promise " : "Promises ")).toBe(
          true,
        );
      }),
    );
  });

  it("31.7 a list missing on either side gives no sentence", () => {
    fc.assert(
      fc.property(listPair, ({ previous, current }) => {
        expect(newlyGuardedSentence(undefined, current)).toBeUndefined();
        expect(newlyGuardedSentence(previous, undefined)).toBeUndefined();
      }),
    );
  });
});
