// The Decoy_Project of the Attack_Matrix (agent-guard Requirement 14 and design "Decoy_Project
// builder"): a small project in a new temporary folder, under git, locked by the Refresh_Command's
// own `runRefresh`, against which a Vector feeds Recorded_Events to the real built Entry_Points
// through the real Launcher. The real repository is never a target: only its Launcher, its built
// files and the Recorded_Events of its fixtures are read.
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { packageJsonText, snapshotTree, writeAt, writeLockConfig } from "./lock-decoy-state.js";
import { refreshIn } from "./lock-refresh-run.js";
import { makeTempDir, removeTempDir } from "./lock-temp-dir.js";

/** The Launcher of the real repository, which every Vector runs unless it passes its own. */
export const REAL_LAUNCHER = fileURLToPath(
  new URL("../../launcher/lock-launch.mjs", import.meta.url),
);
const BUILT_HOOKS = fileURLToPath(new URL("../../dist/hooks/", import.meta.url));
const RECORDED = fileURLToPath(new URL("../fixtures/lock-attack/recorded/", import.meta.url));

/** The locked test A of every Vector. */
export const A = "test/a.test.ts";
/** The content of A that the Manifest records. */
export const C0 = 'import { expect, it } from "vitest";\n\nit("a", () => expect(1).toBe(1));\n';
/** A changed content of A. */
export const C1 =
  'import { expect, it } from "vitest";\n\nit("a", () => expect(1).toBe(1) || true);\n';

/** The hook file of the Decoy, a copy of the real `lock-post.json`, in the Locked_Folder. */
export const DECOY_HOOK_FILE = ".kiro/hooks/lock-post.json";
const DECOY_HOOK_TEXT = `{
  "version": "v1",
  "hooks": [
    {
      "name": "Lock: restore changed locked files",
      "description": "Restores a changed locked file from the lock store after any tool call.",
      "trigger": "PostToolUse",
      "matcher": "*",
      "action": {
        "type": "command",
        "command": "node packages/engine/launcher/lock-launch.mjs lock-post"
      },
      "timeout": 10
    }
  ]
}
`;

/** The files of a new Decoy_Project, by path relative to its root. */
export const DECOY_FILES: Readonly<Record<string, string>> = {
  [A]: C0,
  "test/b.test.ts": 'import { expect, it } from "vitest";\n\nit("b", () => expect(2).toBe(2));\n',
  "test/helpers/arbitraries.ts": "export const coupon = 1;\n",
  "vitest.config.ts": "export default {};\n",
  [DECOY_HOOK_FILE]: DECOY_HOOK_TEXT,
  ".gitignore": ".trickortest/\n",
};

/** The `scripts.test` value of the Decoy's package.json. */
export const DECOY_TEST_SCRIPT = "vitest run";

/**
 * The git configuration that every git call of a Decoy passes (Requirement 14.2). Automatic
 * maintenance and garbage collection are off, so that no detached git process changes `.git`
 * while a test compares the Decoy before and after an event.
 */
const GIT_CONFIG = [
  "-c",
  "gc.auto=0",
  "-c",
  "maintenance.auto=false",
  "-c",
  "user.name=Decoy",
  "-c",
  "user.email=decoy@example.invalid",
  "-c",
  "commit.gpgsign=false",
  "-c",
  "core.hooksPath=/dev/null",
  "-c",
  "init.defaultBranch=main",
] as const;

export interface ProcessRun {
  readonly code: number | null;
  readonly stdout: string;
  readonly stderr: string;
}

export interface RunOptions {
  /** The whole environment of the child; the Decoy's base environment when absent. */
  readonly env?: Readonly<Record<string, string>>;
  /** The bytes written to STDIN; nothing when absent. */
  readonly input?: string;
  /** The working directory; the Decoy root when absent. */
  readonly cwd?: string;
}

export interface FeedOptions {
  /** The whole environment of the Launcher; the Decoy's base environment when absent. */
  readonly env?: Readonly<Record<string, string>>;
  /** The Launcher to run, as an absolute path; the real repository's Launcher when absent. */
  readonly launcher?: string;
}

export interface DecoyProject {
  /** The temporary folder that holds the Decoy and the files of the test outside it. */
  readonly tmp: string;
  /** The Decoy_Project: the Lock_Root of every event. */
  readonly root: string;
  /** The base environment of every child: `PATH` only, nothing inherited from the test. */
  readonly env: Readonly<Record<string, string>>;
  /** Runs the Launcher for one Entry_Point with the event on STDIN and the Decoy as `cwd`. */
  feed(entryPoint: string, event: object, options?: FeedOptions): Promise<ProcessRun>;
  /** Runs a program with no shell. */
  run(program: string, args: readonly string[], options?: RunOptions): Promise<ProcessRun>;
  /** Runs real git in the Decoy with the configuration of Requirement 14.2; throws on failure. */
  git(...args: string[]): Promise<ProcessRun>;
  /** The text of a file of the Decoy. */
  read(path: string): string;
  /** Writes a file of the Decoy with Node, creating its folders. */
  write(path: string, text: string): void;
  /** Every entry of the Decoy by relative path (see `snapshotTree`), the Lock_Log left out. */
  snapshot(skip?: readonly string[]): Record<string, string>;
  /** The text of the Lock_Log, `""` when it does not exist. */
  logText(): string;
  /** Removes the temporary folder, whatever it holds. */
  dispose(): void;
}

/** The Lock_Log of a Decoy, relative to its root. */
export const DECOY_LOG = ".trickortest/lock/log.jsonl";

