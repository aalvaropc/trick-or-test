import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type { MutantId, Verdict, VerdictWitness } from "../../src/core/types.js";
import { buildWitnessTest } from "../../src/core/witness-test.js";
import { createServerContext } from "../../src/mcp/context.js";
import { showMutant } from "../../src/mcp/tools/show-mutant.js";
import { createMcpDecoy, type McpDecoy } from "../helpers/mcp-decoy.js";
import {
  ID_2_1,
  ID_7_3,
  ID_7_4,
  ID_MECH,
  PROPERTY_TEST,
  report74,
  specMutant74,
  TEXT_7_4,
  verdict74,
  WITNESS_7_4,
} from "../helpers/run-files-7-4.js";

let decoy: McpDecoy;
afterEach(() => decoy.remove());

const FUTURE = Date.now() + 60_000;

const setup = (verdict: Verdict = verdict74, mutantFile: object = specMutant74) => {
  decoy = createMcpDecoy();
  decoy.write(`mutants/cart-pricing/${ID_7_4}.json`, JSON.stringify(mutantFile));
  decoy.writeRunFiles({ verdict, report: report74 });
  decoy.touch("reports/verdict.json", FUTURE);
  return createServerContext({ serverRoot: decoy.root, project: "app", spec: "demo" });
};

const tree = (root: string): Record<string, string> => {
  const out: Record<string, string> = {};
  const walk = (dir: string, prefix: string): void => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const path = `${prefix}${e.name}`;
      if (e.isDirectory()) walk(join(dir, e.name), `${path}/`);
      else
        out[path] =
          `${readFileSync(join(dir, e.name), "utf8")}@${statSync(join(dir, e.name)).mtimeMs}`;
    }
  };
  walk(root, "");
  return out;
};

const expectedCode = (testFile: string): string => {
  const built = buildWitnessTest({ witness: WITNESS_7_4, criterion: "7.4" as never, testFile });
  if (!built.ok) throw new Error("the witness of 7.4 builds");
  return built.value;
};

