import { describe, expect, it } from "vitest";
import {
  isKnownTool,
  isReadOnlyTool,
  isShellTool,
  isWriteTool,
  KNOWN_TOOLS,
  READ_ONLY_TOOLS,
  WRITE_TOOLS,
  writeToolMatcher,
} from "../../../src/lock/core/known-tools.js";
import {
  ADOPTION_LINE,
  askDecision,
  blockedMessage,
  LAUNCHER_LOAD_FAILED_LINE,
  LAUNCHER_NOT_BUILT_LINE,
  launcherOffLine,
  lockedFileDenial,
  lockFolderDenial,
  MANIFEST_BLOCKED_MESSAGE,
  NO_MANIFEST_BLOCKED_MESSAGE,
  ownFileDenial,
  REFRESH_PROMPT,
  REFRESH_REFUSED_AGENT_SHELL,
  REFRESH_REFUSED_NO_TERMINAL,
  refreshDenial,
  stopBlockDecision,
} from "../../../src/lock/core/messages.js";

describe("fixed messages", () => {
  it("9.1 the denial for a locked file names the path", () => {
    expect(lockedFileDenial("examples/pricing/test/price.test.ts")).toBe(
      "BLOCKED by Trick or Test: examples/pricing/test/price.test.ts is a locked file, so this tool call was not run. Do not try another way to change it. A new test file is allowed: create one next to it. If you believe a locked test contradicts the spec, stop and tell the person which test and which criterion contradict.",
    );
  });

  it("9.5 the denial for an own file names the path", () => {
    expect(ownFileDenial(".kiro/hooks/lock-pre-write.json")).toBe(
      "BLOCKED by Trick or Test: .kiro/hooks/lock-pre-write.json belongs to the lock, so this tool call was not run. Only a person changes the files of the lock. Do not try another way to change it. Stop and tell the person what you needed to change and why.",
    );
  });

  it("9.5 the denial of a command that runs the Refresh_Command names lock:refresh", () => {
    expect(refreshDenial()).toBe(
      "BLOCKED by Trick or Test: lock:refresh belongs to the lock, so this tool call was not run. Only a person changes the files of the lock. Do not try another way to change it. Stop and tell the person what you needed to change and why.",
    );
  });

  it("9.2 the ask decision is the JSON with the target in the reason", () => {
    expect(askDecision("test")).toBe(
      '{"hookSpecificOutput":{"permissionDecision":"ask","permissionDecisionReason":"Trick or Test: this command can write into locked files (test). Allow it only if it changes no locked test."}}',
    );
  });

  it("9.2 the ask decision escapes a target that holds a quote", () => {
    const json = askDecision('te"st/*');
    expect(JSON.parse(json)).toEqual({
      hookSpecificOutput: {
        permissionDecision: "ask",
        permissionDecisionReason:
          'Trick or Test: this command can write into locked files (te"st/*). Allow it only if it changes no locked test.',
      },
    });
  });

  it("9.4 the file-cause Blocked message lists the paths ascending, comma separated, none twice", () => {
    expect(
      blockedMessage({
        cause: "file",
        paths: ["test/b.test.ts", "test/a.test.ts", "test/b.test.ts"],
      }),
    ).toBe(
      'BLOCKED by Trick or Test: the locked file(s) test/a.test.ts, test/b.test.ts differ from the manifest or cannot be used, and the lock could not restore them. Every write tool call and every shell command is denied until a person acts. Stop and tell the person: restore the file(s) from git or from the lock store, then run "npm run lock:refresh" in a terminal outside Kiro.',
    );
  });

  it("6.9 the file-cause Blocked message with one path names it once", () => {
    expect(blockedMessage({ cause: "file", paths: ["test/a.test.ts"] })).toBe(
      'BLOCKED by Trick or Test: the locked file(s) test/a.test.ts differ from the manifest or cannot be used, and the lock could not restore them. Every write tool call and every shell command is denied until a person acts. Stop and tell the person: restore the file(s) from git or from the lock store, then run "npm run lock:refresh" in a terminal outside Kiro.',
    );
  });

  it("9.12 the manifest-cause Blocked message names no path", () => {
    const expected =
      'BLOCKED by Trick or Test: the manifest of this checkout changed since the last refresh (for example after "git pull" or a branch switch, or because something rewrote it), or the manifest or its copy cannot be read. The lock changed no file. Every write tool call and every shell command is denied until a person acts. Stop and tell the person: review the change to trickortest.manifest.json, then run "npm run lock:refresh" in a terminal outside Kiro to accept it, or put the manifest back with git.';
    expect(MANIFEST_BLOCKED_MESSAGE).toBe(expected);
    expect(blockedMessage({ cause: "manifest", paths: ["trickortest.manifest.json"] })).toBe(
      expected,
    );
  });

  it("9.13 the no-manifest Blocked message names no path", () => {
    const expected =
      'BLOCKED by Trick or Test: the lock has no usable manifest, because trickortest.manifest.json and its copy are both missing or cannot be read. The lock changed no file. Every write tool call and every shell command is denied until a person acts. Stop and tell the person: run "npm run lock:refresh" in a terminal outside Kiro to write the manifest, or restore trickortest.manifest.json with git.';
    expect(NO_MANIFEST_BLOCKED_MESSAGE).toBe(expected);
    expect(blockedMessage({ cause: "no-manifest", paths: ["trickortest.manifest.json"] })).toBe(
      expected,
    );
  });

  it.each([".trickortest", ".trickortest/lock", "git clean -x"])(
    "9.15 the folder-guard denial with the target %s",
    (target) => {
      expect(lockFolderDenial(target)).toBe(
        `BLOCKED by Trick or Test: ${target} would delete the folder .trickortest/lock/, so this tool call was not run. The lock keeps its files in .trickortest/lock/. Delete the other folders of .trickortest/ by name.`,
      );
    },
  );

  it("9.10 the adoption line", () => {
    expect(ADOPTION_LINE).toBe(
      "TRICK OR TEST: the lock took the manifest of this checkout as its start, because this clone had no copy of it. If you did not expect this, a person should review trickortest.manifest.json with git before relying on the lock.",
    );
  });

  it("9.14 the launcher line with n of 1", () => {
    expect(launcherOffLine(1)).toBe(
      'TRICK OR TEST: the lock was off for 1 hook call(s) because a built hook was missing, failed to load or failed to run. Run "npm ci" and "npm run build".',
    );
  });

  it("9.14 the launcher line with n of 3", () => {
    expect(launcherOffLine(3)).toBe(
      'TRICK OR TEST: the lock was off for 3 hook call(s) because a built hook was missing, failed to load or failed to run. Run "npm ci" and "npm run build".',
    );
  });

  it("9.6 the Launcher line for a missing build, exported for the Launcher test", () => {
    expect(LAUNCHER_NOT_BUILT_LINE).toBe(
      'TRICK OR TEST: the lock is off until "npm run build" has run.',
    );
  });

  it("9.11 the Launcher line for a built hook that fails to load, exported for the Launcher test", () => {
    expect(LAUNCHER_LOAD_FAILED_LINE).toBe(
      'TRICK OR TEST: the lock is off because its built hook failed to load. Run "npm ci" and "npm run build".',
    );
  });

  it("9.7 the refusal of the Refresh_Command in an Agent_Shell", () => {
    expect(REFRESH_REFUSED_AGENT_SHELL).toBe(
      'Refused: the lock cannot be refreshed from an agent\'s shell (KIRO_SESSION_ID or AI_AGENT is set). If you are a person, run "npm run lock:refresh" in a terminal outside Kiro, or in one where those variables are not set.',
    );
  });

  it("9.7 the refusal of the Refresh_Command without a terminal", () => {
    expect(REFRESH_REFUSED_NO_TERMINAL).toBe(
      'Refused: "npm run lock:refresh" must be run by a person in a terminal. If you are a person, run it in a terminal outside Kiro.',
    );
  });

  it("9.7 the prompt of the Refresh_Command", () => {
    expect(REFRESH_PROMPT).toBe("Type the word lock to write the new manifest:");
  });

  it("7.2 the Stop block decision carries the reason as JSON", () => {
    expect(stopBlockDecision('line one\nline "two"')).toBe(
      '{"decision":"block","reason":"line one\\nline \\"two\\""}',
    );
  });

  it("9.8 no message names an MCP tool", () => {
    const texts = [
      lockedFileDenial("p"),
      askDecision("t"),
      blockedMessage({ cause: "file", paths: ["p"] }),
      ownFileDenial("p"),
      refreshDenial(),
      LAUNCHER_NOT_BUILT_LINE,
      REFRESH_REFUSED_AGENT_SHELL,
      REFRESH_REFUSED_NO_TERMINAL,
      REFRESH_PROMPT,
      ADOPTION_LINE,
      LAUNCHER_LOAD_FAILED_LINE,
      MANIFEST_BLOCKED_MESSAGE,
      NO_MANIFEST_BLOCKED_MESSAGE,
      launcherOffLine(2),
      lockFolderDenial(".trickortest"),
    ];
    for (const text of texts) {
      expect(text).not.toContain("flag_test_conflict");
      expect(text).not.toMatch(/\bmcp\b/i);
      // "trickortest" may appear only inside the names of the lock's own files and folder.
      const withoutFileNames = text
        .replaceAll(".trickortest/", "")
        .replaceAll(".trickortest", "")
        .replaceAll("trickortest.manifest.json", "");
      expect(withoutFileNames).not.toMatch(/trickortest/i);
    }
  });
});

