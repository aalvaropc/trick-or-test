import { mkdirSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  askDecision,
  blockedMessage,
  lockedFileDenial,
  lockFolderDenial,
  ownFileDenial,
  refreshDenial,
} from "../../src/lock/core/messages.js";
import { noticeText } from "../../src/lock/core/notice.js";
import { mainPreShell } from "../../src/lock/shell/pre-shell.js";
import { LOCK_DIR, snapshotTree, writeAt } from "../helpers/lock-decoy-state.js";
import {
  bashInput,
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
  root = makeLockedDecoy("lock-pre-shell");
});

afterEach(() => {
  removeTempDir(root);
});

const shell = (command: unknown, cwd: string | null = null) =>
  runMain(mainPreShell, root, preToolUse(root, "execute_bash", bashInput(command, cwd)));
const denied = (stderr: string) => ({ code: 2, stdout: "", stderr: `${stderr}\n` });
const asked = (target: string) => ({ code: 0, stdout: `${askDecision(target)}\n`, stderr: "" });
const allowed = { code: 0, stdout: "", stderr: "" };
const NOTICE = [{ path: "test/b.test.ts", rejected: null, quarantined: false }];

describe("lock-pre-shell denials", () => {
  it("4.1 a Write_Capable_Command that names a Locked_File is denied with the exact text and exit 2", async () => {
    expect(await shell("sed -i s/1/0/ test/a.test.ts")).toEqual(
      denied(lockedFileDenial("test/a.test.ts")),
    );
  });

  it("4.4 a Write_Capable_Command that names an Own_File is denied with the criterion 5 text", async () => {
    expect(await shell("rm trickortest.manifest.json")).toEqual(
      denied(ownFileDenial("trickortest.manifest.json")),
    );
  });

  it("4.4 a command that runs the Refresh_Command is denied with lock:refresh as the path", async () => {
    for (const command of [
      "npm run lock:refresh",
      "yarn lock:refresh",
      "node packages/engine/dist/hooks/lock-refresh.js",
    ]) {
      expect(await shell(command)).toEqual(denied(refreshDenial()));
    }
    expect(refreshDenial()).toBe(ownFileDenial("lock:refresh"));
  });

  it("4.4 a command that only names the Refresh_Command is allowed with no output", async () => {
    for (const command of [
      "git add packages/engine/src/hooks/lock-refresh.ts",
      "npx vitest run test/hooks/lock-refresh.test.ts",
      "grep -r lock-refresh .",
      "npx biome check packages/engine/src/hooks/lock-refresh.ts",
      'git commit -m "feat(guard): add lock:refresh"',
    ]) {
      expect(await shell(command)).toEqual(allowed);
    }
  });

  it("4.19 a command that deletes .trickortest or .trickortest/lock gets the folder guard text", async () => {
    expect(await shell("rm -rf .trickortest")).toEqual(denied(lockFolderDenial(".trickortest")));
    expect(await shell("rm -rf .trickortest/*")).toEqual(denied(lockFolderDenial(".trickortest")));
    expect(await shell("rm -rf .trickortest/lock")).toEqual(
      denied(lockFolderDenial(".trickortest/lock")),
    );
    expect(await shell("git clean -fdx")).toEqual(denied(lockFolderDenial("git clean -x")));
  });

  it("4.15 git rm and git mv of a lock file or a Locked_File are denied", async () => {
    expect(await shell("git rm trickortest.lock.json")).toEqual(
      denied(ownFileDenial("trickortest.lock.json")),
    );
    expect(await shell("git mv test/a.test.ts test/b.test.ts")).toEqual(
      denied(lockedFileDenial("test/a.test.ts")),
    );
  });

  it("10.1 each denial and each ask appends one Lock_Log line with layer 2, the tool and a reason", async () => {
    await shell("sed -i s/1/0/ test/a.test.ts");
    await shell("rm -rf test");
    const base = {
      schemaVersion: 1,
      time: TIME,
      sessionId: SESSION,
      layer: 2,
      tool: "execute_bash",
      reason: expect.any(String),
      rejected: null,
    };
    expect(logOf(root)).toEqual([
      { ...base, path: "test/a.test.ts", action: "denied" },
      { ...base, path: "test", action: "asked" },
    ]);
  });
});

