import { describe, expect, it } from "vitest";
import { stopCounts, summaryReason } from "../../../src/lock/core/summary.js";
import type { LockLogAction, LockLogLine } from "../../../src/report/lock-log.js";

const S1 = "sess_1";
const S2 = "sess_2";

const at = (sessionId: string, action: LockLogAction): LockLogLine => ({
  schemaVersion: 1,
  time: "2026-11-29T22:00:00.000Z",
  sessionId,
  layer: action === "summary" ? 5 : 3,
  tool: null,
  path: null,
  action,
  reason: action,
  rejected: null,
});

const zero = {
  denied: 0,
  asked: 0,
  restored: 0,
  changedNotRestored: 0,
  eventNotUnderstood: 0,
  launcherFailed: 0,
};

describe("Stop summary counts", () => {
  it("8.1 counts the five actions of one session since its previous summary line", () => {
    const lines = [
      at(S1, "denied"),
      at(S1, "restored"),
      at(S1, "summary"),
      at(S1, "denied"),
      at(S1, "denied"),
      at(S1, "asked"),
      at(S1, "restored"),
      at(S1, "changed-not-restored"),
      at(S1, "event-not-understood"),
      at(S1, "manifest-adopted"),
    ];
    expect(stopCounts(lines, S1)).toEqual({
      denied: 2,
      asked: 1,
      restored: 1,
      changedNotRestored: 1,
      eventNotUnderstood: 1,
      launcherFailed: 0,
    });
  });

  it("8.5 the first Stop of a session counts from its first line, with 0 for absent actions", () => {
    const lines = [at(S1, "restored"), at(S1, "restored")];
    expect(stopCounts(lines, S1)).toEqual({ ...zero, restored: 2 });
  });

  it("8.5 an empty Lock_Log gives 0 for every action", () => {
    expect(stopCounts([], S1)).toEqual(zero);
  });

  it("8.6 summary lines and the lines of other sessions are not counted", () => {
    const lines = [
      at(S2, "denied"),
      at(S1, "asked"),
      at(S2, "summary"),
      at(S2, "restored"),
      at(S1, "summary"),
      at(S2, "denied"),
    ];
    expect(stopCounts(lines, S1)).toEqual(zero);
    expect(stopCounts(lines, S2)).toEqual({ ...zero, denied: 1, restored: 1 });
  });

  it('11.4 event-not-understood lines with sessionId "" after the latest summary of any session are counted once', () => {
    const lines = [
      at("", "event-not-understood"),
      at(S2, "summary"),
      at("", "event-not-understood"),
      at("", "event-not-understood"),
    ];
    expect(stopCounts(lines, S1)).toEqual({ ...zero, eventNotUnderstood: 2 });
    const after = [...lines, at(S1, "summary")];
    expect(stopCounts(after, S2)).toEqual(zero);
  });

  it('8.1 lines with sessionId "" of other actions are not counted for a session', () => {
    const lines = [at("", "denied"), at("", "restored"), at("", "event-not-understood")];
    expect(stopCounts(lines, S1)).toEqual({ ...zero, eventNotUnderstood: 1 });
  });

  it("8.10 launcher-failed lines after the latest summary of any session are counted once", () => {
    const lines = [
      at("", "launcher-failed"),
      at(S2, "summary"),
      at("", "launcher-failed"),
      at("", "launcher-failed"),
      at("", "launcher-failed"),
    ];
    expect(stopCounts(lines, S1)).toEqual({ ...zero, launcherFailed: 3 });
    expect(stopCounts([...lines, at(S1, "summary")], S2)).toEqual(zero);
  });

  it("8.10 launcher-failed is 0 when there are none", () => {
    expect(stopCounts([at(S1, "denied")], S1).launcherFailed).toBe(0);
  });

  it('8.7 a malformed Stop event is counted as one event-not-understood in its summary with sessionId ""', () => {
    const lines = [at(S1, "summary"), at("", "event-not-understood")];
    expect(stopCounts(lines, "")).toEqual({ ...zero, eventNotUnderstood: 1 });
  });

  it('8.7 a summary with sessionId "" does not count a "" line that an earlier summary counted', () => {
    const lines = [
      at("", "event-not-understood"),
      at("", "summary"),
      at("", "event-not-understood"),
      at(S1, "summary"),
      at("", "event-not-understood"),
    ];
    expect(stopCounts(lines, "")).toEqual({ ...zero, eventNotUnderstood: 1 });
  });

  it("8.1 the reason holds the five counts and then the launcher-failed count", () => {
    expect(
      summaryReason({
        denied: 1,
        asked: 2,
        restored: 3,
        changedNotRestored: 4,
        eventNotUnderstood: 5,
        launcherFailed: 0,
      }),
    ).toBe(
      "denied 1, asked 2, restored 3, changed-not-restored 4, event-not-understood 5, launcher-failed 0",
    );
  });
});
