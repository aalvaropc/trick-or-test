/**
 * Lock_Matrix generator (agent-guard Requirement 15).
 *
 * Usage: npm run lock:matrix            writes docs/lock-matrix.md
 *        npm run lock:matrix -- --check compares with docs/lock-matrix.md and writes nothing
 *
 * Builds the engine, runs the four Attack_Matrix files with LOCK_MATRIX=1 and LOCK_MATRIX_OUT
 * set to a scratch folder under .trickortest/, reads the 31 records the tests write, validates
 * them, renders the matrix, and writes docs/lock-matrix.md by temp file and rename only when
 * every step succeeded. On any failure it exits non-zero, says why and leaves the file alone.
 */
import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import {
  type LockMatrixRow,
  renderLockMatrix,
  VECTOR_COUNT,
  VECTOR_RESULTS,
} from "./lock-matrix-render.ts";

/** The generated file, relative to the repository root. */
export const LOCK_MATRIX_FILE = "docs/lock-matrix.md";
/** The scratch folder that receives the records, relative to the repository root. */
export const RECORDS_FOLDER = ".trickortest/lock-matrix-records";

/** The four files of the Attack_Matrix, relative to the repository root. */
export const ATTACK_MATRIX_FILES = ["layer1", "layer2", "layer3", "gaps"].map(
  (name) => `packages/engine/test/lock/attack-matrix.${name}.test.ts`,
);

export interface MatrixDeps {
  /** The repository root. */
  readonly root: string;
  /** The arguments after the script name: empty, or `--check`. */
  readonly args: readonly string[];
  /** Runs a program with no shell in the root and returns its exit code. */
  readonly run: (
    command: string,
    args: readonly string[],
    env: Readonly<Record<string, string | undefined>>,
  ) => number;
  readonly stdout: (text: string) => void;
  readonly stderr: (text: string) => void;
}

const recordSchema = z.strictObject({
  id: z.number().int().min(1).max(VECTOR_COUNT),
  vector: z.string().min(1),
  layer: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal("—")]),
  result: z.enum(VECTOR_RESULTS),
  note: z.string(),
});

type Records = { ok: true; rows: LockMatrixRow[] } | { ok: false; error: string };

/** Reads and validates every record file of the folder. */
const readRecords = (folder: string): Records => {
  if (!existsSync(folder)) return { ok: false, error: "the Attack_Matrix wrote no record" };
  const rows: LockMatrixRow[] = [];
  for (const name of readdirSync(folder).sort()) {
    let json: unknown;
    try {
      json = JSON.parse(readFileSync(join(folder, name), "utf8"));
    } catch {
      return { ok: false, error: `${name} is not valid JSON` };
    }
    const parsed = recordSchema.safeParse(json);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      return {
        ok: false,
        error: `${name}: ${issue?.path.join(".") ?? ""} ${issue?.message ?? "is not valid"}`,
      };
    }
    if (name !== `${parsed.data.id}.json`) {
      return { ok: false, error: `${name} holds the record of Vector ${parsed.data.id}` };
    }
    rows.push(parsed.data);
  }
  return { ok: true, rows };
};

/** The steps of `npm run lock:matrix`; returns the exit code. */
export const runLockMatrix = (deps: MatrixDeps): number => {
  const check = deps.args.includes("--check");
  const target = join(deps.root, LOCK_MATRIX_FILE);
  const records = join(deps.root, RECORDS_FOLDER);
  const fail = (why: string): number => {
    deps.stderr(`lock:matrix: ${why}. ${LOCK_MATRIX_FILE} was not changed.\n`);
    return 1;
  };
  rmSync(records, { recursive: true, force: true });
  try {
    if (deps.run("npm", ["run", "build", "-w", "trick-or-test"], process.env) !== 0) {
      return fail("the build of the engine failed");
    }
    const env = { ...process.env, LOCK_MATRIX: "1", LOCK_MATRIX_OUT: records };
    const args = ["vitest", "run", "--project", "engine", ...ATTACK_MATRIX_FILES];
    if (deps.run("npx", args, env) !== 0) {
      return fail("the Attack_Matrix did not run to completion");
    }
    const read = readRecords(records);
    if (!read.ok) return fail(read.error);
    const rendered = renderLockMatrix(read.rows);
    if (!rendered.ok) return fail(rendered.error);
    if (check) {
      const current = existsSync(target) ? readFileSync(target, "utf8") : undefined;
      if (current !== rendered.text) {
        deps.stderr(
          `lock:matrix: ${LOCK_MATRIX_FILE} differs from the Attack_Matrix: run npm run lock:matrix and commit the result.\n`,
        );
        return 1;
      }
      deps.stdout(`${LOCK_MATRIX_FILE} matches the Attack_Matrix.\n`);
      return 0;
    }
    mkdirSync(dirname(target), { recursive: true });
    const temporary = `${target}.tmp`;
    writeFileSync(temporary, rendered.text);
    renameSync(temporary, target);
    deps.stdout(`wrote ${LOCK_MATRIX_FILE}\n`);
    return 0;
  } finally {
    rmSync(records, { recursive: true, force: true });
  }
};

if (process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
  process.exitCode = runLockMatrix({
    root,
    args: process.argv.slice(2),
    run: (command, args, env) => {
      const result = spawnSync(command, [...args], { cwd: root, env, stdio: "inherit" });
      return result.status ?? 1;
    },
    stdout: (text) => {
      process.stdout.write(text);
    },
    stderr: (text) => {
      process.stderr.write(text);
    },
  });
}
