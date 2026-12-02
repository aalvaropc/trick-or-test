import type { CoverageStatus, HistoryRecord } from "trick-or-test/report";
import { describe, expect, it } from "vitest";
import { historyLead, wantsFoot } from "../../../src/screens/hunt/history-headline.js";

const record = (
  time: string,
  extra: {
    ids?: string[];
    counts?: boolean;
  } = {},
): HistoryRecord =>
  ({
    time,
    gitCommit: "abcdef0",
    seed: 1,
    config: {},
    mutants: [],
    statusCounts: {},
    ...(extra.counts === true
      ? { coverageCounts: { guarded: 0, unguarded: 0, unattacked: 0, skipped: 0 } }
      : {}),
    ...(extra.ids === undefined
      ? {}
      : {
          coverageByCriterion: extra.ids.map((criterion) => ({
            criterion,
            status: "guarded" as CoverageStatus,
          })),
        }),
    newlyKilledIds: [],
  }) as unknown as HistoryRecord;

describe("30.6 historyLead", () => {
  it("30.6 the lead holds One row per run, oldest first.", () => {
    const lead = historyLead([record("2025-01-01T00:00:00Z")]);
    expect(lead?.startsWith("One row per run, oldest first.")).toBe(true);
  });

  it("30.6 the second sentence appears only when every record holds a non-empty coverageByCriterion and all the lists have the same length P", () => {
    const list = [
      record("2025-01-01T00:00:00Z", { ids: ["1.1", "1.2", "2.1"] }),
      record("2025-01-02T00:00:00Z", { ids: ["1.1", "1.2", "2.1"] }),
    ];
    expect(historyLead(list)).toBe(
      "One row per run, oldest first. Each row shows the seals of all 3 promises after that run.",
    );
    const withEmpty = [
      record("2025-01-01T00:00:00Z", { ids: [] }),
      record("2025-01-02T00:00:00Z", { ids: [] }),
    ];
    expect(historyLead(withEmpty)).toBe("One row per run, oldest first.");
    const withMissing = [
      record("2025-01-01T00:00:00Z", { ids: ["1.1"] }),
      record("2025-01-02T00:00:00Z"),
    ];
    expect(historyLead(withMissing)).toBe("One row per run, oldest first.");
  });

  it("30.6 lists of different lengths give the first sentence alone", () => {
    const list = [
      record("2025-01-01T00:00:00Z", { ids: ["1.1"] }),
      record("2025-01-02T00:00:00Z", { ids: ["1.1", "1.2"] }),
    ];
    expect(historyLead(list)).toBe("One row per run, oldest first.");
  });

  it("30.6 an empty list gives no lead", () => {
    expect(historyLead([])).toBeUndefined();
  });
});

describe("30.8 wantsFoot", () => {
  it("30.8 the foot is wanted if and only if at least one record holds coverageCounts", () => {
    expect(wantsFoot([])).toBe(false);
    expect(wantsFoot([record("2025-01-01T00:00:00Z"), record("2025-01-02T00:00:00Z")])).toBe(false);
    expect(
      wantsFoot([record("2025-01-01T00:00:00Z"), record("2025-01-02T00:00:00Z", { counts: true })]),
    ).toBe(true);
  });
});