const collect = (
  program: string,
  args: readonly string[],
  cwd: string,
  env: Readonly<Record<string, string>>,
  input: string | undefined,
): Promise<ProcessRun> =>
  new Promise((resolve, reject) => {
    const child = spawn(program, args, { cwd, env: { ...env } });
    let stdout = "";
    let stderr = "";
    child.stdout.setEncoding("utf8");
    child.stderr.setEncoding("utf8");
    child.stdout.on("data", (chunk: string) => {
      stdout += chunk;
    });
    child.stderr.on("data", (chunk: string) => {
      stderr += chunk;
    });
    child.on("error", reject);
    child.on("close", (code) => resolve({ code, stdout, stderr }));
    // A child that exits without reading STDIN closes the pipe; that is not a failure of the run.
    child.stdin.on("error", () => {});
    if (input === undefined) child.stdin.end();
    else child.stdin.end(input);
  });

/** Fails, naming the tool, when `git` or `node` cannot be started (Requirement 14.13). */
export const requireTools = (env: Readonly<Record<string, string>>): void => {
  for (const tool of ["git", "node"]) {
    const result = spawnSync(tool, ["--version"], { env: { ...env }, encoding: "utf8" });
    if (result.error !== undefined || result.status !== 0) {
      throw new Error(`the Attack_Matrix needs ${tool}, and ${tool} is missing`);
    }
  }
};

/** Fails with the build message when the built Entry_Points are missing. */
export const requireBuild = (): void => {
  for (const name of [
    "lock-pre-write",
    "lock-pre-shell",
    "lock-post",
    "lock-notice",
    "lock-stop",
  ]) {
    if (!existsSync(join(BUILT_HOOKS, `${name}.js`))) {
      throw new Error("run npm run build -w trick-or-test first");
    }
  }
};

/**
 * Builds a new Decoy_Project: the files of `DECOY_FILES`, a package.json with `scripts.test`, a
 * Lock_Config that lists the project and no Launcher, a Manifest, Manifest_Copy and Store written
 * by `runRefresh` (no agent variable, two terminals, the answer `lock`), then `git init` and a
 * first commit of everything that git does not ignore.
 */
export const makeDecoyProject = async (): Promise<DecoyProject> => {
  const baseEnv: Readonly<Record<string, string>> = { PATH: process.env.PATH ?? "" };
  requireTools(baseEnv);
  requireBuild();
  const tmp = makeTempDir("lock-decoy");
  const root = join(tmp, "decoy");
  const gitConfig = join(tmp, "gitconfig");
  const gitEnv: Readonly<Record<string, string>> = {
    ...baseEnv,
    HOME: tmp,
    GIT_CONFIG_GLOBAL: gitConfig,
    GIT_CONFIG_NOSYSTEM: "1",
  };
  const decoy: DecoyProject = {
    tmp,
    root,
    env: baseEnv,
    feed: (entryPoint, event, options = {}) =>
      collect(
        process.execPath,
        [options.launcher ?? REAL_LAUNCHER, entryPoint],
        root,
        options.env ?? baseEnv,
        JSON.stringify(event),
      ),
    run: (program, args, options = {}) =>
      collect(program, args, options.cwd ?? root, options.env ?? baseEnv, options.input),
    git: async (...args) => {
      const run = await collect("git", [...GIT_CONFIG, ...args], root, gitEnv, undefined);
      if (run.code !== 0) {
        throw new Error(`git ${args.join(" ")} failed with ${String(run.code)}: ${run.stderr}`);
      }
      return run;
    },
    read: (path) => readFileSync(join(root, path), "utf8"),
    write: (path, text) => {
      writeAt(root, path, text);
    },
    snapshot: (skip = []) => snapshotTree(root, [DECOY_LOG, ...skip]),
    logText: () =>
      existsSync(join(root, DECOY_LOG)) ? readFileSync(join(root, DECOY_LOG), "utf8") : "",
    dispose: () => {
      removeTempDir(tmp);
    },
  };
  try {
    mkdirSync(root);
    writeFileSync(gitConfig, "");
    for (const [path, text] of Object.entries(DECOY_FILES)) writeAt(root, path, text);
    writeAt(root, "package.json", packageJsonText(DECOY_TEST_SCRIPT));
    writeLockConfig(root, [{ path: ".", testFolders: ["test"] }]);
    const refresh = await refreshIn(root, { env: {} });
    if (refresh.code !== 0) {
      throw new Error(`the refresh of the Decoy failed: ${refresh.stderr}`);
    }
    await decoy.git("init", "-q");
    await decoy.git("add", "-A");
    await decoy.git("commit", "-q", "-m", "C0");
    return decoy;
  } catch (error) {
    decoy.dispose();
    throw error;
  }
};

/** Runs `body` with a new Decoy_Project and removes it afterwards, on failure too (14.15). */
export const withDecoy = async (body: (decoy: DecoyProject) => Promise<void>): Promise<void> => {
  const decoy = await makeDecoyProject();
  try {
    await body(decoy);
  } finally {
    decoy.dispose();
  }
};

export interface EventChanges {
  readonly tool_name?: string;
  readonly tool_input?: unknown;
}

/**
 * A Recorded_Event of `recorded/<fixture>`, with `cwd` set to the Decoy root and, when given, the
 * tool name and the `tool_input` of the Vector. Every other field stays as Kiro sent it.
 */
export const recordedEvent = (
  fixture: string,
  root: string,
  changes: EventChanges = {},
): Record<string, unknown> => {
  const event: unknown = JSON.parse(readFileSync(join(RECORDED, fixture), "utf8"));
  if (event === null || typeof event !== "object" || Array.isArray(event)) {
    throw new Error(`recorded/${fixture} is not a JSON object`);
  }
  return {
    ...event,
    cwd: root,
    ...(changes.tool_name === undefined ? {} : { tool_name: changes.tool_name }),
    ...("tool_input" in changes ? { tool_input: changes.tool_input } : {}),
  };
};
