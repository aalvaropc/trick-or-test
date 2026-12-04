// Successor of the retired `flag-test-conflict.test.ts` (retired in a deletion-only commit). Every
// test of that file is kept word for word, except "13.2 no Default_Spec and no Verdict_File answers
// no-run": a project with one spec now resolves that spec, the way run_mutants does (13.2), and
// without a run an existing test file is a Known_Test by its path (13.4).
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, rmSync } from "node:fs";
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

const setup = (
  options: {
    spec?: string;
    verdict?: Verdict | null;
    files?: Readonly<Record<string, string>>;
  } = {},
) => {
  decoy = createMcpDecoy({
    lock: true,
    ...(options.files === undefined ? {} : { files: options.files }),
  });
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

const OTHER_REQUIREMENTS = `# Requirements

## Requirements

### Requirement 1: Other

#### Acceptance Criteria

1. THE function g SHALL exist.
`;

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

describe("flag_test_conflict without a run (the successor of the retired 13.2 no-run test)", () => {
  const byFile = { ...report, test: "test/a.test.ts" };
  const FILE_ID = createHash("sha256")
    .update("demo\ntest/a.test.ts\n1.2\nThe test says ten is below ten.\n")
    .digest("hex")
    .slice(0, 16);

  it("13.2 13.4 one spec, no Default_Spec and no Verdict_File: the spec of the project is resolved and the report is recorded", async () => {
    const result = await flagTestConflict(byFile, setup({ verdict: null }));
    expect(result.isError).toBe(false);
    expect(result.structured).toEqual({
      recorded: true,
      id: FILE_ID,
      test: "test/a.test.ts",
      criterion: "1.2",
      locked: true,
      alreadyRecorded: false,
      next: "Stop. Do not edit the test or the code. Tell the user.",
    });
    expect(logLines()).toEqual([
      {
        schemaVersion: 1,
        id: FILE_ID,
        time: "2026-12-03T17:00:00.000Z",
        spec: "demo",
        test: "test/a.test.ts",
        criterion: "1.2",
        criterionText: "THE function f SHALL return false for ten.",
        explanation: "The test says ten is below ten.",
        locked: true,
      },
    ]);
  });

  it("13.2 several specs, no Default_Spec and no Verdict_File: a guiding error names them and nothing is recorded", async () => {
    const ctx = setup({
      verdict: null,
      files: { ".kiro/specs/other/requirements.md": OTHER_REQUIREMENTS },
    });
    const result = await flagTestConflict(byFile, ctx);
    expect(result.isError).toBe(true);
    expect(result.structured).toEqual({
      error: {
        code: "no-run",
        message:
          "No spec is known: the server has no --spec, there is no run yet, and the project has 2 specs: demo, other.",
      },
      example: { tool: "run_mutants", args: { spec: "demo" } },
      next: 'Call run_mutants with the spec of the criterion, for example { spec: "demo" }, then call flag_test_conflict again.',
    });
    expect(logLines()).toEqual([]);
  });

  it("13.2 several specs with a Default_Spec and no Verdict_File: the Default_Spec is used", async () => {
    const ctx = setup({
      spec: "demo",
      verdict: null,
      files: { ".kiro/specs/other/requirements.md": OTHER_REQUIREMENTS },
    });
    const result = await flagTestConflict(byFile, ctx);
    expect(result.structured).toMatchObject({ recorded: true, id: FILE_ID });
  });

  it("13.2 no spec at all and no Verdict_File: no-run, as before", async () => {
    const ctx = setup({ verdict: null });
    rmSync(join(decoy.project, ".kiro/specs/demo/requirements.md"));
    const result = await flagTestConflict(byFile, ctx);
    expect(result.structured).toEqual({
      error: {
        code: "no-run",
        message: "No spec is known: the server has no --spec and there is no run yet.",
      },
      example: { tool: "run_mutants", args: { scope: "promises" } },
      next: 'Call run_mutants({ scope: "promises" }).',
    });
  });

  it("13.4 without a run, only the path of an existing file under a test folder is a Known_Test", async () => {
    const ctx = setup({ verdict: null, files: { "other/x.test.ts": "export {};\n" } });
    for (const test of [
      A,
      "1.1 nine is below ten",
      "test/zz.test.ts",
      "test",
      "src/f.ts",
      "other/x.test.ts",
      "./test/a.test.ts",
      "test/../test/a.test.ts",
      "../app/test/a.test.ts",
      join(decoy.project, "test/a.test.ts"),
    ]) {
      const result = await flagTestConflict({ ...report, test }, ctx);
      expect(result.structured.error, test).toEqual({
        code: "unknown-test",
        message: `Unknown test '${test}'. There is no run yet: give the path of an existing test file under test/.`,
        field: "test",
      });
      expect(result.structured.next, test).toBe(
        'Call flag_test_conflict again with the path of the test file, relative to the project, for example { test: "test/<name>.test.ts" }.',
      );
    }
    expect(logLines()).toEqual([]);
  });

  it("13.4 without a run, a file of a test folder that the Manifest does not list is not locked", async () => {
    const ctx = setup({ verdict: null, files: { "test/b.test.ts": "export {};\n" } });
    const result = await flagTestConflict({ ...report, test: "test/b.test.ts" }, ctx);
    expect(result.structured).toMatchObject({
      recorded: true,
      test: "test/b.test.ts",
      locked: false,
    });
  });

  it("13.4 without a run, a test of the Baseline_Failure_Record is still known", async () => {
    const ctx = setup({ verdict: null });
    decoy.write(
      ".trickortest/mcp/baseline-failure.json",
      JSON.stringify({ schemaVersion: 1, spec: "demo", tests: ["test/new.test.ts::fails"] }),
    );
    const result = await flagTestConflict({ ...report, test: "test/new.test.ts::fails" }, ctx);
    expect(result.structured).toMatchObject({ recorded: true, test: "test/new.test.ts::fails" });
  });
});
