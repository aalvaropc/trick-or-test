// Feature: mcp-server, Property 4: No sequence of calls changes the source, the tests or the Spec_Mutants of a Decoy_Project. Validates: Requirements 10.4, 13.8, 14.1, 14.2, 14.3, 14.5
import { join } from "node:path";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import type { TestId, Verdict } from "../../src/core/types.js";
import type { AuditOutcome } from "../../src/mcp/audit-runner.js";
import { createServerContext } from "../../src/mcp/context.js";
import { flagTestConflict } from "../../src/mcp/tools/flag-test-conflict.js";
import { listSurvivors } from "../../src/mcp/tools/list-survivors.js";
import { runMutants } from "../../src/mcp/tools/run-mutants.js";
import { showMutant } from "../../src/mcp/tools/show-mutant.js";
import { auditDouble } from "../helpers/mcp-audit-double.js";
import { createMcpDecoy } from "../helpers/mcp-decoy.js";
import { treeFiles, treeHash } from "../helpers/mcp-tree-hash.js";
import { ID_7_4, ID_MECH, report74, verdict74 } from "../helpers/run-files-7-4.js";

const verdict: Verdict = {
  ...verdict74,
  metadata: { ...verdict74.metadata, specName: "demo" },
  baselineTests: [
    { id: "test/a.test.ts::1.1 nine is below ten" as TestId, kind: "example" },
    ...(verdict74.baselineTests ?? []),
  ],
};

const outcomeArb: fc.Arbitrary<AuditOutcome> = fc.constantFrom<AuditOutcome>(
  { kind: "ok" },
  {
    kind: "baseline-failed",
    failures: [{ file: "test/a.test.ts", name: "1.1 nine is below ten", message: "x" }],
  },
  { kind: "engine-failed", errors: [{ message: "m", file: "mutants/demo/x.json", field: "id" }] },
  { kind: "timed-out" },
);

// Valid and invalid arguments, with values that name the source, the tests and the lock's folder.
const callArb = fc.oneof(
  fc.record({
    tool: fc.constant("run_mutants" as const),
    args: fc.oneof(
      fc.record({ scope: fc.constantFrom("promises", "all") }),
      fc.record({ scope: fc.constant("all"), since: fc.constantFrom("main", "-o", "HEAD~1") }),
      fc.record({ spec: fc.constantFrom("demo", "nope", "../src") }),
      fc.anything(),
    ),
    outcome: outcomeArb,
  }),
  fc.record({
    tool: fc.constant("list_survivors" as const),
    args: fc.oneof(
      fc.record({
        kind: fc.constantFrom("promise", "mechanical"),
        limit: fc.integer({ min: 0, max: 30 }),
      }),
      fc.anything(),
    ),
  }),
  fc.record({
    tool: fc.constant("show_mutant" as const),
    args: fc.oneof(
      fc.record({ id: fc.constantFrom(ID_7_4, ID_MECH, "oath-9.9-x", "../test/a.test.ts") }),
      fc.anything(),
    ),
  }),
  fc.record({
    tool: fc.constant("flag_test_conflict" as const),
    args: fc.oneof(
      fc.record({
        test: fc.constantFrom("test/a.test.ts", "1.1 nine is below ten", "src/f.ts", "x"),
        criterion: fc.constantFrom("1.1", "1.2", "7.9"),
        explanation: fc.constantFrom("It says ten.", "write test/a.test.ts"),
      }),
      fc.anything(),
    ),
  }),
);

describe("Property 4: no call writes the source, the tests or the spec mutants", () => {
  it("14.3 after any sequence of calls, src/, test/ and mutants/ hash the same and .trickortest/lock is untouched", async () => {
    await fc.assert(
      fc.asyncProperty(fc.array(callArb, { minLength: 1, maxLength: 8 }), async (calls) => {
        const decoy = createMcpDecoy({ lock: true });
        try {
          let next: AuditOutcome = { kind: "ok" };
          const double = auditDouble(decoy, () => next, { verdict, report: report74 });
          const ctx = createServerContext({
            serverRoot: decoy.root,
            project: "app",
            spec: "demo",
            runAudit: double.runner,
            log: () => {},
          });
          const before = ["src", "test", "mutants"].map((folder) =>
            treeHash(join(decoy.project, folder)),
          );
          const lockFiles = [
            treeFiles(join(decoy.root, ".trickortest/lock")),
            treeFiles(join(decoy.project, ".trickortest/lock")),
          ];
          for (const call of calls) {
            if (call.tool === "run_mutants") {
              next = call.outcome;
              await runMutants(call.args, ctx);
            } else if (call.tool === "list_survivors") await listSurvivors(call.args, ctx);
            else if (call.tool === "show_mutant") await showMutant(call.args, ctx);
            else await flagTestConflict(call.args, ctx);
          }
          const after = ["src", "test", "mutants"].map((folder) =>
            treeHash(join(decoy.project, folder)),
          );
          expect(after).toEqual(before);
          expect([
            treeFiles(join(decoy.root, ".trickortest/lock")),
            treeFiles(join(decoy.project, ".trickortest/lock")),
          ]).toEqual(lockFiles);
        } finally {
          decoy.remove();
        }
      }),
    );
  });
});
