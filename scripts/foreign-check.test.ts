import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { historyRecordSchema, mutationReportSchema, verdictSchema } from "trick-or-test/report";
import { describe, expect, it } from "vitest";
import {
  checkRunFiles,
  checkToolList,
  copyPlan,
  formatStep,
  parsePackOutput,
} from "./foreign-check-core.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const schemas = { mutationReportSchema, verdictSchema, historyRecordSchema };

/** The committed demo run: real Run_Files written by the engine. */
const demo = (name: string): string =>
  readFileSync(join(root, "apps", "viewer", "public", "demo", "before", name), "utf8");
const validRun = () => ({
  "mutation-report.json": demo("mutation-report.json"),
  "verdict.json": demo("verdict.json"),
  "history.jsonl": demo("history.jsonl"),
});

describe("copyPlan", () => {
  it("7.1 copies the example project and its spec into the project folder", () => {
    expect(copyPlan()).toEqual([
      { from: "examples/pricing/package.json", to: "package.json" },
      { from: "examples/pricing/tsconfig.json", to: "tsconfig.json" },
      { from: "examples/pricing/vitest.config.ts", to: "vitest.config.ts" },
      { from: "examples/pricing/src", to: "src" },
      { from: "examples/pricing/test", to: "test" },
      { from: "examples/pricing/mutants", to: "mutants" },
      {
        from: ".kiro/specs/cart-pricing/requirements.md",
        to: ".kiro/specs/cart-pricing/requirements.md",
      },
    ]);
  });

  it("7.1 copies no trickortest.config.json, so the default spec folder .kiro/specs applies", () => {
    expect(copyPlan().some((copy) => copy.to.includes("trickortest.config.json"))).toBe(false);
  });
});

describe("parsePackOutput", () => {
  it("7.1 reads the Tarball name from npm pack --json", () => {
    const out = JSON.stringify([{ name: "trick-or-test", filename: "trick-or-test-0.1.0.tgz" }]);
    expect(parsePackOutput(out)).toEqual({ ok: true, value: "trick-or-test-0.1.0.tgz" });
  });

  it("7.1 fails on an output that names no Tarball", () => {
    expect(parsePackOutput("[]")).toEqual({
      ok: false,
      error: "npm pack named no tarball",
    });
    expect(parsePackOutput("not json").ok).toBe(false);
  });
});

describe("checkRunFiles", () => {
  it("7.4 accepts the Run_Files of a real run", () => {
    expect(checkRunFiles(validRun(), schemas)).toEqual([]);
  });

  it("7.4 names a missing Run_File", () => {
    const { "verdict.json": _, ...rest } = validRun();
    expect(checkRunFiles(rest, schemas)).toEqual(["reports/verdict.json is missing"]);
  });

  it("7.4 names a Run_File that is not JSON", () => {
    expect(checkRunFiles({ ...validRun(), "mutation-report.json": "{" }, schemas)).toEqual([
      "reports/mutation-report.json does not parse",
    ]);
  });

  it("7.4 names a Run_File that does not match its schema", () => {
    expect(checkRunFiles({ ...validRun(), "verdict.json": '{"a":1}' }, schemas)).toEqual([
      "reports/verdict.json does not match the verdict schema",
    ]);
  });

  it("7.4 names a history line that does not match, and an empty history", () => {
    const history = `${demo("history.jsonl").trim()}\n{"x":1}\n`;
    expect(checkRunFiles({ ...validRun(), "history.jsonl": history }, schemas)).toEqual([
      "reports/history.jsonl line 2 does not match the history schema",
    ]);
    expect(checkRunFiles({ ...validRun(), "history.jsonl": "\n" }, schemas)).toEqual([
      "reports/history.jsonl has no line",
    ]);
  });
});

describe("checkToolList", () => {
  const answer = (names: readonly string[]): string =>
    JSON.stringify({
      jsonrpc: "2.0",
      id: 2,
      result: { tools: names.map((name) => ({ name, inputSchema: { type: "object" } })) },
    });

  it("7.6 accepts exactly the four tools, in any order", () => {
    expect(
      checkToolList(answer(["show_mutant", "run_mutants", "flag_test_conflict", "list_survivors"])),
    ).toBeUndefined();
  });

  it("7.6 names the tools of an answer that lacks one", () => {
    expect(checkToolList(answer(["run_mutants", "list_survivors", "show_mutant"]))).toBe(
      "tools/list gave list_survivors, run_mutants, show_mutant",
    );
  });

  it("7.6 reports an error answer and a line that is not JSON", () => {
    expect(
      checkToolList(JSON.stringify({ jsonrpc: "2.0", id: 2, error: { code: -1, message: "no" } })),
    ).toBe("tools/list failed: no");
    expect(checkToolList("hello")).toBe("tools/list gave a line that is not JSON");
  });
});

describe("formatStep", () => {
  it("7.7 prints PASS, or FAIL with the reason", () => {
    expect(formatStep({ name: "pack", ok: true })).toBe("PASS pack");
    expect(formatStep({ name: "run", ok: false, detail: "exit 1" })).toBe("FAIL run: exit 1");
  });
});
