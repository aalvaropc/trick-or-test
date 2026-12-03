import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  ADOPTION_LINE,
  blockedMessage,
  launcherOffLine,
  MANIFEST_BLOCKED_MESSAGE,
  NO_MANIFEST_BLOCKED_MESSAGE,
} from "../../src/lock/core/messages.js";
import { noticeHookText, noticeText } from "../../src/lock/core/notice.js";
import { mainNotice } from "../../src/lock/shell/notice.js";
import { LOCK_DIR, MANIFEST_COPY, sha256, writeAt } from "../helpers/lock-decoy-state.js";
import {
  logOf,
  makeLockedDecoy,
  noticeExists,
  plantNotice,
  runMain,
} from "../helpers/lock-entry.js";
import {
  change,
  divergeCopy,
  dropStoreOf,
  launcherLine,
  logLine,
  original,
  plantLog,
  promptEvent,
  removeManifests,
} from "../helpers/lock-layer3.js";
import { makeTempDir, removeTempDir } from "../helpers/lock-temp-dir.js";

const A = "test/a.test.ts";
const B = "test/b.test.ts";
let root: string;

beforeEach(() => {
  root = makeLockedDecoy("lock-notice");
});

afterEach(() => {
  removeTempDir(root);
});

const prompt = () => runMain(mainNotice, root, promptEvent(root));
const printed = (text: string) => ({ code: 0, stdout: `${text}\n`, stderr: "" });
const quiet = { code: 0, stdout: "", stderr: "" };
const restoredA = (found: string) => [{ path: A, rejected: sha256(found), quarantined: false }];

describe("lock-notice and the Pending_Notice", () => {
  it("5.1 runs Compare_And_Restore first, so a change made before the prompt is restored and told in the same event", async () => {
    change(root, A, "changed");
    expect(await prompt()).toEqual(printed(noticeText(restoredA("changed")) ?? ""));
    expect(readFileSync(join(root, A), "utf8")).toBe(original(A));
  });

  it("7.3 prints the complete pending notice and clears it", async () => {
    const entries = [
      { path: A, rejected: "a".repeat(64), quarantined: false },
      { path: ".kiro/hooks/x.json", rejected: "b".repeat(64), quarantined: true },
    ];
    plantNotice(root, entries);
    expect(await prompt()).toEqual(printed(noticeText(entries) ?? ""));
    expect(noticeExists(root)).toBe(false);
  });

  it("7.5 each notice is delivered once: the next prompt prints nothing", async () => {
    change(root, A, "changed");
    await prompt();
    expect(await prompt()).toEqual(quiet);
  });

  it("7.4 prints nothing and exits 0 when nothing is due", async () => {
    expect(await prompt()).toEqual(quiet);
    expect(logOf(root)).toEqual([]);
  });

  it("7.9 a notice that cannot be read prints nothing on STDOUT, one line on STDERR, and stays stored", async () => {
    writeAt(root, `${LOCK_DIR}/pending-notice.json`, "{ broken");
    const run = await prompt();
    expect(run.code).toBe(0);
    expect(run.stdout).toBe("");
    expect(run.stderr.split("\n")).toHaveLength(2);
    expect(run.stderr).toContain("pending-notice.json");
    expect(readFileSync(join(root, LOCK_DIR, "pending-notice.json"), "utf8")).toBe("{ broken");
  });

  it("7.9 a notice in the place of which stands a folder prints nothing on STDOUT and one STDERR line", async () => {
    mkdirSync(join(root, LOCK_DIR, "pending-notice.json"), { recursive: true });
    const run = await prompt();
    expect(run).toEqual({ code: 0, stdout: "", stderr: expect.stringContaining("notice") });
    expect(existsSync(join(root, LOCK_DIR, "pending-notice.json"))).toBe(true);
  });
});

