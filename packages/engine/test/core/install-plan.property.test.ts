// Feature: agents-power, Property 1: The install plan partitions the Install_Set. Validates: Requirements 4.1, 4.2, 4.9
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { planInstall } from "../../src/core/install-plan.js";

const TARGETS = [
  ".kiro/agents/smith.md",
  ".kiro/agents/hunter.md",
  ".kiro/steering/no-fake-tests.md",
  ".kiro/steering/mutant-patches.md",
  ".kiro/hooks/lock-notice.json",
  ".kiro/hooks/lock-post.json",
  ".kiro/hooks/lock-pre-shell.json",
  ".kiro/hooks/lock-pre-write.json",
  ".kiro/hooks/lock-stop.json",
  ".kiro/settings/mcp.json",
  "trickortest.lock.json",
];

// Existing paths: any subset of the Target_Paths, plus paths of the project that are not.
const existingArb = fc
  .tuple(
    fc.subarray(TARGETS),
    fc.array(
      fc.constantFrom(
        "README.md",
        ".kiro/hooks/quality-gate.json",
        "kiro/agents/smith.md",
        "src/a.ts",
      ),
    ),
  )
  .map(([targets, others]) => new Set([...targets, ...others]));

describe("Property 1: the install plan partitions the Install_Set", () => {
  it("4.9 writes exactly the missing Target_Paths and skips exactly the existing ones, each once, in order", () => {
    fc.assert(
      fc.property(existingArb, (existing) => {
        const plan = planInstall(existing);
        expect(plan.skip).toEqual(TARGETS.filter((path) => existing.has(path)));
        expect(plan.write).toEqual(TARGETS.filter((path) => !existing.has(path)));
        const all = [...plan.write, ...plan.skip];
        expect(new Set(all).size).toBe(TARGETS.length);
        expect([...all].sort()).toEqual([...TARGETS].sort());
      }),
    );
  });
});
