import { describe, expect, it } from "vitest";
import type { SuiteResult } from "../../src/adapters/vitest-suite-runner.js";
import { formatAuditFailure, runAudit } from "../../src/cli/audit.js";
import { runCli } from "../../src/cli/main.js";
import { err, ok } from "../../src/core/result.js";
import { AUDIT_ROOT, auditHarness } from "../helpers/audit-deps.js";

const failingBaseline: SuiteResult = {
  durationMs: 10,
  files: [
    {
      path: "test/a.test.ts",
      tests: [
        { name: "a", status: "passed", startLine: 1 },
        { name: "a breaks", status: "failed", startLine: 5 },
      ],
    },
  ],
  failureMessages: [[null, "AssertionError: expected 1 to be 2\n    at test/a.test.ts:6:5"]],
};

describe("runAudit", () => {
  it("5.5 a finished audit returns the three written paths, the coverage summary and the Run_Scope", async () => {
    const h = auditHarness();
    const result = await runAudit({ project: AUDIT_ROOT, scope: "spec-only" }, h.deps);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.reportPath).toBe(`${AUDIT_ROOT}/reports/mutation-report.json`);
    expect(result.value.verdictPath).toBe(`${AUDIT_ROOT}/reports/verdict.json`);
    expect(result.value.historyPath).toBe(`${AUDIT_ROOT}/reports/history.jsonl`);
    expect(result.value.scope).toBe("spec-only");
    expect(result.value.coverage.survivingSpecMutants).toBe(1);
    expect(h.files.has(`${AUDIT_ROOT}/reports/verdict.json`)).toBe(true);
  });

  it("5.5 an audit prints nothing on its own", async () => {
    const h = auditHarness();
    await runAudit({ project: AUDIT_ROOT }, h.deps);
    expect(h.out()).toBe("");
    expect(h.errOut()).toBe("");
  });

  it("8.1 a failing baseline keeps the stage error unchanged and adds the failures with their messages", async () => {
    const h = auditHarness({ baseline: ok(failingBaseline) });
    const result = await runAudit({ project: AUDIT_ROOT }, h.deps);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toEqual({
      kind: "mechanical",
      error: { kind: "baseline-failed", failingTests: ["test/a.test.ts::a breaks"] },
      failures: [
        { file: "test/a.test.ts", name: "a breaks", message: "AssertionError: expected 1 to be 2" },
      ],
    });
    expect(h.files.has(`${AUDIT_ROOT}/reports/verdict.json`)).toBe(false);
  });

  it("8.5 a load error returns the load stage errors", async () => {
    const h = auditHarness({
      files: {
        [`${AUDIT_ROOT}/.kiro/specs/demo/requirements.md`]: "# nothing here\n",
      },
    });
    const result = await runAudit({ project: AUDIT_ROOT }, h.deps);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error.kind).toBe("load");
  });

  it("8.5 a StrykerJS error, a spec stage error and a write error each return their stage", async () => {
    const stryker = await runAudit(
      { project: AUDIT_ROOT },
      auditHarness({ strykerError: "no runner" }).deps,
    );
    expect(!stryker.ok && stryker.error).toEqual({
      kind: "mechanical",
      error: { kind: "stryker-error", message: "no runner" },
    });
    const spec = await runAudit(
      { project: AUDIT_ROOT, scope: "spec-only" },
      auditHarness({ sandboxError: "disk full" }).deps,
    );
    expect(!spec.ok && spec.error).toEqual({
      kind: "spec",
      error: { kind: "sandbox-error", message: "disk full" },
    });
    const write = await runAudit(
      { project: AUDIT_ROOT, scope: "spec-only" },
      auditHarness({ writeError: "read-only" }).deps,
    );
    expect(!write.ok && write.error.kind).toBe("report");
  });
});

describe("formatAuditFailure", () => {
  it("8.5 a load error names the file, the line and the field, one error per line", () => {
    expect(
      formatAuditFailure({
        kind: "load",
        errors: [
          { filePath: "mutants/demo/x.json", field: "witness", message: "is required" },
          { filePath: "requirements.md", line: 4, message: "duplicate criterion" },
        ],
      }),
    ).toBe("mutants/demo/x.json (witness): is required\nrequirements.md:4: duplicate criterion");
  });

  it("8.5 the texts of the mechanical stage", () => {
    expect(
      formatAuditFailure({
        kind: "mechanical",
        error: { kind: "baseline-failed", failingTests: ["test/a.test.ts::a", "test/b.test.ts"] },
      }),
    ).toBe("The baseline run has failing tests:\n  test/a.test.ts::a\n  test/b.test.ts");
    expect(
      formatAuditFailure({ kind: "mechanical", error: { kind: "baseline-error", message: "x" } }),
    ).toBe("The baseline run failed: x");
    expect(
      formatAuditFailure({ kind: "mechanical", error: { kind: "git-error", message: "y" } }),
    ).toBe("Git error: y");
    expect(
      formatAuditFailure({ kind: "mechanical", error: { kind: "stryker-error", message: "z" } }),
    ).toBe("StrykerJS error: z");
  });

  it("8.5 the texts of the spec stage, the report stage, the root and a crash", () => {
    expect(
      formatAuditFailure({
        kind: "spec",
        error: { kind: "crash", mutant: "oath-1.1-x" as never, message: "boom" },
      }),
    ).toBe("Spec mutant run failed (oath-1.1-x): boom");
    expect(
      formatAuditFailure({ kind: "spec", error: { kind: "witness-error", message: "w" } }),
    ).toBe("Spec mutant run failed: w");
    expect(
      formatAuditFailure({ kind: "report", error: { kind: "write-error", message: "cannot" } }),
    ).toBe("cannot");
    expect(formatAuditFailure({ kind: "root", message: "Cannot resolve the project root x" })).toBe(
      "Cannot resolve the project root x",
    );
    expect(formatAuditFailure({ kind: "crash", message: "kaput" })).toBe("kaput");
  });
});

describe("runCli on top of runAudit", () => {
  it("5.7 a failure prints the text of formatAuditFailure on standard error and exits with 1", async () => {
    const h = auditHarness({ baseline: ok(failingBaseline) });
    expect(await runCli(["run", "--project", AUDIT_ROOT], h.deps)).toBe(1);
    expect(h.errOut()).toBe("The baseline run has failing tests:\n  test/a.test.ts::a breaks\n");
    expect(h.out()).toBe("");
  });

  it("5.7 a baseline error is printed as before", async () => {
    const h = auditHarness({ baseline: err({ kind: "RunError", message: "no vitest" }) });
    expect(await runCli(["run", "--project", AUDIT_ROOT], h.deps)).toBe(1);
    expect(h.errOut()).toBe("The baseline run failed: no vitest\n");
  });
});
