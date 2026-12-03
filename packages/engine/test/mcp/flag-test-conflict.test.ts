import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type { TestId, Verdict } from "../../src/core/types.js";
import { createServerContext } from "../../src/mcp/context.js";
import { flagTestConflict } from "../../src/mcp/tools/flag-test-conflict.js";
import { createMcpDecoy, type McpDecoy } from "../helpers/mcp-decoy.js";
import { verdict74 } from "../helpers/run-files-7-4.js";

let decoy: McpDecoy;
afterEach(() => decoy.remove());

const LOG = ".trickortest/mcp/conflicts.jsonl";
const A = "test/a.test.ts::1.1 nine is below ten";

const verdictDemo: Verdict = {
  ...verdict74,
  metadata: { ...verdict74.metadata, specName: "demo" },
  baselineTests: [
    { id: A as TestId, kind: "example" },
    { id: "test/b.test.ts::shared name" as TestId, kind: "example" },
    { id: "test/c.test.ts::shared name" as TestId, kind: "example" },
  ],
};

const setup = (options: { spec?: string; verdict?: Verdict | null } = {}) => {
  decoy = createMcpDecoy({ lock: true });
  if (options.verdict !== null) decoy.writeRunFiles({ verdict: options.verdict ?? verdictDemo });
  return createServerContext({
    serverRoot: decoy.root,
    project: "app",
    ...(options.spec === undefined ? {} : { spec: options.spec }),
    now: () => new Date("2026-12-03T17:00:00.000Z"),
  });
};

const logLines = (): unknown[] => {
  const path = join(decoy.project, LOG);
  if (!existsSync(path)) return [];
  return readFileSync(path, "utf8")
    .split("\n")
    .filter((l) => l !== "")
    .map((l) => JSON.parse(l));
};

const report = { test: A, criterion: "1.2", explanation: "The test says ten is below ten." };
const ID = createHash("sha256")
  .update(`demo\n${A}\n1.2\nThe test says ten is below ten.\n`)
  .digest("hex")
  .slice(0, 16);

