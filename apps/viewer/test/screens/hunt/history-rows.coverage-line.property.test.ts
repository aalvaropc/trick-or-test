// Feature: bestiary-story, Property 34: The Coverage line's unguarded ids are capped and consistent
import fc from "fast-check";
import type { CoverageStatus } from "trick-or-test/report";
import { describe, expect, it } from "vitest";
import { buildCoverageLine } from "../../../src/screens/hunt/history-rows.js";

const status = fc.constantFrom<CoverageStatus>("guarded", "unguarded", "skipped", "unattacked");

const entries = fc
  .array(status, { maxLength: 14 })
  .map((statuses) => statuses.map((s, i) => ({ criterion: `${(i % 3) + 1}.${i + 1}`, status: s })));

const count = fc.integer({ min: 0, max: 12 });
const counts = fc.record({
  guarded: count,
  unguarded: count,
  skipped: count,
  unattacked: count,
});

describe("Property 34", () => {
  it("31.4 31.12 the unguarded ids are a capped prefix and and R more is consistent", () => {
    fc.assert(
      fc.property(counts, entries, (c, list) => {
        const view = buildCoverageLine(c, list);
        const total = c.guarded + c.unguarded + c.skipped + c.unattacked;
        if (total === 0) {
          expect(view).toBeUndefined();
          return;
        }
        const unguarded = list.filter((e) => e.status === "unguarded").map((e) => e.criterion);
        const shown = view?.unguardedIds ?? [];
        expect(shown).toEqual(unguarded.slice(0, shown.length));
        expect(shown).toHaveLength(Math.min(5, unguarded.length));
        const more = view?.unguardedMore ?? 0;
        const remaining = c.unguarded - shown.length;
        expect(more > 0).toBe(remaining > 0 && shown.length >= 1);
        if (more > 0) expect(more).toBe(remaining);
      }),
    );
  });
});
