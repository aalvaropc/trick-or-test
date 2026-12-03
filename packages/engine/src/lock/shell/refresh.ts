// The Refresh_Command (agent-guard Requirement 2.3 to 2.8, 2.14, 2.15, design "Refresh_Command").
// Only a person runs it, in a terminal: it refuses in an agent's shell and without a terminal
// before it reads or writes anything, shows the changes, asks for the word `lock`, and then
// writes the Store, the Manifest and the Manifest_Copy under the Lock_File. `runRefresh` takes
// plain values, so the tests reach every path without a pseudo-terminal.
import { randomBytes } from "node:crypto";
import { lstatSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { type Manifest, manifestSchema } from "../../report/lock-manifest.js";
import { buildClosure, type ProjectClosureInput } from "../core/closure.js";
import {
  BLOCKED_PATH,
  isTestScriptKey,
  LOCK_CONFIG_PATH,
  LOCK_FOLDER,
  LOCKED_FOLDER,
  MANIFEST_COPY_PATH,
  MANIFEST_PATH,
  PENDING_NOTICE_PATH,
  STORE_FOLDER,
  testScriptKey,
} from "../core/lock-paths.js";
import {
  REFRESH_PROMPT,
  REFRESH_REFUSED_AGENT_SHELL,
  REFRESH_REFUSED_NO_TERMINAL,
} from "../core/messages.js";
import { joinPath, normalizePath } from "../core/posix-path.js";
import { planRefresh } from "../core/refresh-plan.js";
import { err, ok, type Result } from "../core/result.js";
import {
  describeError,
  isAbsent,
  listRegularFiles,
  readJsonFile,
  readLockConfig,
  removeFile,
  sha256Hex,
  writeFileAtomic,
} from "./fs-io.js";
import {
  DEFAULT_LOCK_TIMINGS,
  type LockFileTimings,
  lockFilePath,
  withLockFile,
} from "./lock-file.js";
import { resolveLockRoot } from "./resolve-path.js";

export interface RefreshDeps {
  /** The working directory of the command, which `npm run` sets to the repository root. */
  readonly lockRoot: string;
  /** The whole environment of the command. */
  readonly env: Readonly<Record<string, string | undefined>>;
  readonly stdinIsTTY: boolean;
  readonly stdoutIsTTY: boolean;
  /** Reads one line typed by the person, or `undefined` at the end of STDIN. */
  readonly readLine: () => Promise<string | undefined>;
  /** Writes to STDOUT: the changes, the prompt and the result. */
  readonly write: (text: string) => void;
  /** Writes to STDERR: the refusals and the error messages. */
  readonly writeError: (text: string) => void;
  readonly timings?: LockFileTimings;
}

/** The variables that mark an Agent_Shell, checked as keys, so an empty value counts (2.5). */
const AGENT_VARIABLES = ["KIRO_SESSION_ID", "AI_AGENT"];
/** Folders that are never part of a project's own files. */
const NOT_PROJECT_FILES: ReadonlySet<string> = new Set(["node_modules", ".git", ".trickortest"]);

const files = (n: number): string => `${n} file${n === 1 ? "" : "s"}`;

interface ClosureRead {
  readonly hashes: ReadonlyMap<string, string>;
  /** The bytes of each hash, as read: the Store gets exactly what was hashed. */
  readonly contents: ReadonlyMap<string, Uint8Array>;
}

/** The `scripts.test` value of a package.json; a missing file has none (1.14). */
const testScriptOf = (path: string): Result<string | undefined> => {
  let text: string;
  try {
    text = readFileSync(path, "utf8");
  } catch (error) {
    return isAbsent(error) ? ok(undefined) : err(describeError(error));
  }
  try {
    const json: unknown = JSON.parse(text);
    const scripts = (json as { scripts?: unknown } | null)?.scripts;
    const value = (scripts as { test?: unknown } | null | undefined)?.test;
    return ok(typeof value === "string" ? value : undefined);
  } catch {
    return err("not valid JSON");
  }
};

const isRegularFile = (path: string): boolean => {
  try {
    return lstatSync(path).isFile();
  } catch {
    return false;
  }
};

/**
 * Step 3: the Closure of every Lock_Project and the hash of each member (Requirement 2.3). With
 * no Lock_Config there is no project and no Lock_Config to hold, so the Closure holds only the
 * files of `.kiro/hooks/`, and with none of those it is empty (2.15).
 */
const readClosure = (root: string): Result<ClosureRead> => {
  const config = readLockConfig(root);
  if (config.kind === "not-understood") return err(config.message);
  const projects = config.kind === "ok" ? config.config.projects : [];
  const values = new Map<string, string>();
  const inputs: ProjectClosureInput[] = [];
  for (const project of projects) {
    const packageJson = normalizePath(`${project.path}/package.json`);
    const script = testScriptOf(joinPath(root, packageJson));
    if (!script.ok) return err(`cannot read ${packageJson} (${script.error})`);
    if (script.value !== undefined) values.set(testScriptKey(project.path), script.value);
    const testFolderEntries = new Map<string, readonly string[]>();
    for (const folder of project.testFolders) {
      const key = normalizePath(`${project.path}/${folder}`);
      testFolderEntries.set(key, listRegularFiles(root, key, NOT_PROJECT_FILES));
    }
    inputs.push({
      project,
      testFolderEntries,
      projectFiles: listRegularFiles(root, project.path, NOT_PROJECT_FILES),
      extraFiles: project.files.filter((file) => isRegularFile(joinPath(root, file))),
      packageJsonTestScript: script.value,
    });
  }
  let closure = buildClosure({
    lockRoot: root,
    projects: inputs,
    lockedFolderFiles: listRegularFiles(root, LOCKED_FOLDER),
  });
  if (config.kind === "missing") closure = closure.filter((path) => path !== LOCK_CONFIG_PATH);

  const hashes = new Map<string, string>();
  const contents = new Map<string, Uint8Array>();
  for (const member of closure) {
    let bytes: Uint8Array;
    if (isTestScriptKey(member)) {
      bytes = Buffer.from(values.get(member) ?? "", "utf8");
    } else {
      try {
        if (!lstatSync(joinPath(root, member)).isFile()) {
          return err(`cannot read ${member} (it is not a regular file)`);
        }
        bytes = readFileSync(joinPath(root, member));
      } catch (error) {
        return err(`cannot read ${member} (${describeError(error)})`);
      }
    }
    const hash = sha256Hex(bytes);
    hashes.set(member, hash);
    contents.set(hash, bytes);
  }
  return ok({ hashes, contents });
};

const readManifestAt = (root: string, path: string): Manifest | undefined => {
  const read = readJsonFile(join(root, path), path, manifestSchema);
  return read.kind === "ok" ? read.value : undefined;
};

const readBytes = (path: string): Uint8Array | undefined => {
  try {
    return readFileSync(path);
  } catch {
    return undefined;
  }
};

const storeHolds = (path: string, hash: string): boolean => {
  const bytes = readBytes(path);
  return bytes !== undefined && sha256Hex(bytes) === hash;
};

/**
 * Step 7, under the Lock_File: (a) the Store, which only grows; (b) the Manifest and its copy to
 * temporary files; (c) the two renames, putting the Manifest back when the second one fails;
 * (d) only then the end of the Blocked_State and of the Pending_Notice (2.3, 2.8, 6.5).
 */
const writeAll = (
  root: string,
  manifest: Manifest,
  contents: ReadonlyMap<string, Uint8Array>,
  previous: Uint8Array | undefined,
): Result<void> => {
  for (const [hash, bytes] of contents) {
    const path = join(root, STORE_FOLDER, hash);
    if (storeHolds(path, hash)) continue;
    const written = writeFileAtomic(path, bytes);
    if (!written.ok) return err(`cannot write ${STORE_FOLDER}/${hash} (${written.error})`);
  }
  const text = `${JSON.stringify(manifest, null, 2)}\n`;
  const suffix = `${process.pid}-${randomBytes(6).toString("hex")}.tmp`;
  const manifestPath = join(root, MANIFEST_PATH);
  const copyPath = join(root, MANIFEST_COPY_PATH);
  const manifestTemp = `${manifestPath}.${suffix}`;
  const copyTemp = `${copyPath}.${suffix}`;
  const cleanUp = (): void => {
    rmSync(manifestTemp, { force: true });
    rmSync(copyTemp, { force: true });
  };
  const step = (path: string, run: () => void): Result<void> => {
    try {
      run();
      return ok(undefined);
    } catch (error) {
      cleanUp();
      return err(`cannot write ${path} (${describeError(error)})`);
    }
  };
  const steps = [
    () => step(MANIFEST_PATH, () => writeFileSync(manifestTemp, text, { flush: true })),
    () =>
      step(MANIFEST_COPY_PATH, () => {
        mkdirSync(join(root, LOCK_FOLDER), { recursive: true });
        writeFileSync(copyTemp, text, { flush: true });
      }),
    () => step(MANIFEST_PATH, () => renameSync(manifestTemp, manifestPath)),
  ];
  for (const run of steps) {
    const result = run();
    if (!result.ok) return result;
  }
  try {
    renameSync(copyTemp, copyPath);
  } catch (error) {
    // The Manifest was renamed already: put back the bytes that were there before the run.
    const putBack =
      previous === undefined ? removeFile(manifestPath) : writeFileAtomic(manifestPath, previous);
    cleanUp();
    const note = putBack.ok ? "" : `, and ${MANIFEST_PATH} could not be put back`;
    return err(`cannot write ${MANIFEST_COPY_PATH} (${describeError(error)})${note}`);
  }
  removeFile(join(root, BLOCKED_PATH));
  removeFile(join(root, PENDING_NOTICE_PATH));
  return ok(undefined);
};

/** Runs the Refresh_Command and returns its exit code, 0 or 1 (Requirement 12.6). */
export const runRefresh = async (deps: RefreshDeps): Promise<number> => {
  // 1. The environment: an agent's shell is refused before anything is read (2.5).
  if (AGENT_VARIABLES.some((name) => Object.hasOwn(deps.env, name))) {
    deps.writeError(`${REFRESH_REFUSED_AGENT_SHELL}\n`);
    return 1;
  }
  // 2. The terminal: both streams must be terminals (2.6).
  if (!deps.stdinIsTTY || !deps.stdoutIsTTY) {
    deps.writeError(`${REFRESH_REFUSED_NO_TERMINAL}\n`);
    return 1;
  }
  const root = resolveLockRoot(deps.lockRoot);

  // 3. Read the Closure and the earlier manifests.
  const read = readClosure(root);
  if (!read.ok) {
    deps.writeError(`Refresh failed: ${read.error}. Nothing was written.\n`);
    return 1;
  }
  const copy = readManifestAt(root, MANIFEST_COPY_PATH);
  const manifest = readManifestAt(root, MANIFEST_PATH);
  const previous = readBytes(join(root, MANIFEST_PATH));
  const plan = planRefresh({ hashes: read.value.hashes, copy, manifest });
  const count = Object.keys(plan.manifest.entries).length;

  // 4. Show the changes before the question (2.4).
  const header =
    copy !== undefined
      ? "Changes against the manifest that a person accepted last:"
      : manifest !== undefined
        ? `Changes against ${MANIFEST_PATH}:`
        : "No earlier manifest: every path is added.";
  const lines = [
    header,
    ...plan.added.map((path) => `+ ${path}`),
    ...plan.changed.map((path) => `~ ${path}`),
    ...plan.removed.map((path) => `- ${path}`),
    `The new manifest holds ${files(count)}.`,
  ];
  deps.write(`${lines.join("\n")}\n`);

  // 5. Ask for the exact word (2.7).
  deps.write(`${REFRESH_PROMPT}\n`);
  const answer = await deps.readLine();
  if (answer?.replace(/\r$/, "") !== "lock") {
    deps.write("Nothing was written.\n");
    return 1;
  }

  // 6 and 7. Write under the Lock_File, so no hook restores a file while the writes happen.
  const held = await withLockFile(
    lockFilePath(root),
    () => writeAll(root, plan.manifest, read.value.contents, previous),
    deps.timings ?? DEFAULT_LOCK_TIMINGS,
  );
  if (!held.ok) {
    deps.writeError(`${held.message} Nothing was written.\n`);
    return 1;
  }
  if (!held.value.ok) {
    deps.writeError(`Refresh failed: ${held.value.error}. The previous manifest is kept.\n`);
    return 1;
  }

  // 8. Report.
  deps.write(`Wrote ${MANIFEST_PATH} with ${files(count)}.\n`);
  return 0;
};