describe("Known_Tools", () => {
  it("11.6 the Known_Tools list holds the seven Write_Tools, execute_bash and the eleven read-only tools", () => {
    expect([...WRITE_TOOLS]).toEqual([
      "fs_write",
      "str_replace",
      "fs_append",
      "delete_file",
      "edit_code",
      "smart_relocate",
      "semantic_rename",
    ]);
    expect([...READ_ONLY_TOOLS]).toEqual([
      "read_file",
      "web_fetch",
      "invoke_sub_agent",
      "load_resource",
      "tool_call",
      "tool_load",
      "get_diagnostics",
      "get_process_output",
      "list_processes",
      "remote_web_search",
      "update_session_information",
    ]);
    expect([...KNOWN_TOOLS].sort()).toEqual(
      [
        "fs_write",
        "str_replace",
        "fs_append",
        "delete_file",
        "edit_code",
        "smart_relocate",
        "semantic_rename",
        "execute_bash",
        "read_file",
        "web_fetch",
        "invoke_sub_agent",
        "load_resource",
        "tool_call",
        "tool_load",
        "get_diagnostics",
        "get_process_output",
        "list_processes",
        "remote_web_search",
        "update_session_information",
      ].sort(),
    );
  });

  it.each([
    "read_file",
    "web_fetch",
    "invoke_sub_agent",
    "load_resource",
    "tool_call",
    "tool_load",
    "get_diagnostics",
    "get_process_output",
    "list_processes",
    "remote_web_search",
    "update_session_information",
  ])("11.11 %s is a read-only Known_Tool", (name) => {
    expect(isReadOnlyTool(name)).toBe(true);
    expect(isKnownTool(name)).toBe(true);
    expect(isWriteTool(name)).toBe(false);
  });

  it.each(["control_bash_process", "createHook", "create_artifact"])(
    "11.2 %s is not a Known_Tool",
    (name) => {
      expect(isKnownTool(name)).toBe(false);
      expect(isReadOnlyTool(name)).toBe(false);
    },
  );

  it("11.10 tool names are compared by exact equality", () => {
    expect(isWriteTool("fs_write")).toBe(true);
    expect(isWriteTool("fs_write_copy")).toBe(false);
    expect(isShellTool("execute_bash")).toBe(true);
    expect(isShellTool("my_execute_bash")).toBe(false);
    expect(isKnownTool("fs_write_copy")).toBe(false);
    expect(isKnownTool("my_execute_bash")).toBe(false);
    expect(isKnownTool("constructor")).toBe(false);
  });

  it("13.3 writeToolMatcher() is the matcher of the Write_Tool hook", () => {
    expect(writeToolMatcher()).toBe(
      "fs_write|str_replace|fs_append|delete_file|edit_code|smart_relocate|semantic_rename",
    );
  });
});
