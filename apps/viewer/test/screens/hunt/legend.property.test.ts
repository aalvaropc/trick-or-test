// Feature: bestiary-story, Property 32: The legend lists only the statuses present, in a fixed order

import fc from "fast-check";
import type { CoverageStatus, HistoryRecord } from "trick-or-test/report";
import { describe, expect, it } from "vitest";
import { buildHistoryLegend } from "../../../src/screens/hunt/legend.js";

const statusArb = fc.constantFrom<CoverageStatus>("guarded", "unguarded", "skipped", "unattacked");

const recordArb: fc.Arbitrary<HistoryRecord> = fc
  .record({
    day: fc.integer({ min: 1, max: 28 }),
    entries: fc.option(
      fc.array(fc.record({ requirement: fc.integer({ min: 1, max: 9 }), status: statusArb }), {
        maxLength: 6,
      }),
      { nil: undefined },
    ),
  })
  .map(
    ({ day, entries }) =>
      ({
        time: `2025-01-${String(day).padStart(2, "0")}T00:00:00Z`,
        gitCommit: "abcdef0",
        seed: 1,
        config: {},
        mutants: [],
        statusCounts: {},
        ...(entries === undefined
          ? {}
          : {
              coverageByCriterion: entries.map((e, i) => ({
                criterion: `${e.requirement}.${i + 1}`,
                status: e.status,
              })),
            }),
        newlyKilledIds: [],
      }) as unknown as HistoryRecord,
  );

const FIXED_ORDER: CoverageStatus[] = ["guarded", "unguarded", "skipped", "unattacked"];

describe("Property 32", () => {
  it("30.7 the entries name exactly the statuses present, in the fixed order", () => {
    fc.assert(
      fc.property(fc.array(recordArb, { maxLength: 6 }), (list) => {
        const present = new Set(
          list.flatMap((r) => (r.coverageByCriterion ?? []).map((e) => e.status)),
        );
        const hasList = list.some((r) => (r.coverageByCriterion?.length ?? 0) > 0);
        const legend = buildHistoryLegend(list);
        if (!hasList) {
          expect(legend).toBeUndefined();
          return;
        }
        expect(legend?.entries.map((e) => e.status)).toEqual(
          FIXED_ORDER.filter((s) => present.has(s)),
        );
      }),
    );
  });

  it("30.7 the grouped text names the first and last requirement of the newest ordered record with a list", () => {
    fc.assert(
      fc.property(fc.array(recordArb, { minLength: 1, maxLength: 6 }), (list) => {
        const legend = buildHistoryLegend(list);
        if (legend === undefined) return;
        const candidates = list
          .map((record, index) => ({ record, index }))
          .filter(({ record }) => (record.coverageByCriterion?.length ?? 0) > 0)
          .sort((a, b) =>
            a.record.time === b.record.time
              ? a.index - b.index
              : a.record.time < b.record.time
                ? -1
                : 1,
          );
        const newest = candidates[candidates.length - 1]?.record;
        // Seal groups follow the first appearance of each requirement number.
        const requirements = [
          ...new Set((newest?.coverageByCriterion ?? []).map((e) => e.criterion.split(".")[0])),
        ];
        const f = requirements[0];
        const l = requirements[requirements.length - 1];
        expect(legend.groupedText).toBe(
          f === l ? "grouped by requirement" : `grouped by requirement, ${f} to ${l}`,
        );
      }),
    );
  });
});
