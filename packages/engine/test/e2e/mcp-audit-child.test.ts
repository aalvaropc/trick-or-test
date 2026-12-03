import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, describe, expect, it } from "vitest";
import { runAuditChild } from "../../src/mcp/audit-runner.js";
import { createMcpDecoy, DECOY_MUTANT, DECOY_SPEC } from "../helpers/mcp-decoy.js";

// The built Audit_Child, run once on a small Decoy_Project that links the repository's
// node_modules. Runs only through `npm run test:e2e --workspace trick-or-test`, after the build.
const childPath = fileURLToPath(new URL("../../dist/mcp/audit-child.js", import.meta.url));
const decoy = createMcpDecoy({ nodeModules: true });
afterAll(() => decoy.remove());

describe("the built Audit_Child", () => {
  it("5.6 runs one audit of the scope promises and answers ok, with the three Run_Files written", async () => {
    expect(existsSync(childPath), "run npm run build -w trick-or-test first").toBe(true);
    const outcome = await runAuditChild(
      { project: decoy.project, spec: DECOY_SPEC, scope: "spec-only" },
      { childPath, deadlineMs: 110_000 },
    );
    expect(outcome).toEqual({ kind: "ok" });
    for (const name of ["verdict.json", "mutation-report.json", "history.jsonl"]) {
      expect(existsSync(join(decoy.outputDir, name)), name).toBe(true);
    }
    const verdict = JSON.parse(readFileSync(join(decoy.outputDir, "verdict.json"), "utf8")) as {
      mutants: { id: string; status: string }[];
    };
    expect(verdict.mutants).toEqual([
      expect.objectContaining({ id: DECOY_MUTANT.id, status: "Survived" }),
    ]);
  });
});
