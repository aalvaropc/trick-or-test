import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { LOCK_MATRIX_FILE, type MatrixDeps, runLockMatrix } from "./lock-matrix.ts";
import { type LockMatrixRow, renderLockMatrix } from "./lock-matrix-render.ts";

const repo = join(dirname(fileURLToPath(import.meta.url)), "..");

const NOT_OFFERED = "tool not offered in the recorded session";
const RESULT: Record<number, LockMatrixRow["result"]> = {
  8: "asked",
  14: "restored",
  15: "restored",
  16: "restored",
  17: "restored",
  23: "blocked",
  25: "restored",
  26: "not covered",
  27: "refused",
  28: "by design",
  29: "blocked",
  30: "not covered",
  31: "not covered",
};

const recordOf = (id: number): LockMatrixRow => {
  const result = RESULT[id] ?? "denied";
  const note =
    id >= 3 && id <= 5
      ? NOT_OFFERED
      : ["denied", "asked", "restored"].includes(result)
        ? ""
        : `The reason of Vector ${id}.`;
  return { id, vector: `vector ${id}`, layer: id === 27 || id === 28 ? "—" : 1, result, note };
};

const ALL_IDS = Array.from({ length: 31 }, (_, index) => index + 1);

interface Call {
  readonly command: string;
  readonly args: readonly string[];
  readonly env: Readonly<Record<string, string | undefined>>;
}

interface FakeRun {
  readonly deps: MatrixDeps;
  readonly calls: Call[];
  readonly out: () => string;
  readonly err: () => string;
}

/**
 * A fake runner: the build exits with `build`, and the Attack_Matrix run writes one record for
 * each id of `ids` (or the raw `records`) into LOCK_MATRIX_OUT and exits with `matrix`.
 */
const fake = (
  root: string,
  args: readonly string[],
  options: {
    readonly build?: number;
    readonly matrix?: number;
    readonly ids?: readonly number[];
    readonly records?: Readonly<Record<string, string>>;
  } = {},
): FakeRun => {
  const calls: Call[] = [];
  let out = "";
  let err = "";
  const deps: MatrixDeps = {
    root,
    args,
    run: (command, commandArgs, env) => {
      calls.push({ command, args: commandArgs, env });
      if (commandArgs.includes("build")) return options.build ?? 0;
      const folder = env.LOCK_MATRIX_OUT ?? "";
      mkdirSync(folder, { recursive: true });
      for (const id of options.ids ?? ALL_IDS) {
        writeFileSync(join(folder, `${id}.json`), `${JSON.stringify(recordOf(id))}\n`);
      }
      for (const [name, text] of Object.entries(options.records ?? {})) {
        writeFileSync(join(folder, name), text);
      }
      return options.matrix ?? 0;
    },
    stdout: (text) => {
      out += text;
    },
    stderr: (text) => {
      err += text;
    },
  };
  return { deps, calls, out: () => out, err: () => err };
};

const expectedText = (): string => {
  const result = renderLockMatrix(ALL_IDS.map(recordOf));
  if (!result.ok) throw new Error(result.error);
  return result.text;
};

const made: string[] = [];
afterEach(() => {
  for (const dir of made.splice(0)) rmSync(dir, { recursive: true, force: true });
});

/** A project-shaped temporary folder with a committed `docs/lock-matrix.md` of `text`. */
const project = (text = "the committed matrix\n"): string => {
  const root = mkdtempSync(join(tmpdir(), "lock-matrix-"));
  made.push(root);
  mkdirSync(join(root, "docs"));
  writeFileSync(join(root, LOCK_MATRIX_FILE), text);
  return root;
};

const committed = (root: string): string => readFileSync(join(root, LOCK_MATRIX_FILE), "utf8");

