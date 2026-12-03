import { mkdirSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { mainPost } from "../../src/lock/shell/post.js";
import { LOCK_DIR, sha256, writeAt } from "../helpers/lock-decoy-state.js";
import { logOf, makeLockedDecoy, noticeExists, runMain, SESSION } from "../helpers/lock-entry.js";
import { change, original, postToolUse } from "../helpers/lock-layer3.js";
import { makeTempDir, removeTempDir } from "../helpers/lock-temp-dir.js";

const A = "test/a.test.ts";
let root: string;

beforeEach(() => {
  root = makeLockedDecoy("lock-post");
});

afterEach(() => {
  removeTempDir(root);
});

const post = (tool: string) => runMain(mainPost, root, postToolUse(root, tool));
const quiet = { code: 0, stdout: "", stderr: "" };
const text = (path: string): string => readFileSync(join(root, path), "utf8");

describe("lock-post", () => {
  it("5.1 runs Compare_And_Restore: a changed Locked_File is restored and noticed", async () => {
    change(root, A, "it('a', () => expect(1).toBe(0));\n");
    expect(await post("execute_bash")).toEqual(quiet);
    expect(text(A)).toBe(original(A));
    expect(noticeExists(root)).toBe(true);
    expect(logOf(root).map((l) => [l.action, l.layer, l.tool, l.path, l.sessionId])).toEqual([
      ["restored", 3, "execute_bash", A, SESSION],
    ]);
  });

  it("5.10 exits 0 and prints nothing for a known tool, and writes no line when nothing changed", async () => {
    expect(await post("fs_write")).toEqual(quiet);
    expect(logOf(root)).toEqual([]);
  });

  it("11.11 a read-only Known_Tool is compared and adds no event-not-understood line", async () => {
    change(root, A, "changed");
    expect(await post("read_file")).toEqual(quiet);
    expect(text(A)).toBe(original(A));
    expect(logOf(root).map((l) => l.action)).toEqual(["restored"]);
  });

  it("11.3 an unknown tool still runs the comparison first, then adds one event-not-understood line", async () => {
    change(root, A, "changed");
    expect(await post("createHook")).toEqual(quiet);
    expect(text(A)).toBe(original(A));
    expect(logOf(root).map((l) => [l.action, l.layer, l.tool])).toEqual([
      ["restored", 3, "createHook"],
      ["event-not-understood", 3, "createHook"],
    ]);
  });

  it('5.11 an event that is not understood still runs the comparison, and is logged with the session id ""', async () => {
    change(root, A, "changed");
    expect(await runMain(mainPost, root, "")).toEqual(quiet);
    expect(await runMain(mainPost, root, "{ not json")).toEqual(quiet);
    expect(text(A)).toBe(original(A));
    expect(logOf(root).map((l) => [l.action, l.layer, l.sessionId, l.tool])).toEqual([
      ["restored", 3, "", null],
      ["event-not-understood", 3, "", null],
      ["event-not-understood", 3, "", null],
    ]);
  });

  it("11.11 the eleven read-only names add no line and the three not-understood names add one each", async () => {
    const readOnly = [
      "read_file",
      "web_fetch",
      "load_resource",
      "tool_call",
      "tool_load",
      "invoke_sub_agent",
      "get_diagnostics",
      "get_process_output",
      "list_processes",
      "remote_web_search",
      "update_session_information",
    ];
    for (const tool of readOnly) expect(await post(tool)).toEqual(quiet);
    expect(logOf(root)).toEqual([]);
    for (const tool of ["control_bash_process", "createHook", "create_artifact"]) {
      expect(await post(tool)).toEqual(quiet);
    }
    expect(logOf(root).map((l) => [l.action, l.tool])).toEqual([
      ["event-not-understood", "control_bash_process"],
      ["event-not-understood", "createHook"],
      ["event-not-understood", "create_artifact"],
    ]);
  });

  it("1.10 an invalid Lock_Config is not understood, and the comparison still runs", async () => {
    writeAt(root, "trickortest.lock.json", "{}");
    change(root, A, "changed");
    expect(await post("execute_bash")).toEqual(quiet);
    expect(text(A)).toBe(original(A));
    const lines = logOf(root);
    expect(lines.map((l) => l.action)).toEqual(["restored", "event-not-understood"]);
    expect(lines[1]?.reason).toContain("trickortest.lock.json");
  });

  it("12.10 a Lock_Log that cannot be written gives one STDERR line and exit 0, and the file is still restored", async () => {
    mkdirSync(join(root, LOCK_DIR, "log.jsonl"), { recursive: true });
    change(root, A, "changed");
    const run = await post("createHook");
    expect(run.code).toBe(0);
    expect(run.stdout).toBe("");
    expect(run.stderr.split("\n")).toHaveLength(2);
    expect(run.stderr).toContain("log");
    expect(text(A)).toBe(original(A));
    expect(readFileSync(join(root, LOCK_DIR, "rejected", sha256("changed")), "utf8")).toBe(
      "changed",
    );
  });
});

describe("lock-post without a Lock_Config", () => {
  it("1.9 compares nothing, logs nothing and writes no Lock_State file", async () => {
    const bare = makeTempDir("lock-post-bare");
    try {
      writeAt(bare, A, "x");
      expect(await runMain(mainPost, bare, postToolUse(bare, "execute_bash"))).toEqual(quiet);
      expect(readdirSync(bare)).toEqual(["test"]);
    } finally {
      removeTempDir(bare);
    }
  });
});
