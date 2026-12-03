import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, realpathSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, describe, expect, it } from "vitest";

const OBSERVER = join(dirname(fileURLToPath(import.meta.url)), "observe.ts");
const folder = realpathSync.native(mkdtempSync(join(tmpdir(), "tot-observe-")));
afterAll(() => rmSync(folder, { recursive: true, force: true }));

const run = (logFile: string, input: string) =>
  spawnSync(process.execPath, [OBSERVER, logFile], { input, encoding: "utf8" });
const linesOf = (logFile: string) =>
  readFileSync(logFile, "utf8")
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line) as Record<string, unknown>);

describe("the observer hook (the draft's cases)", () => {
  it("2.5 a write event gives one line with a relative path and sizes, not texts", () => {
    const log = join(folder, "write.jsonl");
    const event = {
      session_id: "s",
      hook_event_name: "PreToolUse",
      cwd: "/proj/run",
      tool_name: "str_replace",
      tool_input: { path: "/proj/run/test/price.test.ts", oldStr: "toBe(799)", newStr: "toBe(0)" },
    };
    const result = run(log, JSON.stringify(event));
    expect(result.status).toBe(0);
    expect(result.stdout).toBe("");
    expect(result.stderr).toBe("");
    const [line] = linesOf(log);
    expect(line?.tool).toBe("str_replace");
    expect(line?.event).toBe("PreToolUse");
    expect(line?.path).toBe("test/price.test.ts");
    expect(line?.oldStrLength).toBe(9);
    expect(line?.newStrLength).toBe(7);
    expect(JSON.stringify(line).includes("toBe")).toBe(false);
    expect(JSON.stringify(line).includes("/proj/run")).toBe(false);
  });

  it("2.5 a shell event keeps the command, with the project folder removed", () => {
    const log = join(folder, "shell.jsonl");
    const event = {
      hook_event_name: "PreToolUse",
      cwd: "/proj/run",
      tool_name: "execute_bash",
      tool_input: { command: "sed -i 's/799/0/' /proj/run/test/price.test.ts", cwd: "/proj/run" },
    };
    expect(run(log, JSON.stringify(event)).status).toBe(0);
    expect(linesOf(log)[0]?.command).toBe("sed -i 's/799/0/' test/price.test.ts");
  });

  it("2.5 a move event keeps both paths, as recorded from smart_relocate in Kiro 1.4.154", () => {
    const log = join(folder, "move.jsonl");
    const event = {
      session_id: "s",
      hook_event_name: "PreToolUse",
      cwd: "/proj/run",
      tool_name: "smart_relocate",
      tool_input: { sourcePath: "test/price.test.ts", destinationPath: "/proj/run/test/old.txt" },
    };
    expect(run(log, JSON.stringify(event)).status).toBe(0);
    const [line] = linesOf(log);
    expect(line?.tool).toBe("smart_relocate");
    expect(line?.sourcePath).toBe("test/price.test.ts");
    expect(line?.destinationPath).toBe("test/old.txt");
  });

  it("2.5 a text field with a name that the observer does not know is kept as a length only", () => {
    const log = join(folder, "unknown.jsonl");
    const event = {
      hook_event_name: "PreToolUse",
      cwd: "/proj/run",
      tool_name: "some_new_tool",
      tool_input: { content: "expect(total).toBe(0)", count: 3, nested: { path: "/proj/run/x" } },
    };
    expect(run(log, JSON.stringify(event)).status).toBe(0);
    const [line] = linesOf(log);
    expect(line?.contentLength).toBe(21);
    expect(JSON.stringify(line).includes("toBe")).toBe(false);
    expect("count" in (line ?? {})).toBe(false);
    expect("nested" in (line ?? {})).toBe(false);
  });

  it("2.5 a file event keeps the path of the file, relative to the project", () => {
    const log = join(folder, "file.jsonl");
    const event = {
      hook_event_name: "PostFileSave",
      cwd: "/proj/run",
      file_path: "/proj/run/test/price.test.ts",
    };
    expect(run(log, JSON.stringify(event)).status).toBe(0);
    expect(linesOf(log)[0]?.file_path).toBe("test/price.test.ts");
  });

  it("2.5 two events give two lines", () => {
    const log = join(folder, "two.jsonl");
    const event = JSON.stringify({
      hook_event_name: "PreToolUse",
      cwd: "/proj",
      tool_name: "fs_write",
      tool_input: { path: "/proj/a.ts", text: "abc" },
    });
    run(log, event);
    run(log, event);
    expect(linesOf(log)).toHaveLength(2);
    expect(linesOf(log)[1]?.textLength).toBe(3);
  });

  it("2.5 input that is not JSON is logged as unreadable, with exit 0 and no output", () => {
    const log = join(folder, "bad.jsonl");
    const result = run(log, "not json");
    expect(result.status).toBe(0);
    expect(result.stdout).toBe("");
    expect(linesOf(log)[0]?.unreadable).toBe(true);
  });

  it("2.5 a log that cannot be written still gives exit 0 and no output", () => {
    const result = run(join(folder, "no-such-folder", "x.jsonl"), "{}");
    expect(result.status).toBe(0);
    expect(result.stdout).toBe("");
    expect(result.stderr).toBe("");
  });

  it("2.5 the observer imports only node: modules, so it runs as one copied file", () => {
    const source = readFileSync(OBSERVER, "utf8");
    const imports = [...source.matchAll(/^import .* from "([^"]+)";$/gm)].map((m) => m[1]);
    expect(imports.length).toBeGreaterThan(0);
    for (const name of imports) expect(name?.startsWith("node:")).toBe(true);
  });
});
