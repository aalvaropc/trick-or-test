// Feature: bestiary-story, Property 33: The Seal groups partition the coverage entries
import fc from "fast-check";
import type { CoverageStatus } from "trick-or-test/report";
import { describe, expect, it } from "vitest";
import { buildSealStrip } from "../../../src/screens/hunt/history-rows.js";

const status = fc.constantFrom<CoverageStatus>("guarded", "unguarded", "skipped", "unattacked");

// Few requirement numbers so that groups repeat; the index keeps each id unique.
const entries = fc
  .array(fc.record({ req: fc.integer({ min: 1, max: 4 }), status }), { maxLength: 20 })
  .map((rows) =>
    rows.map((row, i) => ({
      criterion: `${row.req}.${i + 1}`,
      status: row.status,
      req: `${row.req}`,
    })),
  );

describe("Property 33", () => {
  it("31.3 31.12 the groups partition the entries, keep input order and follow first appearance", () => {
    fc.assert(
      fc.property(entries, (list) => {
        const groups = buildSealStrip(list.map(({ criterion, status }) => ({ criterion, status })));
        const total = groups.reduce((sum, g) => sum + g.statuses.length, 0);
        expect(total).toBe(list.length);

        const firstSeen = [...new Set(list.map((e) => e.req))];
        expect(groups.map((g) => g.requirement)).toEqual(firstSeen);

        for (const group of groups) {
          const expected = list.filter((e) => e.req === group.requirement).map((e) => e.status);
          expect(group.statuses).toEqual(expected);
        }
      }),
    );
  });
});
