// What the Entry_Points share (agent-guard design, "Entry_Points, zod and the import-graph test"):
// the dependencies that the thin file in src/hooks passes to `main`, the view of the protected
// paths, and the writes that a hook makes under the Lock_File.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { LockConfig } from "../../report/lock-config.js";
import type { LockLogAction, LockLogLine } from "../../report/lock-log.js";
import { manifestSchema } from "../../report/lock-manifest.js";
import type { LockPackageJson } from "../core/decide-write.js";
import { isTestScriptKey, MANIFEST_PATH, testScriptKey } from "../core/lock-paths.js";
import { denialText, noticeText } from "../core/notice.js";
import type { PathView } from "../core/path-category.js";
import { joinPath } from "../core/posix-path.js";
import type { Clock } from "./clock.js";
import { describeError, readJsonFile, readLockConfig } from "./fs-io.js";
import {
  DEFAULT_LOCK_TIMINGS,
  type LockFileTimings,
  lockFilePath,
  withLockFile,
} from "./lock-file.js";
import { appendLogLine, lockLogLine, logFailureLine } from "./log-io.js";
import { resolveLockRoot, resolvePath } from "./resolve-path.js";
import { readPendingNotice, writePendingNotice } from "./state-io.js";

/** What `main` of an Entry_Point gets from its thin file in src/hooks, or from a test. */
export interface EntryDeps {
  /** The bytes of STDIN, read to the end. */
  readonly stdin: Uint8Array;
  /** The working directory of the hook process: Kiro runs hooks in the project root (Fact 9). */
  readonly lockRoot: string;
  readonly env: Readonly<Record<string, string | undefined>>;
  readonly clock: Clock;
  /** Writes to STDOUT. */
  readonly stdout: (text: string) => void;
  /** Writes to STDERR. */
  readonly stderr: (text: string) => void;
  /** The Lock_File timings; the defaults of Requirement 12.11 when absent. */
  readonly timings?: LockFileTimings;
}

/** Runs one hook event and returns the exit code. It never throws (Requirement 11.7). */
export type EntryMain = (deps: EntryDeps) => Promise<number>;

const timingsOf = (deps: EntryDeps): LockFileTimings => deps.timings ?? DEFAULT_LOCK_TIMINGS;

/** The fields of a Lock_Log line that a hook chooses; the time comes from the clock of `deps`. */
export interface LineFields {
  readonly sessionId: string;
  readonly layer: number;
  readonly tool: string | null;
  readonly path: string | null;
  readonly action: LockLogAction;
  readonly reason: string;
}

export const lineFor = (deps: EntryDeps, fields: LineFields): LockLogLine =>
  lockLogLine({ time: deps.clock(), ...fields });

/**
 * Appends one line under the Lock_File. When the Lock_File cannot be taken, or the append fails,
 * one line goes to STDERR and the hook goes on with its decision (Requirement 10.6, 12.12).
 */
export const recordLine = async (deps: EntryDeps, root: string, line: LockLogLine) => {
  const held = await withLockFile(
    lockFilePath(root),
    () => appendLogLine(root, line),
    timingsOf(deps),
  );
  if (!held.ok) deps.stderr(`${held.message}\n`);
  else if (!held.value.ok) deps.stderr(logFailureLine(held.value.error));
};

/**
 * A denial of a PreToolUse hook: the message on STDERR, followed by the Pending_Notice when one
 * exists, which is cleared so that it is delivered once (Requirement 7.1, 7.5, 7.8); one `denied`
 * line; exit code 2. Without the Lock_File the denial still applies and its writes are skipped.
 */
export const deny = async (
  deps: EntryDeps,
  root: string,
  message: string,
  line: LockLogLine,
): Promise<number> => {
  const held = await withLockFile(
    lockFilePath(root),
    () => {
      const pending = readPendingNotice(root);
      let notice: string | undefined;
      if (pending.kind === "ok" && pending.value.length > 0) {
        if (writePendingNotice(root, []).ok) notice = noticeText(pending.value);
      }
      return { notice, logged: appendLogLine(root, line) };
    },
    timingsOf(deps),
  );
  if (!held.ok) {
    deps.stderr(`${message}\n${held.message}\n`);
    return 2;
  }
  deps.stderr(`${denialText(message, held.value.notice)}\n`);
  if (!held.value.logged.ok) deps.stderr(logFailureLine(held.value.logged.error));
  return 2;
};

/** The Launcher, an Own_File that no fixed path rule names (design, "Path categories"). */
const LAUNCHER = fileURLToPath(new URL("../../../launcher/lock-launch.mjs", import.meta.url));

const readText = (path: string): string | undefined => {
  try {
    return readFileSync(path, "utf8");
  } catch {
    return undefined;
  }
};

/** The paths that Layers 1 and 2 protect, resolved through symbolic links, as plain data. */
export interface ProtectedView {
  readonly view: PathView;
  readonly packageJsons: readonly LockPackageJson[];
}

/**
 * Builds the view from the Manifest (the listed files are `locked`), the Launcher (`own`) and the
 * package.json of each Lock_Project with the Manifest hash of its `scripts.test` (Requirement 3.5).
 */
export const loadProtectedView = (root: string, config: LockConfig): ProtectedView => {
  const read = readJsonFile(joinPath(root, MANIFEST_PATH), MANIFEST_PATH, manifestSchema);
  const entries: Readonly<Record<string, string>> = read.kind === "ok" ? read.value.entries : {};
  const resolved = (path: string): string | undefined => {
    const result = resolvePath(path, root);
    return result.ok ? result.path : undefined;
  };
  const locked = new Set<string>();
  for (const key of Object.keys(entries)) {
    const path = isTestScriptKey(key) ? undefined : resolved(key);
    if (path !== undefined) locked.add(path);
  }
  const ownFiles = new Set<string>();
  const launcher = resolved(LAUNCHER);
  if (launcher !== undefined) ownFiles.add(launcher);
  const packageJsons = config.projects.flatMap((project): LockPackageJson[] => {
    const path = resolved(`${project.path}/package.json`);
    if (path === undefined) return [];
    return [{ path, content: readText(path), manifestHash: entries[testScriptKey(project.path)] }];
  });
  return { view: { lockRoot: root, locked, ownFiles }, packageJsons };
};

/**
 * Wraps the body of a hook so that no error escapes `main` (Requirement 11.7). The Lock fails open
 * for a fault of its own: the call is allowed, and the fault is logged as `event-not-understood`
 * when a Lock_Config exists.
 */
export const failOpen =
  (layer: number, body: EntryMain): EntryMain =>
  async (deps) => {
    try {
      return await body(deps);
    } catch (error) {
      try {
        const root = resolveLockRoot(deps.lockRoot);
        if (readLockConfig(root).kind !== "missing") {
          const line = lineFor(deps, {
            sessionId: "",
            layer,
            tool: null,
            path: null,
            action: "event-not-understood",
            reason: `the hook failed: ${describeError(error)}`,
          });
          await recordLine(deps, root, line);
        }
      } catch {
        // Nothing more can be recorded.
      }
      return 0;
    }
  };
