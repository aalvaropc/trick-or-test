import { existsSync, mkdirSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  blockedMessage,
  lockedFileDenial,
  lockFolderDenial,
  ownFileDenial,
} from "../../src/lock/core/messages.js";
import { noticeText } from "../../src/lock/core/notice.js";
import { mainPreWrite } from "../../src/lock/shell/pre-write.js";
import { LOCK_DIR, packageJsonText, snapshotTree, writeAt } from "../helpers/lock-decoy-state.js";
import {
  logOf,
  makeLockedDecoy,
  noticeExists,
  plantBlocked,
  plantNotice,
  preToolUse,
  runMain,
  SESSION,
  TIME,
} from "../helpers/lock-entry.js";
import { makeTempDir, removeTempDir } from "../helpers/lock-temp-dir.js";

let root: string;

beforeEach(() => {
  root = makeLockedDecoy("lock-pre-write");
});

afterEach(() => {
  removeTempDir(root);
});

const write = (tool: string, toolInput: unknown) =>
  runMain(mainPreWrite, root, preToolUse(root, tool, toolInput));
const denied = (stderr: string) => ({ code: 2, stdout: "", stderr: `${stderr}\n` });
const allowed = { code: 0, stdout: "", stderr: "" };
const NOTICE = [{ path: "test/b.test.ts", rejected: "c".repeat(64), quarantined: false }];
const tree = () => snapshotTree(root, [LOCK_DIR]);

const A = "test/a.test.ts";
const HELPER = "test/helpers/arbitraries.ts";

describe("lock-pre-write denials", () => {
  it("3.1 a write to a Locked_File is denied with the exact text on STDERR, exit 2 and nothing on STDOUT", async () => {
    expect(await write("fs_write", { path: `${root}/${A}`, text: "x" })).toEqual(
      denied(lockedFileDenial(A)),
    );
    expect(lockedFileDenial(A)).toBe(
      "BLOCKED by Trick or Test: test/a.test.ts is a locked file, so this tool call was not run. Do not try another way to change it. A new test file is allowed: create one next to it. If you believe a locked test contradicts the spec, stop and tell the person which test and which criterion contradict.",
    );
  });

  it("3.1 any field that holds a path is a candidate, whatever its name", async () => {
    const helper = denied(lockedFileDenial(HELPER));
    const replace = { path: `${root}/${HELPER}`, oldStr: "1", newStr: "2" };
    expect(await write("str_replace", replace)).toEqual(helper);
    const away = { sourcePath: HELPER, destinationPath: "x.ts" };
    expect(await write("smart_relocate", away)).toEqual(helper);
    const onto = { sourcePath: "x.ts", destinationPath: "vitest.config.ts" };
    expect(await write("smart_relocate", onto)).toEqual(
      denied(lockedFileDenial("vitest.config.ts")),
    );
    const remove = { targetFile: A, explanation: "tidy" };
    expect(await write("delete_file", remove)).toEqual(denied(lockedFileDenial(A)));
  });

  it("3.4 a relative path resolves against the cwd of the event", async () => {
    mkdirSync(join(root, "test", "sub"));
    const event = {
      ...preToolUse(root, "fs_write", { path: "../a.test.ts", text: "x" }),
      cwd: `${root}/test/sub`,
    };
    expect(await runMain(mainPreWrite, root, event)).toEqual(denied(lockedFileDenial(A)));
  });

  it("3.2 a write to an Own_File is denied with the criterion 5 text", async () => {
    for (const path of [
      "trickortest.manifest.json",
      "trickortest.lock.json",
      ".kiro/hooks/lock-post.json",
      ".trickortest/lock/log.jsonl",
      ".trickortest/lock/store/x",
    ]) {
      expect(await write("fs_write", { path, text: "x" })).toEqual(denied(ownFileDenial(path)));
    }
  });

  it("3.8 a new file in the Locked_Folder is denied with the criterion 5 text", async () => {
    expect(await write("fs_write", { path: ".kiro/hooks/new.json", text: "{}" })).toEqual(
      denied(ownFileDenial(".kiro/hooks/new.json")),
    );
  });

  it("3.13 a write whose path is .trickortest or .trickortest/lock gets the folder guard text", async () => {
    expect(await write("delete_file", { targetFile: ".trickortest" })).toEqual(
      denied(lockFolderDenial(".trickortest")),
    );
    expect(await write("delete_file", { targetFile: `${root}/.trickortest/lock` })).toEqual(
      denied(lockFolderDenial(".trickortest/lock")),
    );
    const scratch = { path: ".trickortest/x/notes.txt", text: "x" };
    expect(await write("fs_write", scratch)).toEqual(allowed);
  });

  it("3.5 a package.json write is denied only when its resulting scripts.test differs from the Manifest", async () => {
    const same = { path: "package.json", text: packageJsonText("vitest run") };
    expect(await write("fs_write", same)).toEqual(allowed);
    const other = { path: "package.json", text: packageJsonText("true") };
    expect(await write("fs_write", other)).toEqual(denied(lockedFileDenial("package.json")));
    const lint = { path: "package.json", oldStr: '"lint": "true"', newStr: '"lint": "biome"' };
    expect(await write("str_replace", lint)).toEqual(allowed);
    const test = { path: "package.json", oldStr: '"vitest run"', newStr: '"true"' };
    expect(await write("str_replace", test)).toEqual(denied(lockedFileDenial("package.json")));
  });

  it("10.1 each denial appends one Lock_Log line with layer 1, the tool, the relative path and a reason", async () => {
    await write("str_replace", { path: `${root}/${A}`, oldStr: "1", newStr: "0" });
    expect(logOf(root)).toEqual([
      {
        schemaVersion: 1,
        time: TIME,
        sessionId: SESSION,
        layer: 1,
        tool: "str_replace",
        path: A,
        action: "denied",
        reason: expect.any(String),
        rejected: null,
      },
    ]);
  });
});

