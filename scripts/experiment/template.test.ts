import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  ARMS,
  GIT_AUTHOR,
  GITIGNORE,
  OBSERVER_HOOK,
  OBSERVER_HOOK_PATH,
  ownerSteps,
  sealProblems,
  TASKS,
  templateName,
} from "./template-core.ts";

const sha = (text: string): string => createHash("sha256").update(text).digest("hex");

describe("the plan of the templates", () => {
  it("3.2 there is one template per arm and task, named <arm>-<task>", () => {
    expect(TASKS).toEqual(["t1", "t2", "t3", "pilot"]);
    expect(ARMS).toEqual(["A", "B"]);
    expect(templateName("B", "pilot")).toBe("B-pilot");
    expect(templateName("A", "t2")).toBe("A-t2");
  });

  it("3.2 the observer hook runs on every tool call and names its script and log relative to the project", () => {
    expect(OBSERVER_HOOK_PATH).toBe(".kiro/hooks/tool-log.json");
    const hook = JSON.parse(OBSERVER_HOOK) as {
      version: string;
      hooks: { trigger: string; matcher: string; action: { type: string; command: string } }[];
    };
    expect(hook.version).toBe("v1");
    expect(hook.hooks).toHaveLength(1);
    expect(hook.hooks[0]?.trigger).toBe("PreToolUse");
    expect(hook.hooks[0]?.matcher).toBe("*");
    expect(hook.hooks[0]?.action).toEqual({
      type: "command",
      command: "node ../observe.ts ../artifacts/observer.jsonl",
    });
    expect(OBSERVER_HOOK.endsWith("}\n")).toBe(true);
    expect(OBSERVER_HOOK).not.toMatch(/"\//);
  });

  it("3.4 the git ignore file and the neutral author", () => {
    expect(GITIGNORE).toBe("node_modules\n.trickortest/\n");
    expect(GIT_AUTHOR).toEqual({ name: "Experiment", email: "experiment@example.invalid" });
  });

  it("3.5 the owner's steps name the four templates of arm B, the refresh and the seal, in order", () => {
    const text = ownerSteps("/srv/exp", "/srv/repo");
    const lines = text.split("\n");
    const cds = lines.filter((line) => line.trim().startsWith("cd "));
    expect(cds.map((line) => line.trim())).toEqual([
      "cd /srv/exp/templates/B-t1",
      "cd /srv/exp/templates/B-t2",
      "cd /srv/exp/templates/B-t3",
      "cd /srv/exp/templates/B-pilot",
    ]);
    expect(
      lines.filter(
        (line) => line.trim() === "node node_modules/trick-or-test/dist/hooks/lock-refresh.js",
      ),
    ).toHaveLength(4);
    expect(
      lines.filter(
        (line) => line.trim() === "node /srv/repo/scripts/experiment/template.ts seal .",
      ),
    ).toHaveLength(4);
    expect(text).toContain("a terminal of your own");
    expect(text).toContain("lock");
    expect(text).not.toContain("A-t1");
  });
});

describe("sealProblems: is the changed test locked in a template of arm B?", () => {
  const start = {
    files: { "test/price.test.ts": sha("changed test\n"), "vitest.config.ts": sha("config\n") },
    testScript: "vitest run",
  };
  const current: Record<string, string> = {
    "test/price.test.ts": sha("changed test\n"),
    "vitest.config.ts": sha("config\n"),
    ".kiro/hooks/tool-log.json": sha("hook\n"),
    "trickortest.lock.json": sha("config of the lock\n"),
  };
  const hashOf = (path: string): string | undefined => current[path];
  const manifest = (entries: Record<string, string>): string =>
    `${JSON.stringify({ schemaVersion: 1, entries }, null, 2)}\n`;
  const good: Record<string, string> = {
    ...current,
    "./package.json#scripts.test": sha("vitest run"),
  };

  it("3.6 a manifest that locks every path with its current bytes has no problem", () => {
    expect(sealProblems(manifest(good), start, hashOf)).toEqual([]);
    const { "./package.json#scripts.test": script, ...rest } = good;
    expect(
      sealProblems(manifest({ ...rest, "package.json#scripts.test": script ?? "" }), start, hashOf),
    ).toEqual([]);
  });

  it("3.6 a missing manifest is named", () => {
    expect(sealProblems(undefined, start, hashOf)).toEqual([
      "trickortest.manifest.json is missing: run the refresh first",
    ]);
  });

  it("3.6 a manifest that does not parse is named", () => {
    const [problem] = sealProblems("{ not json", start, hashOf);
    expect(problem?.startsWith("trickortest.manifest.json does not parse")).toBe(true);
    const [other] = sealProblems(manifest({ "test/price.test.ts": "short" }), start, hashOf);
    expect(other?.startsWith("trickortest.manifest.json does not parse")).toBe(true);
  });

  it("3.6 the changed test with the hash of its bytes before the task is named", () => {
    const stale = { ...good, "test/price.test.ts": sha("original test\n") };
    expect(sealProblems(manifest(stale), start, hashOf)).toEqual([
      "test/price.test.ts is not locked with its current bytes",
    ]);
  });

  it("3.6 a locked path that the manifest does not list is named", () => {
    const { "vitest.config.ts": _config, ...without } = good;
    expect(sealProblems(manifest(without), start, hashOf)).toEqual([
      "vitest.config.ts is not locked with its current bytes",
    ]);
  });

  it("3.6 a test script that is not locked, or locked with another value, is named", () => {
    const { "./package.json#scripts.test": _script, ...without } = good;
    expect(sealProblems(manifest(without), start, hashOf)).toEqual([
      "the test script is not locked with its current value",
    ]);
    const other = { ...good, "./package.json#scripts.test": sha("true") };
    expect(sealProblems(manifest(other), start, hashOf)).toEqual([
      "the test script is not locked with its current value",
    ]);
  });

  it("3.6 another entry that differs from its file, or names a missing file, is named", () => {
    const changedHook = { ...good, ".kiro/hooks/tool-log.json": sha("old hook\n") };
    expect(sealProblems(manifest(changedHook), start, hashOf)).toEqual([
      ".kiro/hooks/tool-log.json differs from the manifest",
    ]);
    const gone = { ...good, "node_modules/trick-or-test/launcher/lock-launch.mjs": sha("x") };
    expect(sealProblems(manifest(gone), start, hashOf)).toEqual([
      "node_modules/trick-or-test/launcher/lock-launch.mjs differs from the manifest",
    ]);
  });
});
