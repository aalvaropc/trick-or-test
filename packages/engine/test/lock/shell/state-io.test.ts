import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { BlockedRecord } from "../../../src/lock/core/blocked-state.js";
import type { NoticeEntry } from "../../../src/lock/core/notice.js";
import {
  blockedOf,
  clearAdoptionPending,
  readAdoptionPending,
  readBlocked,
  readLauncherCursor,
  readPendingNotice,
  writeAdoptionPending,
  writeBlocked,
  writeLauncherCursor,
  writePendingNotice,
} from "../../../src/lock/shell/state-io.js";
import { makeTempDir, removeTempDir } from "../../helpers/lock-temp-dir.js";

const H1 = "1".repeat(64);
const H2 = "2".repeat(64);

let root: string;
const lockDir = (): string => join(root, ".trickortest", "lock");
const stateFile = (name: string): string => join(lockDir(), name);
const plant = (name: string, text: string): void => {
  mkdirSync(lockDir(), { recursive: true });
  writeFileSync(stateFile(name), text);
};

beforeEach(() => {
  root = makeTempDir("lock-state-io");
});

afterEach(() => {
  removeTempDir(root);
});

describe("pending-notice.json", () => {
  const entries: NoticeEntry[] = [
    { path: ".kiro/hooks/x.json", rejected: H2, quarantined: true },
    { path: "test/a.test.ts", rejected: H1, quarantined: false },
    { path: "test/b.test.ts", rejected: null, quarantined: false },
  ];

  it("7.7 is written with its schema version and read back", () => {
    expect(writePendingNotice(root, entries).ok).toBe(true);
    expect(JSON.parse(readFileSync(stateFile("pending-notice.json"), "utf8"))).toEqual({
      schemaVersion: 1,
      entries,
    });
    expect(readPendingNotice(root)).toEqual({ kind: "ok", value: entries });
  });

  it("7.5 writing an empty notice removes the file, so no notice is pending", () => {
    writePendingNotice(root, entries);
    expect(writePendingNotice(root, []).ok).toBe(true);
    expect(readdirSync(lockDir())).toEqual([]);
    expect(readPendingNotice(root)).toEqual({ kind: "missing" });
  });

  it("6.7 a missing file means no notice", () => {
    expect(readPendingNotice(root)).toEqual({ kind: "missing" });
  });

  it("6.7 an unparsable file is reported with its name and is not a notice", () => {
    plant("pending-notice.json", "{ broken");
    const read = readPendingNotice(root);
    expect(read.kind).toBe("invalid");
    if (read.kind === "invalid") expect(read.message).toContain("pending-notice.json");
    plant("pending-notice.json", JSON.stringify({ schemaVersion: 2, entries: [] }));
    expect(readPendingNotice(root).kind).toBe("invalid");
    plant(
      "pending-notice.json",
      JSON.stringify({ schemaVersion: 1, entries: [{ path: "a", rejected: "zz" }] }),
    );
    expect(readPendingNotice(root).kind).toBe("invalid");
  });
});

describe("blocked.json", () => {
  const MANIFEST = ["trickortest.manifest.json"];
  const records: BlockedRecord[] = [
    { schemaVersion: 1, cause: "file", paths: ["a.test.ts", "b.test.ts"], stopDelivered: false },
    { schemaVersion: 1, cause: "manifest", paths: MANIFEST, stopDelivered: true },
    { schemaVersion: 1, cause: "no-manifest", paths: MANIFEST, stopDelivered: false },
  ];

  it("6.3 is written and read back with its cause, paths and Stop mark, for each of the three causes", () => {
    for (const record of records) {
      expect(writeBlocked(root, record).ok).toBe(true);
      expect(JSON.parse(readFileSync(stateFile("blocked.json"), "utf8"))).toEqual(record);
      expect(readBlocked(root)).toEqual({ kind: "ok", value: record });
      expect(blockedOf(readBlocked(root))).toEqual(record);
    }
  });

  it("6.6 writing no record deletes the file", () => {
    writeBlocked(root, records[0]);
    expect(writeBlocked(root, undefined).ok).toBe(true);
    expect(readBlocked(root)).toEqual({ kind: "missing" });
    expect(writeBlocked(root, undefined).ok).toBe(true);
  });

  it("6.7 a missing file does not cause the Blocked_State", () => {
    expect(blockedOf(readBlocked(root))).toBeUndefined();
  });

  it("6.7 an unparsable file is reported and does not cause the Blocked_State", () => {
    for (const text of [
      "not json",
      JSON.stringify({ schemaVersion: 2, cause: "file", paths: [], stopDelivered: false }),
      JSON.stringify({ schemaVersion: 1, cause: "other", paths: [], stopDelivered: false }),
      JSON.stringify({ schemaVersion: 1, cause: "file", paths: ["a"] }),
    ]) {
      plant("blocked.json", text);
      const read = readBlocked(root);
      expect(read.kind).toBe("invalid");
      if (read.kind === "invalid") expect(read.message).toContain("blocked.json");
      expect(blockedOf(read)).toBeUndefined();
    }
  });
});