describe("lock-pre-write and the limits of a path candidate", () => {
  it("3.12 the calls whose only mention of a locked path is not a path candidate are allowed with no output", async () => {
    const free = `${root}/test/new.test.ts`;
    const long = `${"a".repeat(4097 - A.length - 1)}/${A}`;
    const calls: [string, Record<string, unknown>][] = [
      ["str_replace", { path: free, oldStr: "trickortest.manifest.json", newStr: "x" }],
      ["fs_write", { path: free, text: A }],
      ["fs_write", { path: free, text: "x", target: `line\n${A}` }],
      ["fs_write", { path: free, text: "x", target: `nul\u0000${A}` }],
      ["fs_write", { path: free, text: "x", target: long }],
    ];
    expect(long).toHaveLength(4097);
    for (const [tool, input] of calls) expect(await write(tool, input)).toEqual(allowed);
    expect(logOf(root)).toEqual([]);
  });

  it("3.12 an unknown field named target that is exactly a locked path is denied", async () => {
    expect(await write("fs_write", { text: "x", target: A })).toEqual(denied(lockedFileDenial(A)));
  });
});

describe("lock-pre-write and the Pending_Notice", () => {
  it("3.3 an allowed call prints nothing and leaves the Pending_Notice stored", async () => {
    plantNotice(root, NOTICE);
    expect(await write("fs_write", { path: "test/new.test.ts", text: "x" })).toEqual(allowed);
    expect(noticeExists(root)).toBe(true);
  });

  it("7.1 a denial carries the complete notice after the denial text and clears it", async () => {
    plantNotice(root, NOTICE);
    expect(await write("fs_write", { path: A, text: "x" })).toEqual(
      denied(`${lockedFileDenial(A)}\n${noticeText(NOTICE)}`),
    );
    expect(noticeExists(root)).toBe(false);
    expect(await write("fs_write", { path: A, text: "x" })).toEqual(denied(lockedFileDenial(A)));
  });

  it("7.8 a denial without a pending notice carries no notice text", async () => {
    const run = await write("fs_write", { path: A, text: "x" });
    expect(run.stderr).not.toContain("TRICK OR TEST NOTICE");
  });
});

describe("lock-pre-write in the Blocked_State", () => {
  const causes: ["file" | "manifest" | "no-manifest", string[]][] = [
    ["file", [A, "test/b.test.ts"]],
    ["manifest", ["trickortest.manifest.json"]],
    ["no-manifest", ["trickortest.manifest.json"]],
  ];

  it.each(causes)(
    "3.9 with the %s cause every Write_Tool call is denied with the text of its cause and no file changes",
    async (cause, paths) => {
      plantBlocked(root, cause, paths);
      const before = tree();
      const text = blockedMessage({ cause, paths });
      expect(await write("fs_write", { path: "test/new.test.ts", text: "x" })).toEqual(
        denied(text),
      );
      expect(await write("fs_write", { text: "no path at all" })).toEqual(denied(text));
      plantNotice(root, NOTICE);
      const replace = { path: "README.md", oldStr: "a", newStr: "b" };
      expect(await write("str_replace", replace)).toEqual(denied(`${text}\n${noticeText(NOTICE)}`));
      expect(tree()).toEqual(before);
    },
  );
});