describe("show_mutant", () => {
  it("12.2 the surviving spec mutant of 7.4: the object of the design", async () => {
    const ctx = setup();
    const result = await showMutant({ id: ID_7_4 }, ctx);
    expect(result.isError).toBe(false);
    expect(result.structured).toEqual({
      id: ID_7_4,
      status: "Survived",
      stale: false,
      criterion: { id: "7.4", text: TEXT_7_4 },
      change: {
        file: "src/price.ts",
        line: 24,
        original: "return Math.max(0, Math.min(raw, subtotal));",
        mutated: "return Math.min(raw, subtotal);",
      },
      proof: {
        call: 'priceCart({"lines":[{"quantity":1,"unitPriceCents":1000}],"coupon":{"kind":"fixed","amountCents":-100,"minSubtotalCents":0},"shipping":"standard","taxBps":0})',
        differs: [
          { path: "discountCents", spec: 0, bug: -100 },
          { path: "totalCents", spec: 1799, bug: 1899 },
        ],
      },
      claimedBy: [{ test: PROPERTY_TEST, kind: "property", outcome: "not-held" }],
      suggestedTest: {
        path: "test/guard-7.4.test.ts",
        code: expectedCode("test/guard-7.4.test.ts"),
      },
      rules: [
        "Add a new test file. Locked tests cannot be edited.",
        "Then generalise it to a property whose generator reaches this input.",
      ],
      next: 'Write suggestedTest.code as the new file test/guard-7.4.test.ts, run it, then call run_mutants({ scope: "promises" }).',
    });
    expect(Math.ceil(JSON.stringify(result.structured).length / 4)).toBeLessThanOrEqual(700);
  });

  it("12.7 the path moves on when test/guard-7.4.test.ts exists, and the code follows the path", async () => {
    const ctx = setup();
    decoy.write("test/guard-7.4.test.ts", "export {};\n");
    decoy.touch("test/guard-7.4.test.ts", 0);
    const result = await showMutant({ id: ID_7_4 }, ctx);
    const path = "test/guard-7.4-negative-discount-allowed.test.ts";
    expect(result.structured.suggestedTest).toEqual({ path, code: expectedCode(path) });
  });

  it("12.9 a mechanical mutant: the keys, the source at its location and its replacement", async () => {
    const result = await showMutant({ id: ID_MECH }, setup());
    expect(result.structured).toEqual({
      id: ID_MECH,
      status: "Survived",
      stale: false,
      species: "Hollow",
      criterion: null,
      change: { file: "src/price.ts", line: 10, original: "1 + 2", mutated: "1 - 2" },
      proof: null,
      claimedBy: [],
      suggestedTest: null,
      rules: [
        "Add a new test file. Locked tests cannot be edited.",
        "A mechanical mutant has no witness: choose the input yourself, and test only behaviour that the spec demands.",
      ],
      next: 'Write a new test file that fails with this change, run it, then call run_mutants({ scope: "all" }).',
    });
  });

  it("12.11 a killed mutant and a rejected spec mutant", async () => {
    const ctx = setup();
    expect((await showMutant({ id: ID_7_3 }, ctx)).structured.next).toBe(
      'This mutant is killed by 2 test(s). Call list_survivors({ kind: "promise" }) to find a survivor.',
    );
    expect((await showMutant({ id: ID_2_1 }, ctx)).structured.next).toBe(
      "This spec mutant was rejected and counts nowhere: tell the user.",
    );
  });

  it("12.10 15 differences and arguments of 3000 characters are capped, cut to the Budget and marked truncated", async () => {
    const expected = Object.fromEntries(
      Array.from({ length: 15 }, (_, i) => [`k${String(i).padStart(2, "0")}`, i]),
    );
    const value = Object.fromEntries(
      Array.from({ length: 15 }, (_, i) => [`k${String(i).padStart(2, "0")}`, i + 100]),
    );
    const witness = { ...WITNESS_7_4, args: ["a".repeat(3000)], expected };
    const verdict: Verdict = {
      ...verdict74,
      witnesses: {
        [ID_7_4]: { ...witness, mutatedOutcome: { kind: "value", value } } as VerdictWitness,
      },
    };
    const result = await showMutant({ id: ID_7_4 }, setup(verdict, { ...specMutant74, witness }));
    const s = result.structured as {
      proof: { differs: unknown[]; call: string };
      suggestedTest: { code: string | null };
      truncated?: boolean;
    };
    expect(s.proof.call).toHaveLength(200);
    expect(s.proof.differs.length).toBeLessThanOrEqual(10);
    expect(s.suggestedTest.code).toBeNull();
    expect(s.truncated).toBe(true);
    expect(Math.ceil(JSON.stringify(result.structured).length / 4)).toBeLessThanOrEqual(700);
    expect(result.structured.next).toBe(
      'The suggested test did not fit: write a test for the witness in mutants/cart-pricing/oath-7.4-negative-discount-allowed.json as the new file test/guard-7.4.test.ts, run it, then call run_mutants({ scope: "promises" }).',
    );
  });

  it("12.7 suggestedTest is null and the field is named when buildWitnessTest refuses the witness", async () => {
    const witness = { ...WITNESS_7_4, export: "not an identifier" };
    const verdict: Verdict = {
      ...verdict74,
      witnesses: { [ID_7_4]: { ...witness, mutatedOutcome: { kind: "value", value: 1 } } },
    };
    const result = await showMutant({ id: ID_7_4 }, setup(verdict, { ...specMutant74, witness }));
    expect(result.structured.suggestedTest).toBeNull();
    expect(result.structured.next).toBe(
      "There is no suggested test: buildWitnessTest refused the field export of the witness. Tell the user.",
    );
  });

  it("12.1 an unknown id answers unknown-mutant with the example list_survivors", async () => {
    const result = await showMutant({ id: "oath-9.9-nothing" as MutantId }, setup());
    expect(result.structured).toEqual({
      error: {
        code: "unknown-mutant",
        message: "Unknown mutant 'oath-9.9-nothing' in the last run.",
        field: "id",
      },
      example: { tool: "list_survivors", args: { kind: "promise" } },
      next: 'Call list_survivors({ kind: "promise" }) to see the ids.',
    });
  });

  it("2.6 show_mutant writes no file", async () => {
    const ctx = setup();
    const before = tree(decoy.root);
    await showMutant({ id: ID_7_4 }, ctx);
    await showMutant({ id: ID_MECH }, ctx);
    expect(tree(decoy.root)).toEqual(before);
  });
});
