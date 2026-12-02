// Feature: bestiary-story, Property 40: The ordered records agree with the timeline
import fc from "fast-check";
import type { HistoryRecord } from "trick-or-test/report";
import { describe, expect, it } from "vitest";
import { buildTimeline } from "../../../src/hunt/timeline.js";
import { orderRecords } from "../../../src/screens/hunt/history-rows.js";

// A small pool of times so that equal times occur often.
const time = fc
  .integer({ min: 0, max: 3 })
  .map((n) => new Date(Date.UTC(2026, 0, 1 + n)).toISOString());

const count = fc.integer({ min: 0, max: 5 });

const records = fc.array(
  fc.record({
    time,
    gitCommit: fc.stringMatching(/^[0-9a-f]{7}$/),
    statusCounts: fc.record({ Survived: count }),
    newlyKilledIds: fc.constant<string[]>([]),
  }),
  { maxLength: 12 },
) as unknown as fc.Arbitrary<HistoryRecord[]>;

describe("Property 40", () => {
  it("31.1 time and commit of the ordered records equal those of the timeline, position by position", () => {
    fc.assert(
      fc.property(records, (list) => {
        const ordered = orderRecords(list);
        const timeline = buildTimeline(list);
        expect(ordered).toHaveLength(timeline.length);
        ordered.forEach((r, i) => {
          expect(r.time).toBe(timeline[i]?.time);
          expect(r.gitCommit).toBe(timeline[i]?.gitCommit);
        });
      }),
    );
  });
});
