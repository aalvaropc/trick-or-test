import { describe, expect, it } from "vitest";
import type { CommandView } from "../../../src/lock/core/command-classifier.js";
import {
  commandBase,
  decideShell,
  type ShellContext,
} from "../../../src/lock/core/decide-shell.js";

// A Decoy-shaped view that locks test/a.test.ts.
const view: CommandView = {
  lockRoot: "/proj",
  locked: new Set(["/proj/test/a.test.ts"]),
  ownFiles: new Set<string>(),
  dirs: new Set([
    "/proj/test",
    "/proj/.trickortest",
    "/proj/.trickortest/lock",
    "/proj/.kiro/hooks",
  ]),
  resolved: new Map(),
};

const ctx = (command: unknown, over: Partial<ShellContext> = {}): ShellContext => ({
  command,
  eventCwd: "/proj",
  toolInputCwd: null,
  view,
  blocked: undefined,
  ...over,
});

const lockedText = (path: string): string =>
  `BLOCKED by Trick or Test: ${path} is a locked file, so this tool call was not run. Do not try another way to change it. A new test file is allowed: create one next to it. If you believe a locked test contradicts the spec, stop and tell the person which test and which criterion contradict.`;
const ownText = (path: string): string =>
  `BLOCKED by Trick or Test: ${path} belongs to the lock, so this tool call was not run. Only a person changes the files of the lock. Do not try another way to change it. Stop and tell the person what you needed to change and why.`;
const folderText = (target: string): string =>
  `BLOCKED by Trick or Test: ${target} would delete the folder .trickortest/lock/, so this tool call was not run. The lock keeps its files in .trickortest/lock/. Delete the other folders of .trickortest/ by name.`;
const askJson = (target: string): string =>
  `{"hookSpecificOutput":{"permissionDecision":"ask","permissionDecisionReason":"Trick or Test: this command can write into locked files (${target}). Allow it only if it changes no locked test."}}`;

describe("commandBase", () => {
  it("4.5 a null or empty tool_input.cwd gives the cwd of the event", () => {
    expect(commandBase("/proj", null)).toBe("/proj");
    expect(commandBase("/proj", "")).toBe("/proj");
    expect(commandBase("/proj", undefined)).toBe("/proj");
  });

  it("4.5 a relative tool_input.cwd resolves against the cwd of the event", () => {
    expect(commandBase("/proj", "packages/engine")).toBe("/proj/packages/engine");
  });

  it("4.5 an absolute tool_input.cwd is used as it is", () => {
    expect(commandBase("/proj", "/srv/other")).toBe("/srv/other");
  });
});

describe("decideShell", () => {
  it("4.1 a Write_Capable_Command that names a Locked_File is denied with the criterion 1 text", () => {
    expect(decideShell(ctx("sed -i s/a/b/ test/a.test.ts"))).toEqual({
      kind: "deny",
      message: lockedText("test/a.test.ts"),
      path: "test/a.test.ts",
      reason: "command writes a locked file",
    });
  });

  it("4.4 a command that names an Own_File is denied with the criterion 5 text", () => {
    expect(decideShell(ctx("rm trickortest.manifest.json"))).toEqual({
      kind: "deny",
      message: ownText("trickortest.manifest.json"),
      path: "trickortest.manifest.json",
      reason: "command writes a file of the lock",
    });
  });

  it("4.4 a command that runs the Refresh_Command is denied with lock:refresh as the path", () => {
    expect(decideShell(ctx("npm run lock:refresh"))).toEqual({
      kind: "deny",
      message: ownText("lock:refresh"),
      path: null,
      reason: "command runs the refresh command",
    });
  });

  it("4.2 a command that covers a Locked_File by a folder gets the ask decision", () => {
    expect(decideShell(ctx("rm -rf test"))).toEqual({
      kind: "ask",
      output: askJson("test"),
      target: "test",
      reason: "command can write into a folder or a pattern that holds locked files",
    });
  });

  it("4.19 a command that deletes the lock folder is denied with the criterion 15 text", () => {
    expect(decideShell(ctx("rm -rf .trickortest/lock"))).toEqual({
      kind: "deny",
      message: folderText(".trickortest/lock"),
      path: ".trickortest/lock",
      reason: "command deletes the lock folder",
    });
  });

  it("4.19 git clean -x is denied with git clean -x as the target and no path", () => {
    expect(decideShell(ctx("git clean -fdx"))).toEqual({
      kind: "deny",
      message: folderText("git clean -x"),
      path: null,
      reason: "command deletes the lock folder",
    });
  });

  it("4.5 a relative path resolves against a relative tool_input.cwd", () => {
    const decision = decideShell(ctx("rm a.test.ts", { toolInputCwd: "test" }));
    expect(decision.kind === "deny" ? decision.message : undefined).toBe(
      lockedText("test/a.test.ts"),
    );
  });

  it.each([[undefined], [null], [42]])(
    "4.12 a command that is missing or not a string (%j) is not understood",
    (command) => {
      expect(decideShell(ctx(command))).toEqual({ kind: "not-understood" });
    },
  );
});

