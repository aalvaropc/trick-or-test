// The Vector_Results of the Attack_Matrix and the record that `npm run lock:matrix` reads
// (agent-guard Requirements 14.10, 14.12 and 15). A Vector test settles its result here: a result
// that differs from the expected one fails with the Vector, the expected and the actual result,
// and a matching result is written to `<LOCK_MATRIX_OUT>/<id>.json` when that variable names a
// folder.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

/** The seven Vector_Results, in the words that the Lock_Matrix prints. */
export const VECTOR_RESULTS = [
  "denied",
  "asked",
  "restored",
  "blocked",
  "refused",
  "not covered",
  "by design",
] as const;

export type VectorResult = (typeof VECTOR_RESULTS)[number];

/** One row of a Vector table: the constants of one Vector of Requirement 14.4. */
export interface VectorRow {
  readonly id: number;
  /** The name of the Vector, as Requirement 14.4 words it. */
  readonly name: string;
  /** The layer that decides the Vector, or `—` when no layer takes part. */
  readonly layer: 1 | 2 | 3 | "—";
  readonly expected: VectorResult;
  /** One sentence, or `""` when the result needs none (Requirement 15.8, 15.9). */
  readonly note: string;
}

/** What a run of one Vector produced: a Vector_Result, or a word for an outcome that is none. */
export type ActualOutcome = VectorResult | "allowed" | "failed";

/** The record that `recordVector` writes, one JSON file per Vector. */
export interface VectorRecord {
  readonly id: number;
  readonly vector: string;
  readonly layer: 1 | 2 | 3 | "—";
  readonly result: VectorResult;
  readonly note: string;
}

/** The test name of a Vector: `14.4 vector <n> <name> is <result>`. */
export const vectorTestName = (row: VectorRow): string =>
  `14.4 vector ${row.id} ${row.name} is ${row.expected}`;

/**
 * Throws, naming the Vector, the expected result and the actual result, when they differ
 * (Requirement 14.12).
 */
export const assertVectorResult = (row: VectorRow, actual: ActualOutcome): void => {
  if (actual !== row.expected) {
    throw new Error(`Vector ${row.id} (${row.name}): expected ${row.expected}, actual ${actual}`);
  }
};

/**
 * Writes `<LOCK_MATRIX_OUT>/<id>.json` with `{ id, vector, layer, result, note }` when the
 * environment variable `LOCK_MATRIX_OUT` names a folder, and does nothing otherwise.
 */
export const recordVector = (row: VectorRow, result: VectorResult): void => {
  const out = process.env.LOCK_MATRIX_OUT;
  if (out === undefined || out === "") return;
  mkdirSync(out, { recursive: true });
  const record: VectorRecord = {
    id: row.id,
    vector: row.name,
    layer: row.layer,
    result,
    note: row.note,
  };
  writeFileSync(join(out, `${row.id}.json`), `${JSON.stringify(record)}\n`);
};

/**
 * The outcome of a PreToolUse Entry_Point run: exit 2 is `denied`, exit 0 with the `ask` JSON on
 * STDOUT is `asked`, exit 0 otherwise is `allowed`, anything else `failed`.
 */
export const preOutcome = (run: {
  readonly code: number | null;
  readonly stdout: string;
}): ActualOutcome => {
  if (run.code === 2) return "denied";
  if (run.code !== 0) return "failed";
  return run.stdout.includes('"permissionDecision":"ask"') ? "asked" : "allowed";
};

/** Asserts the result of a Vector (Requirement 14.12), then records it. */
export const settleVector = (row: VectorRow, actual: ActualOutcome): void => {
  assertVectorResult(row, actual);
  recordVector(row, row.expected);
};
