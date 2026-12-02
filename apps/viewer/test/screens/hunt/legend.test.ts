import type { CoverageStatus, HistoryRecord } from "trick-or-test/report";
import { describe, expect, it } from "vitest";
import { buildHistoryLegend } from "../../../src/screens/hunt/legend.js";

const record = (time: string, entries?: [string, CoverageStatus][]): HistoryRecord =>
  ({
    time,
    gitCommit: "abcdef0",
    seed: 1,
    config: {},
    mutants: [],
    statusCounts: {},
    ...(entries === undefined
      ? {}
      : { coverageByCriterion: entries.map(([criterion, status]) => ({ criterion, status })) }),
    newlyKilledIds: [],
  }) as unknown as HistoryRecord;

describe("30.7 buildHistoryLegend", () => {
  it("30.7 one entry per status present in any record, in the order guarded, unguarded, set aside, no bug planted", () => {
    const list = [
      record("2025-01-01T00:00:00Z", [
        ["1.1", "unattacked"],
        ["1.2", "skipped"],
      ]),
      record("2025-01-02T00:00:00Z", [
        ["1.1", "guarded"],
        ["1.2", "unguarded"],
      ]),
    ];
    expect(buildHistoryLegend(list)?.entries.map((e) => e.status)).toEqual([
      "guarded",
      "unguarded",
      "skipped",
      "unattacked",
    ]);
    const some = [
      record("2025-01-01T00:00:00Z", [
        ["1.1", "unattacked"],
        ["1.2", "guarded"],
      ]),
    ];
    expect(buildHistoryLegend(some)?.entries.map((e) => e.status)).toEqual([
      "guarded",
      "unattacked",
    ]);
  });

  it("30.7 the words are guarded, unguarded, set aside for skipped and no bug planted for unattacked", () => {
    const list = [
      record("2025-01-01T00:00:00Z", [
        ["1.1", "guarded"],
        ["1.2", "unguarded"],
        ["1.3", "skipped"],
        ["1.4", "unattacked"],
      ]),
    ];
    expect(buildHistoryLegend(list)?.entries.map((e) => e.word)).toEqual([
      "guarded",
      "unguarded",
      "set aside",
      "no bug planted",
    ]);
  });

  it("30.7 the grouped text reads grouped by requirement, F to L", () => {
    const list = [
      record("2025-01-01T00:00:00Z", [
        ["1.1", "guarded"],
        ["1.2", "guarded"],
        ["3.1", "guarded"],
        ["7.1", "guarded"],
      ]),
    ];
    expect(buildHistoryLegend(list)?.groupedText).toBe("grouped by requirement, 1 to 7");
  });

  it("30.7 F and L come from the newest ordered record that holds a non-empty coverageByCriterion", () => {
    const list = [
      record("2025-01-03T00:00:00Z", []),
      record("2025-01-02T00:00:00Z", [
        ["2.1", "guarded"],
        ["5.1", "guarded"],
      ]),
      record("2025-01-01T00:00:00Z", [
        ["1.1", "guarded"],
        ["9.1", "guarded"],
      ]),
      record("2025-01-04T00:00:00Z"),
    ];
    expect(buildHistoryLegend(list)?.groupedText).toBe("grouped by requirement, 2 to 5");
  });

  it("30.7 F equal to L reads grouped by requirement alone", () => {
    const list = [
      record("2025-01-01T00:00:00Z", [
        ["4.1", "guarded"],
        ["4.2", "unguarded"],
      ]),
    ];
    expect(buildHistoryLegend(list)?.groupedText).toBe("grouped by requirement");
  });

  it("30.7 no record with a non-empty coverageByCriterion gives no legend", () => {
    expect(buildHistoryLegend([])).toBeUndefined();
    expect(
      buildHistoryLegend([record("2025-01-01T00:00:00Z"), record("2025-01-02T00:00:00Z", [])]),
    ).toBeUndefined();
  });
});
