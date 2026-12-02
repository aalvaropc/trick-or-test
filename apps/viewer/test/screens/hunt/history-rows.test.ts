import type { CoverageStatus, HistoryRecord } from "trick-or-test/report";
import { describe, expect, it } from "vitest";
import { buildTimeline } from "../../../src/hunt/timeline.js";
import {
  buildCoverageLine,
  buildResultLine,
  buildSealStrip,
  orderRecords,
} from "../../../src/screens/hunt/history-rows.js";

const record = (time: string, gitCommit: string): HistoryRecord =>
  ({
    time,
    gitCommit,
    seed: 1,
    config: {},
    mutants: [],
    statusCounts: {
      Killed: 0,
      Survived: 0,
      Timeout: 0,
      Ghost: 0,
      InvalidWitness: 0,
      CompileError: 0,
      NotApplicable: 0,
    },
    coverageCounts: { guarded: 0, unguarded: 0, unattacked: 0, skipped: 0 },
    newlyKilledIds: [],
  }) as unknown as HistoryRecord;

const entry = (criterion: string, status: CoverageStatus) => ({ criterion, status });
const counts = (guarded: number, unguarded: number, skipped: number, unattacked: number) => ({
  guarded,
  unguarded,
  skipped,
  unattacked,
});

describe("31.1 orderRecords", () => {
  const list = [
    record("2026-01-03T00:00:00.000Z", "c"),
    record("2026-01-01T00:00:00.000Z", "a1"),
    record("2026-01-02T00:00:00.000Z", "b"),
    record("2026-01-01T00:00:00.000Z", "a2"),
  ];

  it("31.1 orderRecords gives the order of buildTimeline, by time ascending and equal times in file order", () => {
    expect(orderRecords(list).map((r) => r.gitCommit)).toEqual(["a1", "a2", "b", "c"]);
  });

  it("31.1 the time and the commit of each ordered record equal those of buildTimeline for the same list", () => {
    const timeline = buildTimeline(list);
    const ordered = orderRecords(list);
    expect(ordered.map((r) => [r.time, r.gitCommit])).toEqual(
      timeline.map((t) => [t.time, t.gitCommit]),
    );
  });

  it("31.1 orderRecords does not mutate its input", () => {
    const before = list.map((r) => r.gitCommit);
    orderRecords(list);
    expect(list.map((r) => r.gitCommit)).toEqual(before);
  });
});

describe("31.3 buildSealStrip", () => {
  it("31.3 Seal groups follow the first appearance of the requirement number", () => {
    const groups = buildSealStrip([
      entry("2.1", "guarded"),
      entry("1.1", "unguarded"),
      entry("2.2", "skipped"),
      entry("1.2", "unattacked"),
    ]);
    expect(groups).toEqual([
      { requirement: "2", statuses: ["guarded", "skipped"] },
      { requirement: "1", statuses: ["unguarded", "unattacked"] },
    ]);
  });

  it("31.3 the key is the part of the Criterion id before the first dot, or the whole id when it has no dot", () => {
    const groups = buildSealStrip([
      entry("12.3.4", "guarded"),
      entry("7", "guarded"),
      entry("12.9", "unguarded"),
    ]);
    expect(groups.map((g) => g.requirement)).toEqual(["12", "7"]);
    expect(groups[0]?.statuses).toEqual(["guarded", "unguarded"]);
  });

  it("31.3 an absent or empty list gives no group", () => {
    expect(buildSealStrip(undefined)).toEqual([]);
    expect(buildSealStrip([])).toEqual([]);
  });
});

describe("31.4 buildCoverageLine", () => {
  it("31.4 the parts come in the order guarded, unguarded, set aside, no bug planted and a part with a count of 0 is omitted", () => {
    const view = buildCoverageLine(counts(3, 2, 0, 1), undefined);
    expect(view?.parts).toEqual([
      { word: "guarded", count: 3, emphasis: false },
      { word: "unguarded", count: 2, emphasis: true },
      { word: "no bug planted", count: 1, emphasis: false },
    ]);
    const all = buildCoverageLine(counts(1, 1, 1, 1), undefined);
    expect(all?.parts.map((p) => p.word)).toEqual([
      "guarded",
      "unguarded",
      "set aside",
      "no bug planted",
    ]);
  });

  it("31.4 all four counts equal to 0 give no line", () => {
    expect(buildCoverageLine(counts(0, 0, 0, 0), [entry("1.1", "unguarded")])).toBeUndefined();
  });

  it("31.4 the unguarded part names up to five ids in list order, then and R more", () => {
    const entries = ["1.1", "1.2", "1.3", "1.4", "1.5", "1.6", "1.7"].map((id) =>
      entry(id, "unguarded"),
    );
    const view = buildCoverageLine(counts(0, 7, 0, 0), [entry("9.9", "guarded"), ...entries]);
    expect(view?.unguardedIds).toEqual(["1.1", "1.2", "1.3", "1.4", "1.5"]);
    expect(view?.unguardedMore).toBe(2);
  });

  it("31.4 and R more is absent when R is 0 and when no id is shown", () => {
    const three = ["1.1", "1.2", "1.3"].map((id) => entry(id, "unguarded"));
    expect(buildCoverageLine(counts(0, 3, 0, 0), three)?.unguardedMore).toBe(0);
    expect(buildCoverageLine(counts(0, 4, 0, 0), [entry("1.1", "guarded")])?.unguardedMore).toBe(0);
  });

  it("31.4 no coverageByCriterion gives the counts and no id", () => {
    const view = buildCoverageLine(counts(1, 2, 0, 0), undefined);
    expect(view?.parts).toHaveLength(2);
    expect(view?.unguardedIds).toEqual([]);
    expect(view?.unguardedMore).toBe(0);
  });
});

describe("31.5 buildResultLine", () => {
  it("31.5 C is Killed plus Timeout and G is Survived", () => {
    expect(buildResultLine({ Killed: 4, Timeout: 3, Survived: 2 })).toEqual({
      caught: 7,
      gotThrough: 2,
    });
  });

  it("31.5 Ghost, InvalidWitness, CompileError and NotApplicable change neither number", () => {
    expect(
      buildResultLine({
        Killed: 1,
        Timeout: 1,
        Survived: 1,
        Ghost: 9,
        InvalidWitness: 8,
        CompileError: 7,
        NotApplicable: 6,
      }),
    ).toEqual({ caught: 2, gotThrough: 1 });
  });

  it("31.5 absent statusCounts gives no view", () => {
    expect(buildResultLine(undefined)).toBeUndefined();
  });
});