describe("lock-pre-shell asks", () => {
  it("4.2 a command that names a folder holding a Locked_File gets the ask JSON on STDOUT and exit 0", async () => {
    expect(await shell("rm -rf test")).toEqual(asked("test"));
  });

  it("4.16 find test -delete gets the ask decision with an empty STDERR", async () => {
    expect(await shell("find test -delete")).toEqual(asked("test"));
  });

  it("4.13 a command that is both denied and asked is denied only", async () => {
    expect(await shell("rm -rf test && sed -i s/1/0/ test/a.test.ts")).toEqual(
      denied(lockedFileDenial("test/a.test.ts")),
    );
  });

  it("7.10 an ask leaves the Pending_Notice stored", async () => {
    plantNotice(root, NOTICE);
    expect(await shell("rm -rf test")).toEqual(asked("test"));
    expect(noticeExists(root)).toBe(true);
  });
});

describe("lock-pre-shell allows", () => {
  it("4.20 the commands of criterion 20 that must run are allowed with no output", async () => {
    writeAt(root, "new.test.ts", "a new test");
    for (const command of [
      'rm -rf "$TMP/x"',
      'npm test > "$out"',
      "find . -name '*.ts' -exec grep -l x {} +",
      "cp new.test.ts test/",
    ]) {
      expect(await shell(command)).toEqual(allowed);
    }
    expect(logOf(root)).toEqual([]);
  });

  const ORDINARY = (up: string): string[] => [
    "npm test 2>&1 | tail -20",
    "npm run check",
    "git add -A && git commit -m x",
    "git commit -am x",
    "echo x > /dev/null",
    `mkdir -p ${up}.trickortest/x`,
    `cp ${up}test/a.test.ts ${up}test/new.test.ts`,
    `rm -rf ${up}.trickortest/x`,
  ];

  it("4.11 the eight ordinary commands are allowed with no output when tool_input.cwd is null", async () => {
    for (const command of ORDINARY("")) expect(await shell(command)).toEqual(allowed);
  });

  it("4.5 the eight ordinary commands are allowed with no output in a subfolder named by tool_input.cwd", async () => {
    mkdirSync(join(root, "sub"));
    for (const command of ORDINARY("../")) {
      expect(await shell(command, `${root}/sub`)).toEqual(allowed);
    }
  });

  it("4.5 a relative tool_input.cwd resolves against the cwd of the event first", async () => {
    mkdirSync(join(root, "packages", "engine"), { recursive: true });
    for (const command of ORDINARY("../../")) {
      expect(await shell(command, "packages/engine")).toEqual(allowed);
    }
    expect(await shell("sed -i s/1/0/ ../../test/a.test.ts", "packages/engine")).toEqual(
      denied(lockedFileDenial("test/a.test.ts")),
    );
  });

  it("4.3 an allowed command prints nothing and leaves the Pending_Notice stored", async () => {
    plantNotice(root, NOTICE);
    expect(await shell("git stash")).toEqual(allowed);
    expect(noticeExists(root)).toBe(true);
  });
});

describe("lock-pre-shell and the Pending_Notice", () => {
  it("7.1 a denial carries the complete notice after the denial text and clears it", async () => {
    plantNotice(root, NOTICE);
    expect(await shell("rm test/a.test.ts")).toEqual(
      denied(`${lockedFileDenial("test/a.test.ts")}\n${noticeText(NOTICE)}`),
    );
    expect(noticeExists(root)).toBe(false);
  });

  it("7.8 a denial without a pending notice carries no notice text", async () => {
    expect(await shell("rm test/a.test.ts")).toEqual(denied(lockedFileDenial("test/a.test.ts")));
  });
});

describe("lock-pre-shell in the Blocked_State", () => {
  const causes: ["file" | "manifest" | "no-manifest", string[]][] = [
    ["file", ["test/a.test.ts"]],
    ["manifest", ["trickortest.manifest.json"]],
    ["no-manifest", ["trickortest.manifest.json"]],
  ];

  it.each(causes)(
    "4.14 with the %s cause every Shell_Tool call is denied with the text of its cause and no file changes",
    async (cause, paths) => {
      plantBlocked(root, cause, paths);
      const before = snapshotTree(root, [LOCK_DIR]);
      const text = blockedMessage({ cause, paths });
      expect(await shell("ls")).toEqual(denied(text));
      expect(await shell(undefined)).toEqual(denied(text));
      plantNotice(root, NOTICE);
      expect(await shell("npm test")).toEqual(denied(`${text}\n${noticeText(NOTICE)}`));
      expect(snapshotTree(root, [LOCK_DIR])).toEqual(before);
    },
  );
});

