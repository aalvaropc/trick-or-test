import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  blockedMessage,
  MANIFEST_BLOCKED_MESSAGE,
  stopBlockDecision,
} from "../../src/lock/core/messages.js";
import { noticeText } from "../../src/lock/core/notice.js";
import { mainStop } from "../../src/lock/shell/stop.js";
import { LOCK_DIR, MANIFEST_COPY, sha256, writeAt } from "../helpers/lock-decoy-state.js";
import {
  logOf,
  makeLockedDecoy,
  noticeExists,
  plantNotice,
  runMain,
  SESSION,
  TIME,
} from "../helpers/lock-entry.js";
import {
  change,
  divergeCopy,
  dropStoreOf,
  launcherLine,
  logLine,
  original,
  plantLog,
  stopEvent,
} from "../helpers/lock-layer3.js";
import { makeTempDir, removeTempDir } from "../helpers/lock-temp-dir.js";

const A = "test/a.test.ts";
const B = "test/b.test.ts";
const OTHER = "sess_11111111-1111-4111-8111-111111111111";
let root: string;

beforeEach(() => {
  root = makeLockedDecoy("lock-stop");
});

afterEach(() => {
  removeTempDir(root);
});

const stop = () => runMain(mainStop, root, stopEvent(root));
const blocks = (reason: string) => ({
  code: 0,
  stdout: `${stopBlockDecision(reason)}\n`,
  stderr: "",
});
const quiet = { code: 0, stdout: "", stderr: "" };
const summaries = () => logOf(root).filter((l) => l.action === "summary");
const summary = (reason: string, sessionId: string = SESSION) => ({
  schemaVersion: 1,
  time: TIME,
  sessionId,
  layer: 5,
  tool: null,
  path: null,
  action: "summary",
  reason,
  rejected: null,
});

describe("lock-stop summary", () => {
  it("8.1 appends one summary line with the five counts of the session and the launcher-failed count, after the comparison", async () => {
    plantLog(root, [
      logLine(),
      logLine({ action: "asked", layer: 2 }),
      logLine(),
      logLine({ sessionId: OTHER }),
      launcherLine("lock-pre-write", 1),
    ]);
    change(root, A, "changed");
    await stop();
    const lines = logOf(root);
    expect(lines.slice(-2).map((l) => l.action)).toEqual(["restored", "summary"]);
    expect(lines.at(-1)).toEqual(
      summary(
        "denied 2, asked 1, restored 1, changed-not-restored 0, event-not-understood 0, launcher-failed 1",
      ),
    );
  });

  it("8.5 the first Stop of a session counts from its first line and reports 0 for each absent action", async () => {
    await stop();
    expect(logOf(root)).toEqual([
      summary(
        "denied 0, asked 0, restored 0, changed-not-restored 0, event-not-understood 0, launcher-failed 0",
      ),
    ]);
  });

  it("8.6 a later Stop counts only the lines after the previous summary of its session", async () => {
    plantLog(root, [logLine(), logLine()]);
    await stop();
    plantLog(root, [...logOf(root), logLine({ action: "asked", layer: 2 })]);
    await stop();
    expect(summaries().map((l) => l.reason)).toEqual([
      "denied 2, asked 0, restored 0, changed-not-restored 0, event-not-understood 0, launcher-failed 0",
      "denied 0, asked 1, restored 0, changed-not-restored 0, event-not-understood 0, launcher-failed 0",
    ]);
  });

  it("8.7 a malformed Stop event still appends one summary that counts it as one event-not-understood", async () => {
    const run = await runMain(mainStop, root, "{ not a stop event");
    expect(run).toEqual(quiet);
    expect(logOf(root).map((l) => [l.action, l.layer, l.sessionId])).toEqual([
      ["event-not-understood", 5, ""],
      ["summary", 5, ""],
    ]);
    expect(summaries()[0]?.reason).toBe(
      "denied 0, asked 0, restored 0, changed-not-restored 0, event-not-understood 1, launcher-failed 0",
    );
  });

  it("8.2 prints nothing when no notice is pending and no Blocked message is due", async () => {
    expect(await stop()).toEqual(quiet);
  });
});

