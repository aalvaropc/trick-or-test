import type { HistoryRecord } from "trick-or-test/report";
import { describe, expect, it } from "vitest";
import { historyHeadline } from "../../../src/screens/hunt/history-headline.js";

const record = (time: string, guarded?: number): HistoryRecord =>
  ({
    time,
    gitCommit: "abcdef0",
    seed: 1,
    config: {},
    mutants: [],
    statusCounts: {},
    ...(guarded === undefined
      ? {}
      : { coverageCounts: { guarded, unguarded: 0, unattacked: 0, skipped: 0 } }),
    newlyKilledIds: [],
  }) as unknown as HistoryRecord;

describe("30.3 historyHeadline", () => {
  it("30.3 an empty list reads No history was loaded.", () => {
    expect(historyHeadline([])).toBe("No history was loaded.");
  });

  it("30.3 two records or more with coverageCounts at both ends read N runs. Promises guarded A → B.", () => {
    const list = [
      record("2025-01-01T00:00:00Z", 3),
      record("2025-01-02T00:00:00Z", 5),
      record("2025-01-03T00:00:00Z", 9),
    ];
    expect(historyHeadline(list)).toBe("3 runs. Promises guarded 3 → 9.");
  });

  it("30.3 A comes from the first ordered record and B from the last, not from the file order", () => {
    const list = [record("2025-01-03T00:00:00Z", 9), record("2025-01-01T00:00:00Z", 2)];
    expect(historyHeadline(list)).toBe("2 runs. Promises guarded 2 → 9.");
  });

  it("30.3 one record with coverageCounts reads 1 run. A promises guarded.", () => {
    expect(historyHeadline([record("2025-01-01T00:00:00Z", 4)])).toBe("1 run. 4 promises guarded.");
    expect(historyHeadline([record("2025-01-01T00:00:00Z", 0)])).toBe("1 run. 0 promises guarded.");
  });

  it("30.3 one record with A equal to 1 reads 1 run. 1 promise guarded.", () => {
    expect(historyHeadline([record("2025-01-01T00:00:00Z", 1)])).toBe("1 run. 1 promise guarded.");
  });

  it("30.3 records with no coverageCounts at one end read N runs.", () => {
    expect(
      historyHeadline([record("2025-01-01T00:00:00Z"), record("2025-01-02T00:00:00Z", 2)]),
    ).toBe("2 runs.");
    expect(
      historyHeadline([record("2025-01-01T00:00:00Z", 2), record("2025-01-02T00:00:00Z")]),
    ).toBe("2 runs.");
  });

  it("30.3 one record with no coverageCounts reads 1 run.", () => {
    expect(historyHeadline([record("2025-01-01T00:00:00Z")])).toBe("1 run.");
  });

  it("30.3 the result is one string", () => {
    const text = historyHeadline([
      record("2025-01-01T00:00:00Z", 1),
      record("2025-01-02T00:00:00Z", 2),
    ]);
    expect(typeof text).toBe("string");
  });
});
