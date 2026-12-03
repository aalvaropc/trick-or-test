import {
  existsSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { RUN_DEADLINE_MS, runAuditChild } from "../../src/mcp/audit-runner.js";

let dir: string;
beforeEach(() => {
  dir = realpathSync.native(mkdtempSync(join(tmpdir(), "trickortest-runner-")));
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

const child = (name: string, source: string): string => {
  const path = join(dir, `${name}.mjs`);
  writeFileSync(path, source);
  return path;
};

const request = (project: string) => ({ project, spec: "demo", scope: "spec-only" as const });

const alive = (pid: number): boolean => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};

describe("runAuditChild", () => {
  it("9.2 the Run_Deadline is 270 seconds", () => {
    expect(RUN_DEADLINE_MS).toBe(270_000);
  });

  it("5.6 the child gets the request as one JSON argument and answers ok", async () => {
    const path = child(
      "ok",
      `import { writeFileSync } from "node:fs";
writeFileSync(${JSON.stringify(join(dir, "request.json"))}, process.argv[2]);
console.log("noise before the answer");
console.log(JSON.stringify({ schemaVersion: 1, ok: true }));
`,
    );
    const outcome = await runAuditChild(request(dir), { childPath: path, deadlineMs: 20_000 });
    expect(outcome).toEqual({ kind: "ok" });
    expect(JSON.parse(readFileSync(join(dir, "request.json"), "utf8"))).toEqual(request(dir));
  });

  it("8.1 a baseline-failed line is parsed", async () => {
    const failures = [{ file: "test/a.test.ts", name: "a", message: "AssertionError: x" }];
    const path = child(
      "baseline",
      `console.log(JSON.stringify({ schemaVersion: 1, ok: false, kind: "baseline-failed", failures: ${JSON.stringify(failures)} }));\n`,
    );
    expect(await runAuditChild(request(dir), { childPath: path, deadlineMs: 20_000 })).toEqual({
      kind: "baseline-failed",
      failures,
    });
  });

  it("8.5 an engine-failed line is parsed with its file and field", async () => {
    const errors = [
      { message: "x.json (witness): is required", file: "mutants/x.json", field: "witness" },
    ];
    const path = child(
      "engine",
      `console.log(JSON.stringify({ schemaVersion: 1, ok: false, kind: "engine-failed", errors: ${JSON.stringify(errors)} }));\n`,
    );
    expect(await runAuditChild(request(dir), { childPath: path, deadlineMs: 20_000 })).toEqual({
      kind: "engine-failed",
      errors,
    });
  });

  it("8.5 a child that prints no line, or a line that is not JSON, is engine-failed", async () => {
    const silent = child("silent", "");
    expect(await runAuditChild(request(dir), { childPath: silent, deadlineMs: 20_000 })).toEqual({
      kind: "engine-failed",
      errors: [{ message: "The audit child ended without an answer." }],
    });
    const noise = child("noise", `console.log("hello");\n`);
    expect(await runAuditChild(request(dir), { childPath: noise, deadlineMs: 20_000 })).toEqual({
      kind: "engine-failed",
      errors: [{ message: "The audit child ended without an answer." }],
    });
  });

  it("8.5 a child that exits with 1 is engine-failed with the last line of its standard error", async () => {
    const path = child("exit1", `console.error("first\\nlast words\\n"); process.exit(1);\n`);
    expect(await runAuditChild(request(dir), { childPath: path, deadlineMs: 20_000 })).toEqual({
      kind: "engine-failed",
      errors: [{ message: "The audit child failed: last words" }],
    });
  });

  it("9.7 a child past the deadline gets SIGTERM, the answer is timed-out and its group is gone", async () => {
    const pidFile = join(dir, "pid");
    const path = child(
      "sleeper",
      `import { writeFileSync } from "node:fs";
writeFileSync(${JSON.stringify(pidFile)}, String(process.pid));
process.on("SIGTERM", () => { writeFileSync(${JSON.stringify(join(dir, "term"))}, "1"); process.exit(143); });
setInterval(() => {}, 1000);
`,
    );
    const started = performance.now();
    const outcome = await runAuditChild(request(dir), {
      childPath: path,
      deadlineMs: 1000,
      graceMs: 5000,
    });
    expect(outcome).toEqual({ kind: "timed-out" });
    expect(performance.now() - started).toBeLessThan(5000);
    expect(existsSync(join(dir, "term"))).toBe(true);
    expect(alive(Number(readFileSync(pidFile, "utf8")))).toBe(false);
    expect(existsSync(join(dir, "reports"))).toBe(false);
  });

  it("9.2 a child that ignores SIGTERM is killed after the grace time", async () => {
    const pidFile = join(dir, "pid");
    const path = child(
      "stubborn",
      `import { writeFileSync } from "node:fs";
writeFileSync(${JSON.stringify(pidFile)}, String(process.pid));
process.on("SIGTERM", () => {});
setInterval(() => {}, 1000);
`,
    );
    const outcome = await runAuditChild(request(dir), {
      childPath: path,
      deadlineMs: 500,
      graceMs: 300,
    });
    expect(outcome).toEqual({ kind: "timed-out" });
    expect(alive(Number(readFileSync(pidFile, "utf8")))).toBe(false);
  });
});