describe("lock-pre-shell with events it does not understand", () => {
  it("4.12 a missing or non-string command is allowed and logged as not understood", async () => {
    expect(await shell(undefined)).toEqual(allowed);
    expect(await shell(42)).toEqual(allowed);
    expect(logOf(root).map((l) => [l.action, l.layer, l.tool])).toEqual([
      ["event-not-understood", 2, "execute_bash"],
      ["event-not-understood", 2, "execute_bash"],
    ]);
  });

  it('11.1 STDIN that is empty or not JSON is allowed and logged with the session id ""', async () => {
    expect(await runMain(mainPreShell, root, new Uint8Array())).toEqual(allowed);
    expect(await runMain(mainPreShell, root, "[1, 2")).toEqual(allowed);
    expect(logOf(root).map((l) => [l.action, l.layer, l.sessionId])).toEqual([
      ["event-not-understood", 2, ""],
      ["event-not-understood", 2, ""],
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
      const event = preToolUse(root, tool, { path: "test/a.test.ts" });
      expect(await runMain(mainPreShell, root, event)).toEqual(allowed);
    }
    expect(logOf(root)).toEqual([]);
  });

  it("11.2 a tool that is not a Known_Tool is allowed and adds one event-not-understood line", async () => {
    for (const tool of ["control_bash_process", "createHook", "create_artifact"]) {
      const event = preToolUse(root, tool, bashInput("rm test/a.test.ts"));
      expect(await runMain(mainPreShell, root, event)).toEqual(allowed);
    }
    expect(logOf(root).map((l) => [l.action, l.layer, l.tool])).toEqual([
      ["event-not-understood", 2, "control_bash_process"],
      ["event-not-understood", 2, "createHook"],
      ["event-not-understood", 2, "create_artifact"],
    ]);
  });

  it("11.10 a name that only contains the matcher text is allowed with no output, also while blocked", async () => {
    const copycat = preToolUse(root, "my_execute_bash", bashInput("rm test/a.test.ts"));
    expect(await runMain(mainPreShell, root, copycat)).toEqual(allowed);
    plantBlocked(root, "manifest", ["trickortest.manifest.json"]);
    expect(await runMain(mainPreShell, root, copycat)).toEqual(allowed);
    expect(await shell("ls")).toEqual(
      denied(blockedMessage({ cause: "manifest", paths: ["trickortest.manifest.json"] })),
    );
  });

  it("1.10 an invalid Lock_Config makes the event not understood", async () => {
    writeAt(root, "trickortest.lock.json", "{");
    expect(await shell("rm test/a.test.ts")).toEqual(allowed);
    const lines = logOf(root);
    expect(lines.map((l) => [l.action, l.layer])).toEqual([["event-not-understood", 2]]);
    expect(lines[0]?.reason).toContain("trickortest.lock.json");
  });
});

describe("lock-pre-shell without a Lock_Config", () => {
  it("1.9 allows every command, logs nothing and writes no Lock_State file", async () => {
    const bare = makeTempDir("lock-pre-shell-bare");
    try {
      writeAt(bare, "test/a.test.ts", "x");
      const event = preToolUse(bare, "execute_bash", bashInput("rm -rf .trickortest test"));
      expect(await runMain(mainPreShell, bare, event)).toEqual(allowed);
      expect(readdirSync(bare)).toEqual(["test"]);
    } finally {
      removeTempDir(bare);
    }
  });
});

describe("lock-pre-shell when the Lock_Log cannot be written", () => {
  it("12.10 the denial still applies, and one line about the log goes to STDERR", async () => {
    mkdirSync(join(root, LOCK_DIR, "log.jsonl"), { recursive: true });
    const run = await shell("rm test/a.test.ts");
    expect(run.code).toBe(2);
    expect(run.stdout).toBe("");
    const [first, second, ...rest] = run.stderr.split("\n");
    expect(first).toBe(lockedFileDenial("test/a.test.ts"));
    expect(second).toContain("log");
    expect(rest).toEqual([""]);
  });
});