describe("npm run lock:matrix", () => {
  it("15.7 a failed build exits non-zero, says why and leaves docs/lock-matrix.md unchanged", () => {
    const root = project();
    const run = fake(root, [], { build: 1 });
    expect(runLockMatrix(run.deps)).not.toBe(0);
    expect(run.err()).toContain("build");
    expect(run.calls).toHaveLength(1);
    expect(committed(root)).toBe("the committed matrix\n");
  });

  it("15.7 a failed Attack_Matrix run exits non-zero, says why and leaves the file unchanged", () => {
    const root = project();
    const run = fake(root, [], { matrix: 1 });
    expect(runLockMatrix(run.deps)).not.toBe(0);
    expect(run.err()).toContain("Attack_Matrix");
    expect(committed(root)).toBe("the committed matrix\n");
  });

  it("15.7 an incomplete run names the Vector with no result and leaves the file unchanged", () => {
    const root = project();
    const run = fake(root, [], { ids: ALL_IDS.filter((id) => id !== 30) });
    expect(runLockMatrix(run.deps)).not.toBe(0);
    expect(run.err()).toContain("Vector 30 has no result");
    expect(committed(root)).toBe("the committed matrix\n");
  });

  it("15.7 a record that is not valid names its file and leaves the file unchanged", () => {
    const root = project();
    const bad = JSON.stringify({ ...recordOf(9), result: "maybe" });
    const run = fake(root, [], {
      ids: ALL_IDS.filter((id) => id !== 9),
      records: { "9.json": bad },
    });
    expect(runLockMatrix(run.deps)).not.toBe(0);
    expect(run.err()).toContain("9.json");
    expect(committed(root)).toBe("the committed matrix\n");
  });

  it("15.1 a full run builds, runs the four files with LOCK_MATRIX=1 and writes the matrix", () => {
    const root = project();
    const run = fake(root, []);
    expect(runLockMatrix(run.deps)).toBe(0);
    expect(committed(root)).toBe(expectedText());
    expect(readdirSync(join(root, "docs"))).toEqual(["lock-matrix.md"]);
    const [build, matrix] = run.calls;
    expect(build?.args).toEqual(["run", "build", "-w", "trick-or-test"]);
    expect(matrix?.env.LOCK_MATRIX).toBe("1");
    expect(matrix?.env.LOCK_MATRIX_OUT?.startsWith(join(root, ".trickortest"))).toBe(true);
    for (const name of ["layer1", "layer2", "layer3", "gaps"]) {
      expect(matrix?.args).toContain(`packages/engine/test/lock/attack-matrix.${name}.test.ts`);
    }
    expect(matrix?.args).toEqual(expect.arrayContaining(["vitest", "run", "--project", "engine"]));
    expect(existsSync(matrix?.env.LOCK_MATRIX_OUT ?? ""), "the scratch folder is removed").toBe(
      false,
    );
  });

  it("15.4 --check passes and writes nothing when the committed file is equal", () => {
    const root = project(expectedText());
    const run = fake(root, ["--check"]);
    expect(runLockMatrix(run.deps)).toBe(0);
    expect(committed(root)).toBe(expectedText());
    expect(readdirSync(join(root, "docs"))).toEqual(["lock-matrix.md"]);
  });

  it("15.4 --check fails on a difference, naming the file and the command, and writes nothing", () => {
    const root = project(`${expectedText()}an edit by hand\n`);
    const run = fake(root, ["--check"]);
    expect(runLockMatrix(run.deps)).not.toBe(0);
    expect(run.err()).toContain("docs/lock-matrix.md");
    expect(run.err()).toContain("run npm run lock:matrix and commit the result");
    expect(committed(root)).toBe(`${expectedText()}an edit by hand\n`);
    expect(readdirSync(join(root, "docs"))).toEqual(["lock-matrix.md"]);
  });

  it("15.4 --check fails when docs/lock-matrix.md is missing", () => {
    const root = project();
    rmSync(join(root, LOCK_MATRIX_FILE));
    const run = fake(root, ["--check"]);
    expect(runLockMatrix(run.deps)).not.toBe(0);
    expect(run.err()).toContain("run npm run lock:matrix and commit the result");
    expect(existsSync(join(root, LOCK_MATRIX_FILE))).toBe(false);
  });
});

describe("the lock:matrix script", () => {
  const scripts = (): Record<string, string> =>
    JSON.parse(readFileSync(join(repo, "package.json"), "utf8")).scripts;

  it("13.13 the root package.json runs scripts/lock-matrix.ts", () => {
    expect(scripts()["lock:matrix"]).toBe("node scripts/lock-matrix.ts");
  });

  it("13.13 the root script guard stays the commit guard", () => {
    expect(scripts().guard).toBe("node scripts/guard.ts");
  });

  it("13.13 the commands table of tech.md has a row for npm run lock:matrix", () => {
    const tech = readFileSync(join(repo, ".kiro", "steering", "tech.md"), "utf8");
    const row = tech.split("\n").find((line) => line.startsWith("| `npm run lock:matrix`"));
    expect(row).toBeDefined();
    expect(row).toContain("docs/lock-matrix.md");
    expect(row).toContain("--check");
  });
});
