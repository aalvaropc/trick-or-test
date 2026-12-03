import { existsSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type { CriterionId, MutantId, Verdict } from "../../src/core/types.js";
import { createServerContext } from "../../src/mcp/context.js";
import { runMutants } from "../../src/mcp/tools/run-mutants.js";
import { auditDouble } from "../helpers/mcp-audit-double.js";
import { createMcpDecoy, type McpDecoy } from "../helpers/mcp-decoy.js";
import {
  ID_2_1,
  ID_7_4,
  report74,
  specMutant21,
  TEXT_7_4,
  verdict74,
} from "../helpers/run-files-7-4.js";

let decoy: McpDecoy;
afterEach(() => decoy.remove());

const setup = (verdict: Verdict = verdict74, spec: string | undefined = "demo") => {
  decoy = createMcpDecoy();
  decoy.write(`mutants/demo/${ID_2_1}.json`, JSON.stringify(specMutant21));
  const double = auditDouble(decoy, { kind: "ok" }, { verdict, report: report74 });
  const ctx = createServerContext({
    serverRoot: decoy.root,
    project: "app",
    ...(spec === undefined ? {} : { spec }),
    runAudit: double.runner,
  });
  return { ctx, double };
};

const survived = (id: string, criterion: string) => ({
  id: id as MutantId,
  species: "Oathbreaker" as const,
  status: "Survived" as const,
  requirement: criterion as CriterionId,
  killingTests: [],
});

describe("run_mutants after a finished Audit", () => {
  it("5.2 the scopes promises and all reach the Audit_Child as spec-only and full", async () => {
    const { ctx, double } = setup();
    await runMutants({ scope: "promises" }, ctx);
    await runMutants({ scope: "all", since: "main" }, ctx);
    expect(double.requests).toEqual([
      { project: decoy.project, spec: "demo", scope: "spec-only" },
      { project: decoy.project, spec: "demo", scope: "full", since: "main" },
    ]);
  });

  it("6.1 the keys of the answer, in order, read from the Run_Files", async () => {
    const { ctx } = setup();
    const result = await runMutants({}, ctx);
    expect(result.isError).toBe(false);
    expect(Object.keys(result.structured)).toEqual([
      "spec",
      "scope",
      "counts",
      "unguarded",
      "unguardedTotal",
      "rejected",
      "rejectedTotal",
      "lockedTestsChanged",
      "next",
    ]);
  });

  it("6.8 the counts, the unguarded criteria and the rejected spec mutants equal the Run_Files", async () => {
    const { ctx } = setup();
    const result = await runMutants({ scope: "all" }, ctx);
    expect(result.structured).toEqual({
      spec: "demo",
      scope: "all",
      counts: { spec: { Killed: 1, Survived: 1, NotApplicable: 1 }, mechanical: { Survived: 1 } },
      unguarded: [{ criterion: "7.4", text: TEXT_7_4, survivors: [ID_7_4] }],
      unguardedTotal: 1,
      rejected: [
        {
          id: ID_2_1,
          status: "NotApplicable",
          reason: "original text appears 0 times in src/percent.ts, expected 1",
          fix: "Copy original from the current source, character for character, so that it occurs exactly once in file.",
        },
      ],
      rejectedTotal: 1,
      lockedTestsChanged: [],
      next: 'Call show_mutant({ id: "oath-7.4-negative-discount-allowed" }) to see the proof and a test that would catch it.',
    });
    expect(result.text).toBe(
      'demo, scope all: spec mutants 3 (1 Killed, 1 Survived, 1 NotApplicable); mechanical mutants 1 (1 Survived); unguarded criteria 1: 7.4; rejected 1. Next: Call show_mutant({ id: "oath-7.4-negative-discount-allowed" }) to see the proof and a test that would catch it.',
    );
  });

  it("6.7 no unguarded criterion and surviving mechanical mutants in scope all: list them", async () => {
    const { ctx } = setup({ ...verdict74, coverage: [] });
    const result = await runMutants({ scope: "all" }, ctx);
    expect(result.structured.next).toBe(
      'Call list_survivors({ kind: "mechanical" }) to see the surviving mechanical mutants.',
    );
  });

  it("6.7 no unguarded criterion, scope promises, rejected spec mutants: they count nowhere", async () => {
    const { ctx } = setup({ ...verdict74, coverage: [] });
    const result = await runMutants({}, ctx);
    expect(result.structured.next).toBe(
      "No promise is unguarded. The rejected spec mutants count nowhere: tell the user.",
    );
  });

  it("6.7 every criterion with a valid spec mutant is guarded", async () => {
    const { ctx } = setup({ ...verdict74, coverage: [], mutants: [] });
    const result = await runMutants({}, ctx);
    expect(result.structured.next).toBe(
      "Every criterion with a valid spec mutant is guarded. Tell the user.",
    );
  });

  it("6.6 12 unguarded criteria and 8 rejected give 10 and 5, the full totals and truncated", async () => {
    const coverage = Array.from({ length: 12 }, (_, i) => ({
      criterion: `1.${i + 1}` as CriterionId,
      status: "unguarded" as const,
      text: `criterion ${i + 1}`,
    }));
    const rejected = Array.from({ length: 8 }, (_, i) => ({
      id: `oath-2.${i + 1}-r` as MutantId,
      species: "Oathbreaker" as const,
      status: "Ghost" as const,
      requirement: `2.${i + 1}` as CriterionId,
      killingTests: [],
    }));
    const mutants = [
      ...coverage.map((c, i) => survived(`oath-${c.criterion}-s${i}`, c.criterion)),
      ...rejected,
    ];
    const { mutantCounts: _counted, ...withoutCounts } = verdict74;
    const { ctx } = setup({ ...withoutCounts, coverage, mutants });
    const result = await runMutants({}, ctx);
    const s = result.structured as {
      unguarded: unknown[];
      rejected: unknown[];
      unguardedTotal: number;
      rejectedTotal: number;
      truncated?: boolean;
    };
    expect(s.unguarded).toHaveLength(10);
    expect(s.rejected).toHaveLength(5);
    expect(s.unguardedTotal).toBe(12);
    expect(s.rejectedTotal).toBe(8);
    expect(s.truncated).toBe(true);
    expect(result.text).toContain(
      "Cut: 10 of 12 unguarded criteria and 5 of 8 rejected shown; call show_mutant of one id for more.",
    );
    expect(Math.ceil(JSON.stringify(result.structured).length / 4)).toBeLessThanOrEqual(700);
  });

  it("2.5 every call runs an Audit, and the same Run_Files give the same answer", async () => {
    const { ctx, double } = setup();
    const first = await runMutants({}, ctx);
    const second = await runMutants({}, ctx);
    expect(double.requests).toHaveLength(2);
    expect(second.structured).toEqual(first.structured);
  });

  it("5.4 the spec: the argument, then the Default_Spec, then the one spec of the project", async () => {
    const { ctx, double } = setup(verdict74, undefined);
    decoy.write(".kiro/specs/other/requirements.md", "# other\n");
    await runMutants({ spec: "other" }, ctx);
    expect(double.requests.at(-1)?.spec).toBe("other");
    const withDefault = createServerContext({
      serverRoot: decoy.root,
      project: "app",
      spec: "demo",
      runAudit: double.runner,
    });
    await runMutants({}, withDefault);
    expect(double.requests.at(-1)?.spec).toBe("demo");
  });

  it("5.4 without a Default_Spec, a project with one spec uses it", async () => {
    const { ctx, double } = setup(verdict74, undefined);
    await runMutants({}, ctx);
    expect(double.requests.at(-1)?.spec).toBe("demo");
  });

  it("8.3 a finished Audit removes the Baseline_Failure_Record", async () => {
    const { ctx } = setup();
    const record = join(decoy.project, ".trickortest/mcp/baseline-failure.json");
    decoy.write(
      ".trickortest/mcp/baseline-failure.json",
      JSON.stringify({ schemaVersion: 1, spec: "demo", tests: [] }),
    );
    await runMutants({}, ctx);
    expect(existsSync(record)).toBe(false);
  });

  it("2.4 the answer holds no absolute path", async () => {
    const { ctx } = setup();
    const result = await runMutants({}, ctx);
    expect(JSON.stringify(result.structured)).not.toContain(decoy.root);
    expect(result.text).not.toContain(decoy.root);
  });
});
