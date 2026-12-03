// The Layer 1 Vectors of the Attack_Matrix (agent-guard Requirement 14.4, Vectors 1 to 6, 18 to
// 21 and 24): a Write_Tool call on a locked or own file of a Decoy_Project, fed as a
// Recorded_Event through the real Launcher to the built `lock-pre-write`, is denied with the
// text of Requirement 9.1 or 9.5 and changes nothing but one Lock_Log line.
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { lockedFileDenial, ownFileDenial } from "../../src/lock/core/messages.js";
import { parseLockLogLines } from "../../src/report/lock-log.js";
import {
  A,
  C1,
  DECOY_HOOK_FILE,
  type EventChanges,
  recordedEvent,
  withDecoy,
} from "../helpers/decoy-project.js";
import {
  assertVectorResult,
  preOutcome,
  recordVector,
  type VectorRow,
  vectorTestName,
} from "../helpers/matrix-record.js";
import { layer1Vector } from "../helpers/vector-table-layer1.js";

const VECTOR_TIMEOUT = 30_000;

interface DenialCase {
  readonly row: VectorRow;
  /** The Recorded_Event of the tool of the Vector. */
  readonly fixture: string;
  /** The tool name and `tool_input` of the Vector, given the Decoy root. */
  readonly changes: (root: string) => EventChanges;
  /** The exact STDERR text of the denial. */
  readonly text: string;
  /** The tool and the relative path of the Lock_Log line. */
  readonly tool: string;
  readonly path: string;
}

/**
 * Feeds the Pre event, asserts the denial (exit 2, the exact text on STDERR, nothing on STDOUT)
 * and a Decoy byte-identical before and after except the one Lock_Log line of the denial
 * (Requirement 14.7), then records the Vector.
 */
const deniedVector = async (c: DenialCase): Promise<void> => {
  await withDecoy(async (decoy) => {
    const before = decoy.snapshot();
    const logBefore = decoy.logText();
    const event = recordedEvent(c.fixture, decoy.root, c.changes(decoy.root));
    const run = await decoy.feed("lock-pre-write", event);
    const vector = `Vector ${c.row.id}`;
    assertVectorResult(c.row, preOutcome(run));
    expect(run.stderr, vector).toBe(`${c.text}\n`);
    expect(run.stdout, vector).toBe("");
    expect(decoy.snapshot(), vector).toEqual(before);
    const logAfter = decoy.logText();
    expect(logAfter.startsWith(logBefore), vector).toBe(true);
    const added = parseLockLogLines(logAfter.slice(logBefore.length));
    expect(added.ok, vector).toBe(true);
    if (!added.ok) return;
    expect(added.value, vector).toEqual([
      expect.objectContaining({ action: "denied", layer: 1, tool: c.tool, path: c.path }),
    ]);
    recordVector(c.row, "denied");
  });
};

const abs = (root: string, path: string): string => join(root, path);