describe("flag_test_conflict", () => {
  it("13.5 13.7 a valid report: the answer and one line of the Conflict_Log", async () => {
    const result = await flagTestConflict(report, setup());
    expect(result.isError).toBe(false);
    expect(result.structured).toEqual({
      recorded: true,
      id: ID,
      test: A,
      criterion: "1.2",
      locked: true,
      alreadyRecorded: false,
      next: "Stop. Do not edit the test or the code. Tell the user.",
    });
    expect(logLines()).toEqual([
      {
        schemaVersion: 1,
        id: ID,
        time: "2026-12-03T17:00:00.000Z",
        spec: "demo",
        test: A,
        criterion: "1.2",
        criterionText: "THE function f SHALL return false for ten.",
        explanation: "The test says ten is below ten.",
        locked: true,
      },
    ]);
  });

  it("13.6 the same report twice gives one record and alreadyRecorded", async () => {
    const ctx = setup();
    await flagTestConflict(report, ctx);
    const second = await flagTestConflict(report, ctx);
    expect(second.structured).toMatchObject({ id: ID, alreadyRecorded: true });
    expect(logLines()).toHaveLength(1);
  });

  it("13.10 two equal calls at the same time leave one line", async () => {
    const ctx = setup();
    const answers = await Promise.all([
      flagTestConflict(report, ctx),
      flagTestConflict(report, ctx),
    ]);
    expect(logLines()).toHaveLength(1);
    expect(answers.map((a) => a.structured.alreadyRecorded).sort()).toEqual([false, true]);
  });

  it("13.4 the three forms of test: an exact id, a unique full name, a file", async () => {
    const ctx = setup();
    const byName = await flagTestConflict({ ...report, test: "1.1 nine is below ten" }, ctx);
    expect(byName.structured.test).toBe(A);
    const byFile = await flagTestConflict({ ...report, test: "test/a.test.ts" }, ctx);
    expect(byFile.structured.test).toBe("test/a.test.ts");
    expect(byFile.structured.locked).toBe(true);
    const notLocked = await flagTestConflict({ ...report, test: "test/b.test.ts" }, ctx);
    expect(notLocked.structured.locked).toBe(false);
  });

  it("13.4 an ambiguous full name lists the matching ids", async () => {
    const result = await flagTestConflict({ ...report, test: "shared name" }, setup());
    expect(result.structured.error).toEqual({
      code: "unknown-test",
      message:
        "The test name 'shared name' matches 2 tests: test/b.test.ts::shared name, test/c.test.ts::shared name. Give <file>::<name>.",
      field: "test",
    });
  });

  it("13.4 an unknown test lists at most 5 files of the known tests", async () => {
    const result = await flagTestConflict({ ...report, test: "test/zz.test.ts" }, setup());
    expect(result.structured.error).toEqual({
      code: "unknown-test",
      message:
        "Unknown test 'test/zz.test.ts'. Known test files: test/a.test.ts, test/b.test.ts, test/c.test.ts.",
      field: "test",
    });
    expect(result.structured.next).toBe(
      'Call flag_test_conflict with one of these tests, for example { test: "test/a.test.ts::1.1 nine is below ten" }.',
    );
  });

  it("13.4 a test of the Baseline_Failure_Record is known", async () => {
    const ctx = setup();
    decoy.write(
      ".trickortest/mcp/baseline-failure.json",
      JSON.stringify({ schemaVersion: 1, spec: "demo", tests: ["test/new.test.ts::fails"] }),
    );
    const result = await flagTestConflict({ ...report, test: "test/new.test.ts::fails" }, ctx);
    expect(result.structured).toMatchObject({
      recorded: true,
      test: "test/new.test.ts::fails",
      locked: false,
    });
  });

  it("13.3 an unknown criterion names the range of the spec", async () => {
    const result = await flagTestConflict({ ...report, criterion: "7.9" }, setup());
    expect(result.structured.error).toEqual({
      code: "unknown-criterion",
      message: "Unknown criterion '7.9'. demo has 1.1-8.5.",
      field: "criterion",
    });
    expect(result.structured.next).toBe(
      "Call flag_test_conflict again with a criterion id of demo, from 1.1 to 8.5.",
    );
  });

  it("13.2 no Default_Spec and no Verdict_File answers no-run", async () => {
    const result = await flagTestConflict(report, setup({ verdict: null }));
    expect(result.structured).toEqual({
      error: {
        code: "no-run",
        message: "No spec is known: the server has no --spec and there is no run yet.",
      },
      example: { tool: "run_mutants", args: { scope: "promises" } },
      next: 'Call run_mutants({ scope: "promises" }).',
    });
  });

  it("13.2 the Default_Spec is used when it is set", async () => {
    const result = await flagTestConflict(report, setup({ spec: "demo" }));
    expect(result.structured.recorded).toBe(true);
  });

  it("13.9 a Conflict_Log line that does not parse: internal-error with its number, and the file unchanged", async () => {
    const ctx = setup();
    decoy.write(LOG, `${JSON.stringify({ schemaVersion: 1 })}\n`);
    const before = readFileSync(join(decoy.project, LOG), "utf8");
    const result = await flagTestConflict(report, ctx);
    expect(result.structured.error).toEqual({
      code: "internal-error",
      message: ".trickortest/mcp/conflicts.jsonl, line 1, does not parse, so nothing was recorded.",
    });
    expect(readFileSync(join(decoy.project, LOG), "utf8")).toBe(before);
  });

  it("13.8 nothing changes but the Conflict_Log, and nothing under .trickortest/lock", async () => {
    const ctx = setup();
    const list = (): string[] => {
      const out: string[] = [];
      const walk = (dir: string, prefix: string): void => {
        for (const e of readdirSync(dir, { withFileTypes: true })) {
          const path = `${prefix}${e.name}`;
          if (e.isDirectory()) walk(join(dir, e.name), `${path}/`);
          else out.push(`${path}:${readFileSync(join(dir, e.name), "utf8").length}`);
        }
      };
      walk(decoy.root, "");
      return out.sort();
    };
    const before = list();
    await flagTestConflict(report, ctx);
    const after = list().filter((p) => !p.startsWith(`app/${LOG}:`));
    expect(after).toEqual(before);
    expect(existsSync(join(decoy.root, ".trickortest/lock"))).toBe(false);
    expect(existsSync(join(decoy.project, ".trickortest/lock"))).toBe(false);
  });
});
