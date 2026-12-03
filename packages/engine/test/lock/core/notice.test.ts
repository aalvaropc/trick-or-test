import { describe, expect, it } from "vitest";
import {
  denialText,
  mergeNotice,
  type NoticeEntry,
  noticeHookText,
  noticeText,
  stopReason,
  takeNotice,
} from "../../../src/lock/core/notice.js";

const A = "1111111111111111111111111111111111111111111111111111111111111111";
const B = "2222222222222222222222222222222222222222222222222222222222222222";

const HEAD =
  "TRICK OR TEST NOTICE: the lock restored these locked files to the content recorded in the manifest:";
const TAIL =
  'Do not change locked files by any means. A new test file is allowed. If you believe a locked test contradicts the spec, stop and tell the person which test and which criterion contradict. Each restored file now holds its old content. To keep such a change, a person puts the kept content back into the file and then runs "npm run lock:refresh" in a terminal outside Kiro.';

const kept = (path: string, rejected: string): NoticeEntry => ({
  path,
  rejected,
  quarantined: false,
});
const quarantined = (path: string, rejected: string): NoticeEntry => ({
  path,
  rejected,
  quarantined: true,
});
const deleted = (path: string): NoticeEntry => ({ path, rejected: null, quarantined: false });

describe("Pending_Notice text", () => {
  it("9.3 a notice with one restored file whose bytes were kept", () => {
    expect(noticeText([kept("test/a.test.ts", A)])).toBe(
      `${HEAD}\n- test/a.test.ts (the content that was found is kept in .trickortest/lock/rejected/${A})\n${TAIL}`,
    );
  });

  it("9.3 a notice with one file moved to the Quarantine", () => {
    expect(noticeText([quarantined(".kiro/hooks/extra.json", B)])).toBe(
      `${HEAD}\n- .kiro/hooks/extra.json (the file was moved to .trickortest/lock/quarantine/${B}-extra.json)\n${TAIL}`,
    );
  });

  it("9.3 a notice with one file for which no bytes were kept", () => {
    expect(noticeText([deleted("test/b.test.ts")])).toBe(`${HEAD}\n- test/b.test.ts\n${TAIL}`);
  });

  it("9.3 a notice with three paths puts each part on its own line, separated by one line feed", () => {
    const text = noticeText([
      deleted("test/c.test.ts"),
      quarantined(".kiro/hooks/x.json", B),
      kept("test/a.test.ts", A),
    ]);
    expect(text).toBe(
      [
        HEAD,
        `- .kiro/hooks/x.json (the file was moved to .trickortest/lock/quarantine/${B}-x.json)`,
        `- test/a.test.ts (the content that was found is kept in .trickortest/lock/rejected/${A})`,
        "- test/c.test.ts",
        TAIL,
      ].join("\n"),
    );
    expect(text).not.toContain("\n\n");
  });

  it("9.3 no notice exists for no restored path", () => {
    expect(noticeText([])).toBeUndefined();
  });

  it("7.7 a notice merges two restores into one sorted list without repeats", () => {
    const first = mergeNotice([], [kept("test/b.test.ts", A), kept("test/a.test.ts", A)]);
    const second = mergeNotice(first, [deleted("test/c.test.ts"), kept("test/a.test.ts", B)]);
    expect(second.map((entry) => entry.path)).toEqual([
      "test/a.test.ts",
      "test/b.test.ts",
      "test/c.test.ts",
    ]);
  });

  it("7.7 the later restore of the same path names the bytes it kept", () => {
    const merged = mergeNotice([kept("test/a.test.ts", A)], [kept("test/a.test.ts", B)]);
    expect(merged).toEqual([kept("test/a.test.ts", B)]);
  });

  it("7.5 delivery clears the notice once", () => {
    const first = takeNotice([kept("test/a.test.ts", A)]);
    expect(first.text).toBe(
      `${HEAD}\n- test/a.test.ts (the content that was found is kept in .trickortest/lock/rejected/${A})\n${TAIL}`,
    );
    expect(first.pending).toEqual([]);
    const second = takeNotice(first.pending);
    expect(second.text).toBeUndefined();
    expect(second.pending).toEqual([]);
  });
});

describe("delivery of the notice", () => {
  const DENIAL =
    "BLOCKED by Trick or Test: test/a.test.ts is a locked file, so this tool call was not run. Do not try another way to change it. A new test file is allowed: create one next to it. If you believe a locked test contradicts the spec, stop and tell the person which test and which criterion contradict.";

  it("7.1 a denial carries the notice after the denial text", () => {
    const notice = noticeText([deleted("test/b.test.ts")]);
    expect(denialText(DENIAL, notice)).toBe(`${DENIAL}\n${HEAD}\n- test/b.test.ts\n${TAIL}`);
  });

  it("7.8 a denial carries nothing when no notice exists", () => {
    expect(denialText(DENIAL, undefined)).toBe(DENIAL);
  });

  it("7.2 the Stop reason is the notice alone when no Blocked message is due", () => {
    expect(stopReason("NOTICE", undefined)).toBe("NOTICE");
  });

  it("7.12 the Stop reason is the notice, one line feed and the Blocked message", () => {
    expect(stopReason("NOTICE", "BLOCKED")).toBe("NOTICE\nBLOCKED");
  });

  it("7.12 the Stop reason is the Blocked message alone when no notice exists", () => {
    expect(stopReason(undefined, "BLOCKED")).toBe("BLOCKED");
  });

  it("7.4 there is no Stop reason when nothing is pending or due", () => {
    expect(stopReason(undefined, undefined)).toBeUndefined();
  });

  it("7.11 the Notice_Hook prints the notice, the Blocked message, the adoption line and the launcher line in this order", () => {
    expect(
      noticeHookText({ notice: "NOTICE", blocked: "BLOCKED", adoption: true, launcherFailed: 3 }),
    ).toBe(
      [
        "NOTICE",
        "BLOCKED",
        "TRICK OR TEST: the lock took the manifest of this checkout as its start, because this clone had no copy of it. If you did not expect this, a person should review trickortest.manifest.json with git before relying on the lock.",
        'TRICK OR TEST: the lock was off for 3 hook call(s) because a built hook was missing, failed to load or failed to run. Run "npm ci" and "npm run build".',
      ].join("\n"),
    );
  });

  it("7.13 the Notice_Hook prints the adoption line alone when only it is due", () => {
    expect(
      noticeHookText({ notice: undefined, blocked: undefined, adoption: true, launcherFailed: 0 }),
    ).toBe(
      "TRICK OR TEST: the lock took the manifest of this checkout as its start, because this clone had no copy of it. If you did not expect this, a person should review trickortest.manifest.json with git before relying on the lock.",
    );
  });

  it("7.14 the Notice_Hook prints the launcher line alone when only it is due", () => {
    expect(
      noticeHookText({ notice: undefined, blocked: undefined, adoption: false, launcherFailed: 1 }),
    ).toBe(
      'TRICK OR TEST: the lock was off for 1 hook call(s) because a built hook was missing, failed to load or failed to run. Run "npm ci" and "npm run build".',
    );
  });

  it("7.4 the Notice_Hook prints nothing when nothing is due", () => {
    expect(
      noticeHookText({ notice: undefined, blocked: undefined, adoption: false, launcherFailed: 0 }),
    ).toBeUndefined();
  });
});
