import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  appendLogLine,
  appendLogLineOrReport,
  lockLogLine,
  readLogRecords,
} from "../../../src/lock/shell/log-io.js";
import { readEvent, sessionIdOf, stopEventSchema } from "../../../src/lock/shell/read-event.js";
import type { LockLogLine } from "../../../src/report/lock-log.js";
import { parseLockLogLines } from "../../../src/report/lock-log.js";
import { makeTempDir, removeTempDir } from "../../helpers/lock-temp-dir.js";

const SESSION = "sess_00000000-0000-4000-8000-000000000000";
const TIME = "2026-11-29T22:15:30.000Z";

const record = (over: Partial<LockLogLine> = {}): LockLogLine => ({
  schemaVersion: 1,
  time: TIME,
  sessionId: SESSION,
  layer: 1,
  tool: "fs_write",
  path: "test/a.test.ts",
  action: "denied",
  reason: "write to a locked file",
  rejected: null,
  ...over,
});

let root: string;
const logPath = (): string => join(root, ".trickortest", "lock", "log.jsonl");

beforeEach(() => {
  root = makeTempDir("lock-log-io");
});

afterEach(() => {
  removeTempDir(root);
});

describe("appendLogLine", () => {
  it("10.1 one record is one JSON line ended by a single line feed, and the lock folder is created", () => {
    expect(appendLogLine(root, record())).toEqual({ ok: true, value: undefined });
    expect(readFileSync(logPath(), "utf8")).toBe(
      '{"schemaVersion":1,"time":"2026-11-29T22:15:30.000Z","sessionId":"sess_00000000-0000-4000-8000-000000000000","layer":1,"tool":"fs_write","path":"test/a.test.ts","action":"denied","reason":"write to a locked file","rejected":null}\n',
    );
  });

  it("10.10 an append leaves every earlier byte of the Lock_Log as it was", () => {
    mkdirSync(join(root, ".trickortest", "lock"), { recursive: true });
    const earlier = 'first line\n{"not":"a record"}\n';
    writeFileSync(logPath(), earlier);
    expect(appendLogLine(root, record({ action: "asked", layer: 2 })).ok).toBe(true);
    const text = readFileSync(logPath(), "utf8");
    expect(text.startsWith(earlier)).toBe(true);
    expect(text.slice(earlier.length).split("\n")).toHaveLength(2);
    expect(text.endsWith("}\n")).toBe(true);
  });

  it("10.6 an append that fails returns a failure instead of throwing", () => {
    mkdirSync(join(root, ".trickortest"));
    writeFileSync(join(root, ".trickortest", "lock"), "a file in the place of the folder");
    const result = appendLogLine(root, record());
    expect(result.ok).toBe(false);
  });
});

describe("appendLogLineOrReport", () => {
  it("11.8 a failed append makes the caller write exactly one line to STDERR", () => {
    mkdirSync(join(root, ".trickortest"));
    writeFileSync(join(root, ".trickortest", "lock"), "a file in the place of the folder");
    const written: string[] = [];
    appendLogLineOrReport(root, record(), (text) => written.push(text));
    expect(written).toHaveLength(1);
    const [line] = written;
    expect(line?.endsWith("\n")).toBe(true);
    expect(line?.split("\n")).toHaveLength(2);
    expect(line).toContain("log");
  });

  it("10.1 a successful append writes nothing to STDERR", () => {
    const written: string[] = [];
    appendLogLineOrReport(root, record(), (text) => written.push(text));
    expect(written).toEqual([]);
    expect(readdirSync(join(root, ".trickortest", "lock"))).toEqual(["log.jsonl"]);
  });
});

describe("lockLogLine", () => {
  it("10.5 a reason longer than 200 characters is cut to 200, so the line still parses", () => {
    const line = lockLogLine({
      time: TIME,
      sessionId: SESSION,
      layer: 2,
      tool: "execute_bash",
      path: null,
      action: "event-not-understood",
      reason: "x".repeat(250),
    });
    expect(line.reason).toHaveLength(200);
    expect(line.rejected).toBeNull();
    expect(line.schemaVersion).toBe(1);
    expect(appendLogLine(root, line).ok).toBe(true);
  });

  it("10.5 a reason on several lines is kept on one line", () => {
    const line = lockLogLine({
      time: TIME,
      sessionId: "",
      layer: 3,
      tool: null,
      path: null,
      action: "event-not-understood",
      reason: "first\nsecond",
    });
    expect(line.reason).not.toContain("\n");
    expect(line.reason.length).toBeGreaterThan(0);
  });

  it('10.12 the line of an event that was not understood has the session id ""', () => {
    const read = readEvent(new TextEncoder().encode("not json"), stopEventSchema);
    expect(read.ok).toBe(false);
    const line = lockLogLine({
      time: TIME,
      sessionId: sessionIdOf(read),
      layer: 5,
      tool: null,
      path: null,
      action: "event-not-understood",
      reason: read.ok ? "understood" : read.error,
    });
    expect(appendLogLine(root, line).ok).toBe(true);
    const parsed = parseLockLogLines(readFileSync(logPath(), "utf8"));
    expect(parsed.ok).toBe(true);
    if (parsed.ok) expect(parsed.value.map((l) => l.sessionId)).toEqual([""]);
  });
});

describe("readLogRecords", () => {
  it("6.7 a missing Lock_Log reads as no lines", () => {
    expect(readLogRecords(root)).toEqual({ ok: true, value: { records: [], lineCount: 0 } });
  });

  it("10.9 a line that does not parse is skipped, and the other lines keep their line numbers", () => {
    mkdirSync(join(root, ".trickortest", "lock"), { recursive: true });
    const first = record();
    const third = record({ action: "launcher-failed", sessionId: "", tool: null, path: null });
    writeFileSync(
      logPath(),
      `${JSON.stringify(first)}\n{"broken": true}\n${JSON.stringify(third)}\n`,
    );
    expect(readLogRecords(root)).toEqual({
      ok: true,
      value: {
        records: [
          { line: 1, record: first },
          { line: 3, record: third },
        ],
        lineCount: 3,
      },
    });
  });

  it("8.8 a Lock_Log that cannot be read is a failure", () => {
    mkdirSync(logPath(), { recursive: true });
    expect(readLogRecords(root).ok).toBe(false);
  });
});