describe("lock-stop delivery", () => {
  it("7.2 a pending notice is cleared and delivered in the block decision", async () => {
    change(root, A, "changed");
    const entries = [{ path: A, rejected: sha256("changed"), quarantined: false }];
    expect(await stop()).toEqual(blocks(noticeText(entries) ?? ""));
    expect(noticeExists(root)).toBe(false);
    expect(readFileSync(join(root, A), "utf8")).toBe(original(A));
  });

  it("8.9 the block decision is the only output, and a second Stop prints nothing", async () => {
    plantNotice(root, [{ path: A, rejected: null, quarantined: false }]);
    expect((await stop()).stdout).toMatch(/^\{"decision":"block","reason":".*"\}\n$/s);
    expect(await stop()).toEqual(quiet);
  });

  it("7.12 a Blocked_State that began in the turn is delivered once, and again when it begins anew", async () => {
    change(root, B, "changed b");
    dropStoreOf(root, B);
    const text = blockedMessage({ cause: "file", paths: [B] });
    expect(await stop()).toEqual(blocks(text));
    expect(await stop()).toEqual(quiet);

    writeFileSync(join(root, B), original(B));
    expect(await stop()).toEqual(quiet);

    change(root, B, "changed again");
    dropStoreOf(root, B);
    expect(await stop()).toEqual(blocks(text));
    expect(await stop()).toEqual(quiet);
  });

  it("7.12 the reason holds the notice, one line feed and the Blocked message", async () => {
    change(root, A, "changed a");
    change(root, B, "changed b");
    dropStoreOf(root, B);
    const notice = noticeText([{ path: A, rejected: sha256("changed a"), quarantined: false }]);
    const blocked = blockedMessage({ cause: "file", paths: [B] });
    expect(await stop()).toEqual(blocks(`${notice}\n${blocked}`));
  });

  it("7.12 a manifest cause that replaces a file cause is a new state and is delivered", async () => {
    change(root, B, "changed b");
    dropStoreOf(root, B);
    await stop();
    divergeCopy(root);
    expect(await stop()).toEqual(blocks(MANIFEST_BLOCKED_MESSAGE));
    expect(await stop()).toEqual(quiet);
  });

  it("8.4 restores only through Compare_And_Restore and never denies: every run exits 0", async () => {
    writeAt(root, MANIFEST_COPY, "{ not json");
    for (let k = 0; k < 3; k++) expect((await stop()).code).toBe(0);
  });
});

describe("lock-stop when the Lock_Log cannot be read or written", () => {
  it("8.8 writes one STDERR line about the log, still delivers the pending notice and exits 0", async () => {
    mkdirSync(join(root, LOCK_DIR, "log.jsonl"), { recursive: true });
    const entries = [{ path: A, rejected: null, quarantined: false }];
    plantNotice(root, entries);
    const run = await stop();
    expect(run.code).toBe(0);
    expect(run.stdout).toBe(`${stopBlockDecision(noticeText(entries) ?? "")}\n`);
    expect(run.stderr.split("\n")).toHaveLength(2);
    expect(run.stderr).toContain("log");
  });
});

describe("lock-stop without a Lock_Config", () => {
  it("1.9 writes no summary line and no Lock_State file", async () => {
    const bare = makeTempDir("lock-stop-bare");
    try {
      writeAt(bare, "README.md", "x");
      expect(await runMain(mainStop, bare, stopEvent(bare))).toEqual(quiet);
      expect(await runMain(mainStop, bare, "garbage")).toEqual(quiet);
      expect(readdirSync(bare)).toEqual(["README.md"]);
    } finally {
      removeTempDir(bare);
    }
  });
});
