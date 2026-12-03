import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type { AuditOutcome } from "../../src/mcp/audit-runner.js";
import { createServerContext } from "../../src/mcp/context.js";
import { runMutants } from "../../src/mcp/tools/run-mutants.js";
import { auditDouble } from "../helpers/mcp-audit-double.js";
import { createMcpDecoy, DECOY_TEST, type McpDecoy } from "../helpers/mcp-decoy.js";
import { report74, verdict74 } from "../helpers/run-files-7-4.js";

let decoy: McpDecoy;
afterEach(() => decoy.remove());

const context = (
  outcome: AuditOutcome | (() => Promise<AuditOutcome>),
  options: { lock?: boolean; spec?: string | null; project?: string } = {},
) => {
  decoy = createMcpDecoy({ lock: options.lock ?? false });
  const double = auditDouble(decoy, outcome, { verdict: verdict74, report: report74 });
  const ctx = createServerContext({
    serverRoot: decoy.root,
    project: options.project ?? "app",
    ...(options.spec === null ? {} : { spec: options.spec ?? "demo" }),
    runAudit: double.runner,
  });
  return { ctx, double };
};

const errorOf = (structured: Record<string, unknown>) =>
  structured.error as { code: string; message: string; field?: string };

describe("run_mutants errors", () => {
  it("5.3 since with the scope promises is refused, with an example of the scope all", async () => {
    const { ctx, double } = context({ kind: "ok" });
    const result = await runMutants({ since: "main" }, ctx);
    expect(result.isError).toBe(true);
    expect(errorOf(result.structured)).toMatchObject({ code: "invalid-arguments", field: "since" });
    expect(result.structured.example).toEqual({
      tool: "run_mutants",
      args: { scope: "all", since: "main" },
    });
    expect(double.requests).toEqual([]);
  });

  it("5.4 an unknown spec lists the specs of the project, those with spec mutants first", async () => {
    const { ctx } = context({ kind: "ok" });
    decoy.write(".kiro/specs/zeta/requirements.md", "# z\n");
    decoy.write(".kiro/specs/alpha/requirements.md", "# a\n");
    const result = await runMutants({ spec: "nope" }, ctx);
    expect(errorOf(result.structured)).toEqual({
      code: "unknown-spec",
      message: "Unknown spec 'nope'. The project has: demo, alpha, zeta.",
      field: "spec",
    });
    expect(result.structured.next).toBe('Call run_mutants({ spec: "demo" }).');
  });

  it("5.4 without a spec, a project with several specs asks for one", async () => {
    const { ctx } = context({ kind: "ok" }, { spec: null });
    decoy.write(".kiro/specs/alpha/requirements.md", "# a\n");
    const result = await runMutants({}, ctx);
    expect(errorOf(result.structured)).toEqual({
      code: "unknown-spec",
      message: "The project has 2 specs and the server has no --spec. Choose one: demo, alpha.",
      field: "spec",
    });
  });

  it("5.6 a second call while an Audit runs answers busy", async () => {
    let release: (outcome: AuditOutcome) => void = () => {};
    const pending = new Promise<AuditOutcome>((resolve) => {
      release = resolve;
    });
    const { ctx } = context(() => pending);
    const first = runMutants({}, ctx);
    const second = await runMutants({}, ctx);
    expect(errorOf(second.structured)).toEqual({
      code: "busy",
      message: "An audit is already running.",
    });
    expect(second.structured.next).toBe(
      "An audit is running. Wait for the answer of that call, then call run_mutants again if you need to.",
    );
    release({ kind: "ok" });
    expect((await first).isError).toBe(false);
    expect((await runMutants({}, ctx)).isError).toBe(false);
  });

  it("10.2 locked files that differ from the Manifest: no Audit, and the list", async () => {
    const { ctx, double } = context({ kind: "ok" }, { lock: true });
    decoy.write("test/a.test.ts", `${DECOY_TEST}// weakened\n`);
    const result = await runMutants({}, ctx);
    expect(double.requests).toEqual([]);
    expect(result.structured).toEqual({
      error: {
        code: "locked-files-changed",
        message: "1 locked file(s) differ from the manifest, so no audit ran.",
      },
      lockedTestsChanged: ["test/a.test.ts"],
      next: "Do not change locked tests. The lock restores these files at its next check; call run_mutants again after that, and if they still differ, stop and tell the user.",
    });
  });

  it("8.1 8.2 a failing baseline: the failing tests, locked or not, and the Next_Step for both", async () => {
    const { ctx } = context(
      {
        kind: "baseline-failed",
        failures: [
          { file: "test/a.test.ts", name: "1.1 nine is below ten", message: "AssertionError: x" },
          { file: "test/guard-1.2.test.ts", name: "1.2 ten", message: "" },
        ],
      },
      { lock: true },
    );
    const result = await runMutants({}, ctx);
    expect(result.structured).toEqual({
      error: {
        code: "baseline-failed",
        message: "2 test(s) fail before any bug is planted, so no audit ran.",
      },
      failingTests: [
        {
          file: "test/a.test.ts",
          name: "1.1 nine is below ten",
          locked: true,
          message: "AssertionError: x",
        },
        { file: "test/guard-1.2.test.ts", name: "1.2 ten", locked: false, message: "" },
      ],
      next: "A failing test is locked: never edit it; if it contradicts the spec, call flag_test_conflict({ test, criterion, explanation }) and stop. Fix the failing test that you wrote (it is not locked), then call run_mutants again.",
    });
  });

  it("8.2 only locked failing tests, and only new failing tests", async () => {
    const locked = await runMutants(
      {},
      context(
        { kind: "baseline-failed", failures: [{ file: "test/a.test.ts", name: "a", message: "" }] },
        { lock: true },
      ).ctx,
    );
    expect(locked.structured.next).toBe(
      "A failing test is locked: never edit it; if it contradicts the spec, call flag_test_conflict({ test, criterion, explanation }) and stop.",
    );
    decoy.remove();
    const fresh = await runMutants(
      {},
      context(
        { kind: "baseline-failed", failures: [{ file: "test/n.test.ts", name: "n", message: "" }] },
        { lock: true },
      ).ctx,
    );
    expect(fresh.structured.next).toBe(
      "Fix the failing test that you wrote (it is not locked), then call run_mutants again.",
    );
  });

  it("8.3 a failing baseline writes the Baseline_Failure_Record and changes no Run_File", async () => {
    const { ctx } = context({
      kind: "baseline-failed",
      failures: [{ file: "test/a.test.ts", name: "a", message: "" }],
    });
    await runMutants({}, ctx);
    const record = JSON.parse(
      readFileSync(join(decoy.project, ".trickortest/mcp/baseline-failure.json"), "utf8"),
    );
    expect(record).toEqual({ schemaVersion: 1, spec: "demo", tests: ["test/a.test.ts::a"] });
    expect(existsSync(join(decoy.outputDir, "verdict.json"))).toBe(false);
  });

  it("8.5 8.6 engine-failed: at most 3 messages of 200 characters, and the file and field in the Next_Step", async () => {
    const { ctx } = context({
      kind: "engine-failed",
      errors: [
        {
          message: "mutants/demo/x.json (witness): is required",
          file: "mutants/demo/x.json",
          field: "witness",
        },
        { message: "m".repeat(300) },
        { message: "third" },
        { message: "fourth" },
      ],
    });
    const result = await runMutants({}, ctx);
    expect(result.structured).toEqual({
      error: { code: "engine-failed", message: "The audit failed." },
      messages: ["mutants/demo/x.json (witness): is required", `${"m".repeat(199)}…`, "third"],
      next: "Fix mutants/demo/x.json (field witness), or tell the user if it is not a file you wrote.",
    });
  });

  it("8.6 engine-failed without a file says to tell the user", async () => {
    const { ctx } = context({ kind: "engine-failed", errors: [{ message: "StrykerJS error: x" }] });
    expect((await runMutants({}, ctx)).structured.next).toBe("Tell the user: the audit failed.");
  });

  it("9.4 9.5 timed-out: no counts, and the command for a terminal with the real project and spec", async () => {
    const { ctx } = context({ kind: "timed-out" });
    const result = await runMutants({ scope: "all" }, ctx);
    expect(result.structured).toEqual({
      error: {
        code: "timed-out",
        message:
          "The audit of scope all took longer than 270 s here and was stopped; it gave no result.",
      },
      next: 'Ask the person to run npx --no-install trick-or-test run --project app --spec demo --scope full in a terminal; then call list_survivors({ kind: "mechanical" }).',
    });
  });

  it("6.1 Run_Files that do not parse after the Audit give run-files-invalid naming the file", async () => {
    decoy = createMcpDecoy();
    const double = auditDouble(decoy, { kind: "ok" }, { verdict: "{ not json", report: report74 });
    const ctx = createServerContext({
      serverRoot: decoy.root,
      project: "app",
      spec: "demo",
      runAudit: double.runner,
    });
    const result = await runMutants({}, ctx);
    expect(errorOf(result.structured)).toMatchObject({ code: "run-files-invalid" });
    expect(errorOf(result.structured).message).toContain("reports/verdict.json");
  });

  it("1.5 a missing Target_Project answers project-not-found and names the path as given", async () => {
    const { ctx, double } = context({ kind: "ok" }, { project: "nowhere" });
    const result = await runMutants({}, ctx);
    expect(result.structured).toEqual({
      error: {
        code: "project-not-found",
        message:
          "No project at nowhere, relative to the working directory of the server, or it has no specs folder.",
      },
      next: "Tell the user to check --project in .kiro/settings/mcp.json.",
    });
    expect(double.requests).toEqual([]);
  });
});
