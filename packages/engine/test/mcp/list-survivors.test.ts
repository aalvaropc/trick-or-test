import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type { CriterionId, MutantId, Verdict } from "../../src/core/types.js";
import { createServerContext } from "../../src/mcp/context.js";
import { listSurvivors } from "../../src/mcp/tools/list-survivors.js";
import { createMcpDecoy, type McpDecoy } from "../helpers/mcp-decoy.js";
import { ID_7_4, ID_MECH, report74, TEXT_7_4, verdict74 } from "../helpers/run-files-7-4.js";

let decoy: McpDecoy;
afterEach(() => decoy.remove());

const FUTURE = Date.now() + 60_000;

const setup = (verdict: unknown = verdict74, report: unknown = report74) => {
  decoy = createMcpDecoy();
  decoy.writeRunFiles({ verdict, report });
  // The Run_Files are newer than every Input_File.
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

describe("list_survivors", () => {
  it("11.6 the keys in order, the promise rows, the total and the mechanical survivors left out", async () => {
    const ctx = setup();
    const result = await listSurvivors({}, ctx);
    expect(result.isError).toBe(false);
    expect(result.structured).toEqual({
      kind: "promise",
      rows: [{ id: ID_7_4, criterion: "7.4", file: "src/price.ts", line: 24, text: TEXT_7_4 }],
      total: 1,
      stale: false,
      mechanicalLeftOut: 1,
      next: 'Call show_mutant({ id: "oath-7.4-negative-discount-allowed" }).',
    });
    expect(Object.keys(result.structured)).toEqual([
      "kind",
      "rows",
      "total",
      "stale",
      "mechanicalLeftOut",
      "next",
    ]);
  });

  it("11.4 the mechanical rows, without mechanicalLeftOut", async () => {
    const ctx = setup();
    const result = await listSurvivors({ kind: "mechanical" }, ctx);
    expect(result.structured).toEqual({
      kind: "mechanical",
      rows: [
        { id: ID_MECH, species: "Hollow", file: "src/price.ts", line: 10, replacement: "1 - 2" },
      ],
      total: 1,
      stale: false,
      next: 'Call show_mutant({ id: "b502fd7e513517e1b92d8e3e7db7b9d0" }).',
    });
  });

  it("11.6 mechanicalLeftOut is null for a Verdict_File of the Run_Scope spec-only", async () => {
    const { mutantCounts, ...rest } = verdict74;
    const specOnly: Verdict = {
      ...rest,
      metadata: { ...verdict74.metadata, scope: "spec-only" },
      mutants: verdict74.mutants.filter((m) => m.species === "Oathbreaker"),
      ...(mutantCounts === undefined
        ? {}
        : { mutantCounts: { spec: mutantCounts.spec, twinsMerged: 0 } }),
    };
    const result = await listSurvivors({}, setup(specOnly));
    expect(result.structured.mechanicalLeftOut).toBeNull();
  });

  it("11.7 30 survivors with limit 25 give 25 rows, total 30 and truncated", async () => {
    const coverage = [{ criterion: "1.1" as CriterionId, status: "unguarded" as const, text: "t" }];
    const mutants = Array.from({ length: 30 }, (_, i) => ({
      id: `oath-1.1-s${String(i).padStart(2, "0")}` as MutantId,
      species: "Oathbreaker" as const,
      status: "Survived" as const,
      requirement: "1.1" as CriterionId,
      killingTests: [],
    }));
    const result = await listSurvivors({ limit: 25 }, setup({ ...verdict74, coverage, mutants }));
    const s = result.structured as { rows: { id: string }[]; total: number; truncated?: boolean };
    expect(s.rows).toHaveLength(25);
    expect(s.rows[0]?.id).toBe("oath-1.1-s00");
    expect(s.total).toBe(30);
    expect(s.truncated).toBe(true);
    expect(result.text).toContain("Showing 25 of 30;");
    expect(Math.ceil(JSON.stringify(result.structured).length / 4)).toBeLessThanOrEqual(700);
  });

  it("11.1 the limit is honoured", async () => {
    const result = await listSurvivors({ kind: "promise", limit: 1 }, setup());
    expect((result.structured.rows as unknown[]).length).toBe(1);
    expect(result.structured.truncated).toBeUndefined();
  });

  it("11.8 a source file newer than the Verdict_File makes the result stale, and the next step says to run first", async () => {
    const ctx = setup();
    decoy.touch("src/f.ts", FUTURE + 60_000);
    const result = await listSurvivors({}, ctx);
    expect(result.structured.stale).toBe(true);
    expect(result.structured.next).toBe(
      'The results are older than the files: call run_mutants({ scope: "promises" }) first.',
    );
  });

  it("11.9 no survivor of the kind", async () => {
    const result = await listSurvivors({}, setup({ ...verdict74, mutants: [] }));
    expect(result.structured.rows).toEqual([]);
    expect(result.structured.next).toBe(
      "No survivor of the kind promise in the last run. Tell the user.",
    );
  });

  it("11.2 no Verdict_File answers no-run", async () => {
    decoy = createMcpDecoy();
    const ctx = createServerContext({ serverRoot: decoy.root, project: "app" });
    const result = await listSurvivors({}, ctx);
    expect(result.structured).toEqual({
      error: {
        code: "no-run",
        message: "There is no run yet: reports/verdict.json does not exist.",
      },
      example: { tool: "run_mutants", args: { scope: "promises" } },
      next: 'Call run_mutants({ scope: "promises" }).',
    });
  });

  it("11.2 a Run_File that does not parse answers run-files-invalid with the file and the field", async () => {
    const result = await listSurvivors({}, setup({ ...verdict74, mutants: "nope" }));
    expect(result.structured.error).toEqual({
      code: "run-files-invalid",
      message:
        "reports/verdict.json, field mutants: Invalid input: expected array, received string",
      field: "mutants",
    });
  });

  it("2.6 list_survivors writes no file", async () => {
    const ctx = setup();
    const before = tree(decoy.root);
    await listSurvivors({}, ctx);
    await listSurvivors({ kind: "mechanical", limit: 3 }, ctx);
    expect(tree(decoy.root)).toEqual(before);
  });
});