describe("lock-notice in the Blocked_State", () => {
  it("7.11 prints the file-cause message at every prompt while the state lasts", async () => {
    change(root, A, "changed");
    dropStoreOf(root, A);
    const text = blockedMessage({ cause: "file", paths: [A] });
    expect(await prompt()).toEqual(printed(text));
    expect(await prompt()).toEqual(printed(text));
  });

  it("7.11 prints the manifest-cause message of 9.12 at every prompt", async () => {
    divergeCopy(root);
    expect(await prompt()).toEqual(printed(MANIFEST_BLOCKED_MESSAGE));
    expect(await prompt()).toEqual(printed(MANIFEST_BLOCKED_MESSAGE));
  });

  it("7.11 prints the no-manifest message of 9.13 at every prompt", async () => {
    removeManifests(root);
    expect(await prompt()).toEqual(printed(NO_MANIFEST_BLOCKED_MESSAGE));
    expect(await prompt()).toEqual(printed(NO_MANIFEST_BLOCKED_MESSAGE));
  });

  it("7.11 prints the Blocked message after the notice, and only the notice is cleared", async () => {
    change(root, A, "changed a");
    change(root, B, "changed b");
    dropStoreOf(root, B);
    const blocked = blockedMessage({ cause: "file", paths: [B] });
    expect(await prompt()).toEqual(printed(`${noticeText(restoredA("changed a"))}\n${blocked}`));
    expect(await prompt()).toEqual(printed(blocked));
  });
});

describe("lock-notice and the adoption line", () => {
  it("7.13 prints the adoption line once, in the same event when lock-notice wrote the copy", async () => {
    rmSync(join(root, MANIFEST_COPY));
    expect(await prompt()).toEqual(printed(ADOPTION_LINE));
    expect(existsSync(join(root, LOCK_DIR, "adoption-pending.json"))).toBe(false);
    expect(await prompt()).toEqual(quiet);
  });

  it("7.13 prints the adoption line that an earlier hook recorded", async () => {
    writeAt(root, `${LOCK_DIR}/adoption-pending.json`, '{ "schemaVersion": 1 }');
    expect(await prompt()).toEqual(printed(ADOPTION_LINE));
    expect(await prompt()).toEqual(quiet);
  });
});

describe("lock-notice and the launcher line", () => {
  it("7.14 prints the launcher line once for the launcher-failed lines after the cursor, and moves it", async () => {
    plantLog(root, [
      launcherLine("lock-pre-write", 1),
      logLine(),
      launcherLine("lock-post", 3),
      launcherLine("lock-stop", 5),
    ]);
    expect(await prompt()).toEqual(printed(launcherOffLine(3)));
    expect(await prompt()).toEqual(quiet);
    const cursor = readFileSync(join(root, LOCK_DIR, "launcher-cursor.json"), "utf8");
    expect(JSON.parse(cursor)).toEqual({ schemaVersion: 1, line: 4 });
    plantLog(root, [...logOf(root), launcherLine("lock-pre-shell", 2)]);
    expect(await prompt()).toEqual(printed(launcherOffLine(1)));
  });

  it("7.14 a cursor beyond the end of the Lock_Log counts from the first line", async () => {
    writeAt(root, `${LOCK_DIR}/launcher-cursor.json`, '{ "schemaVersion": 1, "line": 99 }');
    plantLog(root, [launcherLine("lock-post", 3)]);
    expect(await prompt()).toEqual(printed(launcherOffLine(1)));
  });
});

describe("lock-notice output order", () => {
  it("7.13 prints the notice, the Blocked message, the adoption line and the launcher line, in this order", async () => {
    plantLog(root, [launcherLine("lock-post", 3), launcherLine("lock-post", 3)]);
    rmSync(join(root, MANIFEST_COPY));
    change(root, A, "changed a");
    change(root, B, "changed b");
    dropStoreOf(root, B);
    const expected = noticeHookText({
      notice: noticeText(restoredA("changed a")),
      blocked: blockedMessage({ cause: "file", paths: [B] }),
      adoption: true,
      launcherFailed: 2,
    });
    expect(await prompt()).toEqual(printed(expected ?? ""));
  });
});

describe("lock-notice with events it does not understand", () => {
  it("7.6 an event that is not understood still runs the comparison, is logged with layer 4, and exits 0", async () => {
    change(root, A, "changed");
    const run = await runMain(mainNotice, root, "not json");
    expect(run).toEqual(printed(noticeText(restoredA("changed")) ?? ""));
    expect(readFileSync(join(root, A), "utf8")).toBe(original(A));
    expect(logOf(root).map((l) => [l.action, l.layer, l.sessionId])).toEqual([
      ["restored", 3, ""],
      ["event-not-understood", 4, ""],
    ]);
  });
});

describe("lock-notice without a Lock_Config", () => {
  it("1.9 prints nothing, logs nothing and writes no Lock_State file", async () => {
    const bare = makeTempDir("lock-notice-bare");
    try {
      writeAt(bare, "README.md", "x");
      expect(await runMain(mainNotice, bare, promptEvent(bare))).toEqual(quiet);
      expect(readdirSync(bare)).toEqual(["README.md"]);
    } finally {
      removeTempDir(bare);
    }
  });
});