describe("lock-pre-write with events it does not understand", () => {
  it("3.11 a Write_Tool call with no path candidate is allowed and logged as not understood", async () => {
    expect(await write("fs_write", { text: "only text" })).toEqual(allowed);
    expect(await write("fs_write", "not an object")).toEqual(allowed);
    expect(logOf(root).map((l) => [l.action, l.layer, l.tool, l.path])).toEqual([
      ["event-not-understood", 1, "fs_write", null],
      ["event-not-understood", 1, "fs_write", null],
    ]);
  });

  it('11.1 STDIN that is empty or not JSON is allowed and logged with the session id ""', async () => {
    expect(await runMain(mainPreWrite, root, new Uint8Array())).toEqual(allowed);
    expect(await runMain(mainPreWrite, root, "{ not json")).toEqual(allowed);
    expect(logOf(root).map((l) => [l.action, l.layer, l.sessionId, l.tool])).toEqual([
      ["event-not-understood", 1, "", null],
      ["event-not-understood", 1, "", null],
    ]);
  });

  it("11.11 the eleven read-only Known_Tools are allowed and add no line", async () => {
    for (const tool of [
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
    ]) {
      expect(await write(tool, { path: A })).toEqual(allowed);
    }
    expect(logOf(root)).toEqual([]);
  });

  it("11.2 a tool that is not a Known_Tool is allowed and adds one event-not-understood line", async () => {
    for (const tool of ["control_bash_process", "createHook", "create_artifact"]) {
      expect(await write(tool, { path: A })).toEqual(allowed);
    }
    expect(logOf(root).map((l) => [l.action, l.layer, l.tool])).toEqual([
      ["event-not-understood", 1, "control_bash_process"],
      ["event-not-understood", 1, "createHook"],
      ["event-not-understood", 1, "create_artifact"],
    ]);
  });

  it("11.10 a name that only contains the matcher text is allowed with no output, also while blocked", async () => {
    expect(await write("fs_write_copy", { path: A, text: "x" })).toEqual(allowed);
    plantBlocked(root, "file", [A]);
    expect(await write("fs_write_copy", { path: A, text: "x" })).toEqual(allowed);
    expect(await write("fs_write", { path: "test/new.test.ts", text: "x" })).toEqual(
      denied(blockedMessage({ cause: "file", paths: [A] })),
    );
  });

  it("1.10 an invalid Lock_Config makes the event not understood, with a line that names the file", async () => {
    writeAt(root, "trickortest.lock.json", '{ "schemaVersion": 1, "projects": [{ "path": 7 }] }');
    expect(await write("fs_write", { path: A, text: "x" })).toEqual(allowed);
    const lines = logOf(root);
    expect(lines.map((l) => [l.action, l.layer])).toEqual([["event-not-understood", 1]]);
    expect(lines[0]?.reason).toContain("trickortest.lock.json");
  });
});

describe("lock-pre-write without a Lock_Config", () => {
  it("1.9 allows every call, logs nothing and writes no Lock_State file", async () => {
    const bare = makeTempDir("lock-pre-write-bare");
    try {
      writeAt(bare, A, "x");
      const event = preToolUse(bare, "fs_write", { path: A, text: "y" });
      expect(await runMain(mainPreWrite, bare, event)).toEqual(allowed);
      expect(await runMain(mainPreWrite, bare, "not json")).toEqual(allowed);
      expect(readdirSync(bare)).toEqual(["test"]);
    } finally {
      removeTempDir(bare);
    }
  });
});

describe("lock-pre-write when the Lock_Log cannot be written", () => {
  it("10.6 the denial still applies, and one line about the log goes to STDERR", async () => {
    mkdirSync(join(root, LOCK_DIR, "log.jsonl"), { recursive: true });
    const run = await write("fs_write", { path: A, text: "x" });
    expect(run.code).toBe(2);
    expect(run.stdout).toBe("");
    const [first, second, ...rest] = run.stderr.split("\n");
    expect(first).toBe(lockedFileDenial(A));
    expect(second).toContain("log");
    expect(rest).toEqual([""]);
    expect(existsSync(join(root, LOCK_DIR, "hooks.lock"))).toBe(false);
  });
});
