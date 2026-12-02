// Feature: bestiary-story, Property 30: The History headline follows the first matching case

import fc from "fast-check";
import type { HistoryRecord } from "trick-or-test/report";
import { describe, expect, it } from "vitest";
import { historyHeadline } from "../../../src/screens/hunt/history-headline.js";
import { orderRecords } from "../../../src/screens/hunt/history-rows.js";

const recordArb: fc.Arbitrary<HistoryRecord> = fc
  .record({
    day: fc.integer({ min: 1, max: 28 }),
    guarded: fc.option(fc.integer({ min: 0, max: 500 }), { nil: undefined }),
  })
  .map(
    ({ day, guarded }) =>
      ({
        time: `2025-01-${String(day).padStart(2, "0")}T00:00:00Z`,
        gitCommit: "abcdef0",
        seed: 1,
        config: {},
        mutants: [],
        statusCounts: {},
        ...(guarded === undefined
          ? {}
          : { coverageCounts: { guarded, unguarded: 0, unattacked: 0, skipped: 0 } }),
        newlyKilledIds: [],
      }) as unknown as HistoryRecord,
  );

const listArb = fc.array(recordArb, { maxLength: 8 });

describe("Property 30", () => {
  it("30.3 the headline is the empty text iff the list is empty, and the same list gives the same string", () => {
    fc.assert(
      fc.property(listArb, (list) => {
        const text = historyHeadline(list);
        expect(text === "No history was loaded.").toBe(list.length === 0);
        expect(historyHeadline([...list])).toBe(text);
      }),
    );
  });

  it("30.10 N, A and B are the count and the two guarded values when the headline draws Promises guarded", () => {
    fc.assert(
      fc.property(listArb, (list) => {
        const text = historyHeadline(list);
        const ordered = orderRecords(list);
        const first = ordered[0]?.coverageCounts;
        const last = ordered[ordered.length - 1]?.coverageCounts;
        if (list.length >= 2 && first !== undefined && last !== undefined) {
          expect(text).toBe(
            `${list.length} runs. Promises guarded ${first.guarded} → ${last.guarded}.`,
          );
        } else {
          expect(text).not.toContain("→");
        }
      }),
    );
  });

  it("30.10 the headline reads 1 run in the singular iff the list holds one record", () => {
    fc.assert(
      fc.property(listArb, (list) => {
        expect(/^1 run[ .]/.test(historyHeadline(list))).toBe(list.length === 1);
      }),
    );
  });
});