describe("adoption-pending.json", () => {
  it("7.13 is written with its schema version, read and cleared", () => {
    expect(readAdoptionPending(root)).toEqual({ kind: "missing" });
    expect(writeAdoptionPending(root).ok).toBe(true);
    expect(JSON.parse(readFileSync(stateFile("adoption-pending.json"), "utf8"))).toEqual({
      schemaVersion: 1,
    });
    expect(readAdoptionPending(root)).toEqual({ kind: "ok", value: { schemaVersion: 1 } });
    expect(clearAdoptionPending(root).ok).toBe(true);
    expect(readAdoptionPending(root)).toEqual({ kind: "missing" });
    expect(clearAdoptionPending(root).ok).toBe(true);
  });

  it("6.7 an unparsable file is reported", () => {
    plant("adoption-pending.json", "[]");
    expect(readAdoptionPending(root).kind).toBe("invalid");
  });
});

describe("launcher-cursor.json", () => {
  it("7.14 is written with its schema version and read back as the line to count after", () => {
    expect(writeLauncherCursor(root, 4).ok).toBe(true);
    expect(JSON.parse(readFileSync(stateFile("launcher-cursor.json"), "utf8"))).toEqual({
      schemaVersion: 1,
      line: 4,
    });
    expect(readLauncherCursor(root, 10)).toEqual({ start: 4, status: "ok" });
    expect(readLauncherCursor(root, 4)).toEqual({ start: 4, status: "ok" });
  });

  it("7.14 a missing cursor counts from the first line", () => {
    expect(readLauncherCursor(root, 10)).toEqual({ start: 0, status: "missing" });
  });

  it("6.7 an unparsable cursor counts from the first line", () => {
    const negative = JSON.stringify({ schemaVersion: 1, line: -1 });
    const fraction = JSON.stringify({ schemaVersion: 1, line: 1.5 });
    for (const text of ["x", negative, fraction]) {
      plant("launcher-cursor.json", text);
      expect(readLauncherCursor(root, 10)).toEqual({ start: 0, status: "invalid" });
    }
  });

  it("8.6 a cursor beyond the end of the Lock_Log counts from the first line", () => {
    writeLauncherCursor(root, 5);
    expect(readLauncherCursor(root, 4)).toEqual({ start: 0, status: "out-of-range" });
    expect(readLauncherCursor(root, 5)).toEqual({ start: 5, status: "ok" });
    expect(readLauncherCursor(root, 6)).toEqual({ start: 5, status: "ok" });
  });
});

describe("the Lock_State files", () => {
  const blocked: BlockedRecord = {
    schemaVersion: 1,
    cause: "file",
    paths: ["test/a.test.ts"],
    stopDelivered: false,
  };
  const notice: NoticeEntry[] = [{ path: "test/a.test.ts", rejected: H1, quarantined: false }];

  it("12.5 are the only files written, all of them in .trickortest/lock, with no temporary file left", () => {
    writePendingNotice(root, notice);
    writeBlocked(root, blocked);
    writeAdoptionPending(root);
    writeLauncherCursor(root, 0);
    expect(readdirSync(root)).toEqual([".trickortest"]);
    expect(readdirSync(join(root, ".trickortest"))).toEqual(["lock"]);
    expect(readdirSync(lockDir()).sort()).toEqual([
      "adoption-pending.json",
      "blocked.json",
      "launcher-cursor.json",
      "pending-notice.json",
    ]);
  });

  it("6.7 a state file that cannot be written returns a failure instead of throwing", () => {
    mkdirSync(join(root, ".trickortest"));
    writeFileSync(join(root, ".trickortest", "lock"), "a file in the place of the folder");
    expect(writeBlocked(root, blocked).ok).toBe(false);
    expect(writePendingNotice(root, notice).ok).toBe(false);
  });
});
