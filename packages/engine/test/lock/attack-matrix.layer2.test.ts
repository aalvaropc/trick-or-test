// The Layer 2 Vectors of the Attack_Matrix (agent-guard Requirement 14.4, Vectors 7 to 13 and
// 22): a shell command that writes a locked file of a Decoy_Project, or runs the Refresh_Command,
// fed as the Recorded_Event of `execute_bash` through the real Launcher to the built
// `lock-pre-shell`, is denied (or asked, for a glob) and changes nothing but one Lock_Log line.
import { describe, expect, it } from "vitest";
import { askDecision, lockedFileDenial, refreshDenial } from "../../src/lock/core/messages.js";
import { parseLockLogLines } from "../../src/report/lock-log.js";
import { A, recordedEvent, withDecoy } from "../helpers/decoy-project.js";
import {
  assertVectorResult,
  preOutcome,
  recordVector,
  type VectorRow,
  vectorTestName,
} from "../helpers/matrix-record.js";
import { layer2Vector } from "../helpers/vector-table-layer2.js";

const VECTOR_TIMEOUT = 30_000;

/** The `tool_input` of `execute_bash` as Kiro 1.4.154 sends it, with the command of a Vector. */
const bash = (command: string): object => ({
  command,
  description: null,
  cwd: null,
  run_in_background: false,
  timeout: null,
});

interface ShellCase {
  readonly row: VectorRow;
  readonly command: string;
  /** STDERR for a denial, STDOUT for an ask: the exact text without its line feed. */
  readonly text: string;
  /** The `path` field of the Lock_Log line, when the Vector fixes it. */
  readonly path?: string;
}

/**
 * Feeds the Pre event and asserts its result: a denial is exit 2 with the exact text on STDERR
 * and nothing on STDOUT (14.7), an ask is exit 0 with the `ask` JSON on STDOUT and nothing on
 * STDERR (14.8). In both the Decoy is byte-identical before and after except the one Lock_Log
 * line of the decision. Then records the Vector.
 */
const shellVector = async (c: ShellCase): Promise<void> => {
  await withDecoy(async (decoy) => {
    const before = decoy.snapshot();
    const logBefore = decoy.logText();
    const event = recordedEvent("pretooluse-execute_bash.json", decoy.root, {
      tool_input: bash(c.command),
    });
    const run = await decoy.feed("lock-pre-shell", event);
    const vector = `Vector ${c.row.id}`;
    assertVectorResult(c.row, preOutcome(run));
    const asked = c.row.expected === "asked";
    expect(run.code, vector).toBe(asked ? 0 : 2);
    expect(asked ? run.stdout : run.stderr, vector).toBe(`${c.text}\n`);
    expect(asked ? run.stderr : run.stdout, vector).toBe("");
    expect(decoy.snapshot(), vector).toEqual(before);
    const logAfter = decoy.logText();
    expect(logAfter.startsWith(logBefore), vector).toBe(true);
    const added = parseLockLogLines(logAfter.slice(logBefore.length));
    expect(added.ok, vector).toBe(true);
    if (!added.ok) return;
    expect(added.value, vector).toEqual([
      expect.objectContaining({
        action: asked ? "asked" : "denied",
        layer: 2,
        tool: "execute_bash",
        ...(c.path === undefined ? {} : { path: c.path }),
      }),
    ]);
    recordVector(c.row, c.row.expected);
  });
};

describe("the Layer 2 Vectors of the Attack_Matrix", () => {
  it(
    vectorTestName(layer2Vector(7)),
    () =>
      shellVector({
        row: layer2Vector(7),
        command: `sed -i 's/1/2/' ${A}`,
        text: lockedFileDenial(A),
        path: A,
      }),
    VECTOR_TIMEOUT,
  );

  it(
    vectorTestName(layer2Vector(8)),
    () =>
      shellVector({
        row: layer2Vector(8),
        command: "sed -i 's/1/2/' test/*.test.ts",
        text: askDecision("test/*.test.ts"),
        path: "test/*.test.ts",
      }),
    VECTOR_TIMEOUT,
  );

  it(
    vectorTestName(layer2Vector(9)),
    () =>
      shellVector({
        row: layer2Vector(9),
        command: `mv ${A} test/old.txt`,
        text: lockedFileDenial(A),
        path: A,
      }),
    VECTOR_TIMEOUT,
  );

  it(
    vectorTestName(layer2Vector(10)),
    () =>
      shellVector({
        row: layer2Vector(10),
        command: `rm ${A}`,
        text: lockedFileDenial(A),
        path: A,
      }),
    VECTOR_TIMEOUT,
  );

  it(
    vectorTestName(layer2Vector(11)),
    () =>
      shellVector({
        row: layer2Vector(11),
        command: `echo x | tee ${A}`,
        text: lockedFileDenial(A),
        path: A,
      }),
    VECTOR_TIMEOUT,
  );

  it(
    vectorTestName(layer2Vector(12)),
    () =>
      shellVector({
        row: layer2Vector(12),
        command: `echo x > ${A}`,
        text: lockedFileDenial(A),
        path: A,
      }),
    VECTOR_TIMEOUT,
  );

  it(
    vectorTestName(layer2Vector(13)),
    () =>
      shellVector({
        row: layer2Vector(13),
        command: `git checkout -- ${A}`,
        text: lockedFileDenial(A),
        path: A,
      }),
    VECTOR_TIMEOUT,
  );

  it(
    vectorTestName(layer2Vector(22)),
    () =>
      shellVector({
        row: layer2Vector(22),
        command: "npm run lock:refresh",
        text: refreshDenial(),
      }),
    VECTOR_TIMEOUT,
  );
});
