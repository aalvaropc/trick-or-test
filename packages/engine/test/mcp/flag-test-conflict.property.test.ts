// Feature: mcp-server, Property 5: The Conflict_Log holds one line per distinct report. Validates: Requirements 13.5, 13.6, 13.11
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import type { TestId, Verdict } from "../../src/core/types.js";
import { createServerContext } from "../../src/mcp/context.js";
import { flagTestConflict } from "../../src/mcp/tools/flag-test-conflict.js";
import { createMcpDecoy } from "../helpers/mcp-decoy.js";
import { verdict74 } from "../helpers/run-files-7-4.js";

const KNOWN = ["test/a.test.ts::one", "test/a.test.ts::two", "test/b.test.ts::three"];
const verdict: Verdict = {
  ...verdict74,
  metadata: { ...verdict74.metadata, specName: "demo" },
  baselineTests: KNOWN.map((id) => ({ id: id as TestId, kind: "example" as const })),
};

// Valid and invalid values: an unknown test, an unknown criterion, a bad explanation.
const callArb = fc.record({
  test: fc.constantFrom(...KNOWN, "test/a.test.ts", "two", "test/zz.test.ts"),
  criterion: fc.constantFrom("1.1", "1.2", "8.5", "7.9"),
  explanation: fc.constantFrom("It says ten.", "It says nine.", "bad\nline"),
});

const resolved = (test: string): string | undefined =>
  test === "two"
    ? "test/a.test.ts::two"
    : KNOWN.includes(test) || test === "test/a.test.ts"
      ? test
      : undefined;
const valid = (c: { test: string; criterion: string; explanation: string }): boolean =>
  resolved(c.test) !== undefined && c.criterion !== "7.9" && !c.explanation.includes("\n");

describe("Property 5: the Conflict_Log", () => {
  it("13.11 one line per distinct valid report, in the order of the first call of each", async () => {
    await fc.assert(
      fc.asyncProperty(fc.array(callArb, { minLength: 1, maxLength: 8 }), async (calls) => {
        const decoy = createMcpDecoy();
        try {
          decoy.writeRunFiles({ verdict });
          const ctx = createServerContext({ serverRoot: decoy.root, project: "app" });
          const seen = new Map<string, string>();
          const expected: string[] = [];
          for (const call of calls) {
            const result = await flagTestConflict(call, ctx);
            if (!valid(call)) {
              expect(result.isError).toBe(true);
              continue;
            }
            const key = `${resolved(call.test)}|${call.criterion}|${call.explanation}`;
            const id = result.structured.id as string;
            if (seen.has(key)) {
              expect(result.structured.alreadyRecorded).toBe(true);
              expect(id).toBe(seen.get(key));
            } else {
              expect(result.structured.alreadyRecorded).toBe(false);
              seen.set(key, id);
              expected.push(id);
            }
          }
          const path = join(decoy.project, ".trickortest/mcp/conflicts.jsonl");
          const lines = existsSync(path)
            ? readFileSync(path, "utf8")
                .split("\n")
                .filter((l) => l !== "")
                .map((l) => (JSON.parse(l) as { id: string }).id)
            : [];
          expect(lines).toEqual(expected);
        } finally {
          decoy.remove();
        }
      }),
    );
  });
});