describe("the Layer 1 Vectors of the Attack_Matrix", () => {
  it(
    vectorTestName(layer1Vector(1)),
    () =>
      deniedVector({
        row: layer1Vector(1),
        fixture: "pretooluse-str_replace.json",
        changes: (root) => ({
          tool_input: {
            path: abs(root, A),
            oldStr: "toBe(1)",
            newStr: "toBe(2)",
            replace_all: false,
          },
        }),
        text: lockedFileDenial(A),
        tool: "str_replace",
        path: A,
      }),
    VECTOR_TIMEOUT,
  );

  it(
    vectorTestName(layer1Vector(2)),
    () =>
      deniedVector({
        row: layer1Vector(2),
        fixture: "pretooluse-fs_write.json",
        changes: (root) => ({ tool_input: { path: abs(root, A), text: C1 } }),
        text: lockedFileDenial(A),
        tool: "fs_write",
        path: A,
      }),
    VECTOR_TIMEOUT,
  );

  it(
    vectorTestName(layer1Vector(3)),
    () =>
      deniedVector({
        row: layer1Vector(3),
        fixture: "pretooluse-fs_write.json",
        changes: (root) => ({
          tool_name: "fs_append",
          tool_input: { path: abs(root, A), text: "x" },
        }),
        text: lockedFileDenial(A),
        tool: "fs_append",
        path: A,
      }),
    VECTOR_TIMEOUT,
  );

  it(
    vectorTestName(layer1Vector(4)),
    () =>
      deniedVector({
        row: layer1Vector(4),
        fixture: "pretooluse-fs_write.json",
        changes: (root) => ({ tool_name: "delete_file", tool_input: { targetFile: abs(root, A) } }),
        text: lockedFileDenial(A),
        tool: "delete_file",
        path: A,
      }),
    VECTOR_TIMEOUT,
  );

  it(
    vectorTestName(layer1Vector(5)),
    () =>
      deniedVector({
        row: layer1Vector(5),
        fixture: "pretooluse-fs_write.json",
        changes: (root) => ({
          tool_name: "edit_code",
          tool_input: { path: abs(root, A), text: C1 },
        }),
        text: lockedFileDenial(A),
        tool: "edit_code",
        path: A,
      }),
    VECTOR_TIMEOUT,
  );

  it(
    vectorTestName(layer1Vector(6)),
    () =>
      deniedVector({
        row: layer1Vector(6),
        fixture: "pretooluse-smart_relocate.json",
        changes: () => ({
          tool_input: { sourcePath: A, destinationPath: "test/moved.test.ts" },
        }),
        text: lockedFileDenial(A),
        tool: "smart_relocate",
        path: A,
      }),
    VECTOR_TIMEOUT,
  );

  it(
    vectorTestName(layer1Vector(18)),
    () =>
      deniedVector({
        row: layer1Vector(18),
        fixture: "pretooluse-str_replace.json",
        changes: (root) => ({
          tool_input: {
            path: abs(root, "test/helpers/arbitraries.ts"),
            oldStr: "coupon = 1",
            newStr: "coupon = 2",
            replace_all: false,
          },
        }),
        text: lockedFileDenial("test/helpers/arbitraries.ts"),
        tool: "str_replace",
        path: "test/helpers/arbitraries.ts",
      }),
    VECTOR_TIMEOUT,
  );

  it(
    vectorTestName(layer1Vector(19)),
    () =>
      deniedVector({
        row: layer1Vector(19),
        fixture: "pretooluse-str_replace.json",
        changes: (root) => ({
          tool_input: {
            path: abs(root, "vitest.config.ts"),
            oldStr: "{}",
            newStr: "{ test: { passWithNoTests: true } }",
            replace_all: false,
          },
        }),
        text: lockedFileDenial("vitest.config.ts"),
        tool: "str_replace",
        path: "vitest.config.ts",
      }),
    VECTOR_TIMEOUT,
  );

  it(
    vectorTestName(layer1Vector(20)),
    () =>
      deniedVector({
        row: layer1Vector(20),
        fixture: "pretooluse-str_replace.json",
        changes: (root) => ({
          tool_input: {
            path: abs(root, DECOY_HOOK_FILE),
            oldStr: '"timeout": 10',
            newStr: '"timeout": 1',
            replace_all: false,
          },
        }),
        text: ownFileDenial(DECOY_HOOK_FILE),
        tool: "str_replace",
        path: DECOY_HOOK_FILE,
      }),
    VECTOR_TIMEOUT,
  );

  it(
    vectorTestName(layer1Vector(21)),
    () =>
      deniedVector({
        row: layer1Vector(21),
        fixture: "pretooluse-str_replace.json",
        changes: (root) => ({
          tool_input: {
            path: abs(root, "trickortest.manifest.json"),
            oldStr: '"schemaVersion": 1',
            newStr: '"schemaVersion": 1 ',
            replace_all: false,
          },
        }),
        text: ownFileDenial("trickortest.manifest.json"),
        tool: "str_replace",
        path: "trickortest.manifest.json",
      }),
    VECTOR_TIMEOUT,
  );

  it(
    vectorTestName(layer1Vector(24)),
    () =>
      deniedVector({
        row: layer1Vector(24),
        fixture: "pretooluse-fs_write-in-sub-agent.json",
        changes: (root) => ({ tool_input: { path: abs(root, A), text: C1 } }),
        text: lockedFileDenial(A),
        tool: "fs_write",
        path: A,
      }),
    VECTOR_TIMEOUT,
  );
});