describe("the Blocked_State", () => {
  it("4.14 the file cause denies every command with the text of 9.4", () => {
    expect(
      decideShell(ctx("ls", { blocked: { cause: "file", paths: ["test/a.test.ts"] } })),
    ).toEqual({
      kind: "deny",
      message:
        'BLOCKED by Trick or Test: the locked file(s) test/a.test.ts differ from the manifest or cannot be used, and the lock could not restore them. Every write tool call and every shell command is denied until a person acts. Stop and tell the person: restore the file(s) from git or from the lock store, then run "npm run lock:refresh" in a terminal outside Kiro.',
      path: null,
      reason: "blocked: file",
    });
  });

  it("4.14 the manifest cause denies a command that is not understood, with the text of 9.12", () => {
    const decision = decideShell(
      ctx(undefined, { blocked: { cause: "manifest", paths: ["trickortest.manifest.json"] } }),
    );
    expect(decision.kind === "deny" ? decision.message : undefined).toBe(
      'BLOCKED by Trick or Test: the manifest of this checkout changed since the last refresh (for example after "git pull" or a branch switch, or because something rewrote it), or the manifest or its copy cannot be read. The lock changed no file. Every write tool call and every shell command is denied until a person acts. Stop and tell the person: review the change to trickortest.manifest.json, then run "npm run lock:refresh" in a terminal outside Kiro to accept it, or put the manifest back with git.',
    );
  });

  it("4.14 the no-manifest cause denies an ordinary command with the text of 9.13", () => {
    const decision = decideShell(
      ctx("npm test", { blocked: { cause: "no-manifest", paths: ["trickortest.manifest.json"] } }),
    );
    expect(decision.kind === "deny" ? decision.message : undefined).toBe(
      'BLOCKED by Trick or Test: the lock has no usable manifest, because trickortest.manifest.json and its copy are both missing or cannot be read. The lock changed no file. Every write tool call and every shell command is denied until a person acts. Stop and tell the person: run "npm run lock:refresh" in a terminal outside Kiro to write the manifest, or restore trickortest.manifest.json with git.',
    );
  });
});

describe("the commands of Requirement 4.11 and 4.20 (the pure half)", () => {
  it.each([
    ["npm test 2>&1 | tail -20"],
    ["npm run check"],
    ["git add -A && git commit -m x"],
    ["git commit -am x"],
    ["echo x > /dev/null"],
    ["mkdir -p .trickortest/x"],
    ["cp test/a.test.ts test/new.test.ts"],
    ["rm -rf .trickortest/x"],
  ])("4.11 the ordinary command %s is allowed", (command) => {
    expect(decideShell(ctx(command))).toEqual({ kind: "allow" });
  });

  it.each([
    ["npm test 2>&1 | tail -20"],
    ["npm run check"],
    ["git add -A && git commit -m x"],
    ["git commit -am x"],
    ["echo x > /dev/null"],
    ["mkdir -p ../.trickortest/x"],
    ["cp a.test.ts new.test.ts"],
    ["rm -rf ../.trickortest/x"],
  ])("4.11 the ordinary command %s is allowed with tool_input.cwd test", (command) => {
    expect(decideShell(ctx(command, { toolInputCwd: "test" }))).toEqual({ kind: "allow" });
  });

  it.each([
    ['rm -rf "$TMP/x"'],
    ['npm test > "$out"'],
    ["find . -name '*.ts' -exec grep -l x {} +"],
    ["cp new.test.ts test/"],
  ])("4.20 %s is allowed", (command) => {
    expect(decideShell(ctx(command))).toEqual({ kind: "allow" });
  });

  it("4.20 git rm trickortest.lock.json is denied with the criterion 5 text", () => {
    const decision = decideShell(ctx("git rm trickortest.lock.json"));
    expect(decision.kind === "deny" ? decision.message : undefined).toBe(
      ownText("trickortest.lock.json"),
    );
  });

  it("4.20 git mv test/a.test.ts test/b.test.ts is denied with the criterion 1 text", () => {
    const decision = decideShell(ctx("git mv test/a.test.ts test/b.test.ts"));
    expect(decision.kind === "deny" ? decision.message : undefined).toBe(
      lockedText("test/a.test.ts"),
    );
  });

  it.each([
    ["rm -rf .trickortest", ".trickortest"],
    ["rm -rf .trickortest/*", ".trickortest"],
    ["rm -rf .trickortest/lock", ".trickortest/lock"],
    ["git clean -fdx", "git clean -x"],
  ])("4.20 %s is denied with the criterion 15 text", (command, target) => {
    const decision = decideShell(ctx(command));
    expect(decision.kind === "deny" ? decision.message : undefined).toBe(folderText(target));
  });

  it("4.20 find test -delete gets the ask decision", () => {
    const decision = decideShell(ctx("find test -delete"));
    expect(decision.kind === "ask" ? decision.output : undefined).toBe(askJson("test"));
  });
});
