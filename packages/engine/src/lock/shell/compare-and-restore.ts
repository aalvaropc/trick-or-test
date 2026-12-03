// Layer 3: the one Compare_And_Restore function (agent-guard Requirement 5, design "One
// Compare_And_Restore function"). The decisions are the pure functions of lock/core; this module
// reads the files, carries out the plan and writes the results, all under the Lock_File.
import {
  cpSync,
  type Dirent,
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  readlinkSync,
  renameSync,
  rmSync,
} from "node:fs";
import { join } from "node:path";
import { type Manifest, manifestSchema } from "../../report/lock-manifest.js";
import {
  type BlockedRecord,
  deriveBlockedState,
  nextBlockedRecord,
} from "../core/blocked-state.js";
import {
  isTestScriptKey,
  LOCKED_FOLDER,
  MANIFEST_COPY_PATH,
  MANIFEST_PATH,
  packageJsonOfKey,
  QUARANTINE_FOLDER,
  REJECTED_FOLDER,
  STORE_FOLDER,
} from "../core/lock-paths.js";
import { classifyManifestPair, type FileFact, type ManifestRead } from "../core/manifest.js";
import { mergeNotice, type NoticeEntry } from "../core/notice.js";
import { joinPath, normalizePath } from "../core/posix-path.js";
import {
  firstStep,
  type RestoreStep,
  restorePlan,
  rewriteTestScript,
} from "../core/restore-plan.js";
import { err, ok, type Result } from "../core/result.js";
import type { Clock } from "./clock.js";
import {
  describeError,
  fileFact,
  isAbsent,
  type JsonFileRead,
  readJsonFile,
  sha256Hex,
  writeFileAtomic,
} from "./fs-io.js";
import {
  DEFAULT_LOCK_TIMINGS,
  type LockFileTimings,
  lockFilePath,
  withLockFile,
} from "./lock-file.js";
import { appendLogLine, lockLogLine } from "./log-io.js";
import {
  readBlocked,
  readPendingNotice,
  writeAdoptionPending,
  writeBlocked,
  writePendingNotice,
} from "./state-io.js";

export interface CompareContext {
  readonly lockRoot: string;
  /** The session of the event, for the Lock_Log lines; `""` when the event was not understood. */
  readonly sessionId: string;
  /** The tool of the event, for the Lock_Log lines; `null` when the event has none. */
  readonly tool: string | null;
  readonly clock: Clock;
}

export interface CompareOutcome {
  /** The cause when the run stopped after its first step (Requirement 5.16). */
  readonly stoppedBy: "manifest" | "no-manifest" | undefined;
  /** True when this run wrote the Manifest_Copy from the Manifest (fresh clone, 2.12). */
  readonly adopted: boolean;
  /** The restores of this run, as notice entries. */
  readonly restored: readonly NoticeEntry[];
  /** The paths that could not be restored in this run. */
  readonly notRestored: readonly string[];
  /** The Blocked_State after the run, as `blocked.json` holds it. */
  readonly blocked: BlockedRecord | undefined;
  /** The first failure to append a Lock_Log line, for the one STDERR line of the caller. */
  readonly logFailure: string | undefined;
}

export type CompareResult =
  | { readonly ok: true; readonly value: CompareOutcome }
  | { readonly ok: false; readonly reason: "timeout" | "error"; readonly message: string };

const NO_STORE = "the lock store has no valid copy of the manifest content";

const REASONS = {
  file: "the content differed from the manifest",
  nothing: "the file was missing",
  symlink: "a symbolic link stood in the place of the file",
  directory: "a directory stood in the place of the file",
  testScript: "scripts.test differed from the manifest",
  unlisted: "a file that the manifest does not list was in .kiro/hooks",
  adopted: "this clone had no copy of the manifest, so the copy was written from the manifest",
  manifest: "the manifest and its copy cannot be used together",
  noManifest: "there is no usable manifest",
} as const;

const toManifestRead = (read: JsonFileRead<Manifest>): ManifestRead => {
  if (read.kind === "ok") return { kind: "valid", manifest: read.value };
  return read.kind === "missing" ? { kind: "missing" } : { kind: "invalid" };
};

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const errorCode = (error: unknown): string | undefined =>
  (error as { readonly code?: string } | undefined)?.code;

const exists = (path: string): boolean => {
  try {
    lstatSync(path);
    return true;
  } catch {
    return false;
  }
};

/**
 * Runs Compare_And_Restore while the caller already holds the Lock_File. Every file of the lock
 * folder that it writes is a Lock_State file, the Lock_Log, the Store, the Rejected_Store, the
 * Quarantine or the Manifest_Copy; in the working tree it writes only Locked_Files (12.5).
 */
export const compareAndRestoreHeld = (context: CompareContext): CompareOutcome => {
  const root = context.lockRoot;
  const at = (path: string): string => joinPath(root, path);
  let logFailure: string | undefined;
  const log = (
    action: "restored" | "changed-not-restored" | "manifest-adopted",
    path: string,
    reason: string,
    rejected: string | null = null,
  ): void => {
    const line = lockLogLine({
      time: context.clock(),
      sessionId: context.sessionId,
      layer: 3,
      tool: context.tool,
      path,
      action,
      reason,
      rejected,
    });
    const result = appendLogLine(root, line);
    if (!result.ok && logFailure === undefined) logFailure = result.error;
  };

  const blockedRead = readBlocked(root);
  const previous = blockedRead.kind === "ok" ? blockedRead.value : undefined;
  const settle = (record: BlockedRecord | undefined): void => {
    const same = JSON.stringify(record) === JSON.stringify(previous);
    if (!same || blockedRead.kind === "invalid") writeBlocked(root, record);
  };

  // Step 1: the Manifest and its copy (Requirement 2.12).
  const manifestRead = toManifestRead(
    readJsonFile(at(MANIFEST_PATH), MANIFEST_PATH, manifestSchema),
  );
  const copyRead = toManifestRead(
    readJsonFile(at(MANIFEST_COPY_PATH), MANIFEST_COPY_PATH, manifestSchema),
  );
  const first = firstStep(classifyManifestPair(manifestRead, copyRead), previous);
  if (first.kind === "stop") {
    if (first.logChangedNotRestored) {
      const reason = first.cause === "manifest" ? REASONS.manifest : REASONS.noManifest;
      log("changed-not-restored", MANIFEST_PATH, reason);
    }
    const record = nextBlockedRecord(
      previous,
      deriveBlockedState({ manifestCause: first.cause, notRestored: [] }),
    );
    settle(record);
    return {
      stoppedBy: first.cause,
      adopted: false,
      restored: [],
      notRestored: [],
      blocked: record,
      logFailure,
    };
  }
  if (manifestRead.kind !== "valid") throw new Error("a usable first step needs a valid manifest");
  const manifest = manifestRead.manifest;

  let adopted = false;
  if (first.adopt) {
    try {
      const written = writeFileAtomic(at(MANIFEST_COPY_PATH), readFileSync(at(MANIFEST_PATH)));
      if (written.ok) {
        log("manifest-adopted", MANIFEST_PATH, REASONS.adopted);
        writeAdoptionPending(root);
        adopted = true;
      }
    } catch {
      // The Manifest went away since it was read: the next run classifies again.
    }
  }

  // Step 2: what is at every listed path, and the unlisted files of the Locked_Folder.
  const testScriptValues = new Map<string, string>();
  const facts = new Map<string, FileFact>();
  for (const key of Object.keys(manifest.entries)) {
    if (isTestScriptKey(key)) {
      const { fact, value } = testScriptFact(at(packageJsonOfKey(key)));
      facts.set(key, fact);
      if (value !== undefined) testScriptValues.set(key, value);
    } else {
      facts.set(key, fileFact(at(key)));
    }
  }
  const unlisted = new Map<string, FileFact>();
  for (const path of unlistedFiles(root, new Set(Object.keys(manifest.entries)))) {
    unlisted.set(path, fileFact(at(path)));
  }
  const storeFile = (hash: string): string => join(root, STORE_FOLDER, hash);
  const storeBytes = (hash: string): Buffer | undefined => {
    try {
      const bytes = readFileSync(storeFile(hash));
      return sha256Hex(bytes) === hash ? bytes : undefined;
    } catch {
      return undefined;
    }
  };
  const validStore = new Set(
    [...new Set(Object.values(manifest.entries))].filter((hash) => storeBytes(hash) !== undefined),
  );

  // Step 4 first: heal the Store from the files that equal the Manifest (5.9), so that a restore
  // in the same run can use what was healed. No log line and no notice.
  const heal = (step: Extract<RestoreStep, { kind: "store-write" }>): void => {
    const bytes = isTestScriptKey(step.path)
      ? testScriptValues.get(step.path)
      : readQuietly(at(step.path));
    if (bytes === undefined || sha256Hex(bytes) !== step.hash) return;
    if (writeFileAtomic(storeFile(step.hash), bytes).ok) validStore.add(step.hash);
  };
  for (const step of restorePlan({ manifest, facts, unlisted, validStore })) {
    if (step.kind === "store-write" && !validStore.has(step.hash)) heal(step);
  }

  // Step 3: every difference, in ascending path order.
  const restored: NoticeEntry[] = [];
  const notRestored: string[] = [];
  const failed = (path: string, reason: string): void => {
    log("changed-not-restored", normalizePath(path), reason);
    notRestored.push(normalizePath(path));
  };
  const done = (path: string, reason: string, rejected: string | null, quarantined: boolean) => {
    log("restored", normalizePath(path), reason, rejected);
    restored.push({ path: normalizePath(path), rejected, quarantined });
  };
  const keep = (bytes: Buffer | string): Result<string> => {
    const hash = sha256Hex(bytes);
    const target = join(root, REJECTED_FOLDER, hash);
    if (exists(target)) return ok(hash);
    const written = writeFileAtomic(target, bytes);
    return written.ok ? ok(hash) : err(written.error);
  };
  const quarantine = (source: string, name: string): Result<void> => {
    const target = join(root, QUARANTINE_FOLDER, name);
    try {
      mkdirSync(join(root, QUARANTINE_FOLDER), { recursive: true });
      if (exists(target)) {
        // The same name holds the same content by construction: it is kept already.
        rmSync(source, { recursive: true, force: true });
        return ok(undefined);
      }
      try {
        renameSync(source, target);
      } catch (error) {
        if (errorCode(error) !== "EXDEV") throw error;
        cpSync(source, target, { recursive: true, verbatimSymlinks: true });
        rmSync(source, { recursive: true, force: true });
      }
      return ok(undefined);
    } catch (error) {
      return err(describeError(error));
    }
  };
  const writeFromStore = (path: string, hash: string): Result<void> => {
    const bytes = storeBytes(hash);
    if (bytes === undefined) return err(NO_STORE);
    return writeFileAtomic(at(path), bytes);
  };

  for (const step of restorePlan({ manifest, facts, unlisted, validStore })) {
    switch (step.kind) {
      case "store-write":
        break;
      case "changed-not-restored":
        failed(step.path, step.reason);
        break;
      case "restore": {
        let rejected: string | null = null;
        if (step.replaces !== "nothing") {
          const found = readFound(at(step.path), step.replaces);
          if (!found.ok) {
            failed(step.path, `the found content cannot be read (${found.error})`);
            break;
          }
          const kept = keep(found.value);
          if (!kept.ok) {
            failed(step.path, `the found content cannot be kept (${kept.error})`);
            break;
          }
          rejected = kept.value;
        }
        const written = writeFromStore(step.path, step.hash);
        if (!written.ok) {
          failed(step.path, `the file cannot be written (${written.error})`);
          break;
        }
        done(step.path, REASONS[step.replaces], rejected, false);
        break;
      }
      case "quarantine-and-restore": {
        const moved = quarantine(at(step.path), step.name);
        if (!moved.ok) {
          failed(step.path, `the directory cannot be moved to the quarantine (${moved.error})`);
          break;
        }
        const written = writeFromStore(step.path, step.hash);
        if (!written.ok) {
          failed(step.path, `the file cannot be written (${written.error})`);
          break;
        }
        done(step.path, REASONS.directory, step.sha256, true);
        break;
      }
      case "write-test-script": {
        const value = storeBytes(step.hash)?.toString("utf8");
        const current = readQuietly(at(step.path));
        const next =
          value === undefined || current === undefined
            ? undefined
            : rewriteTestScript(current.toString("utf8"), value);
        if (current === undefined || next === undefined) {
          failed(step.key, "the package.json cannot be read or rewritten");
          break;
        }
        const kept = keep(current);
        if (!kept.ok) {
          failed(step.key, `the found content cannot be kept (${kept.error})`);
          break;
        }
        const written = writeFileAtomic(at(step.path), next);
        if (!written.ok) {
          failed(step.key, `the package.json cannot be written (${written.error})`);
          break;
        }
        done(step.path, REASONS.testScript, kept.value, false);
        break;
      }
      case "quarantine": {
        const moved = quarantine(at(step.path), step.name);
        if (!moved.ok) {
          failed(step.path, `the file cannot be moved to the quarantine (${moved.error})`);
          break;
        }
        done(step.path, REASONS.unlisted, step.sha256, true);
        break;
      }
    }
  }

  // Step 5: the Blocked_State of this run, on disk before the run returns (6.3).
  const record = nextBlockedRecord(
    previous,
    deriveBlockedState({ manifestCause: undefined, notRestored }),
  );
  settle(record);

  // Step 6: the new restores join the pending notice, each path once, sorted (7.7).
  if (restored.length > 0) {
    const pending = readPendingNotice(root);
    writePendingNotice(root, mergeNotice(pending.kind === "ok" ? pending.value : [], restored));
  }

  return { stoppedBy: undefined, adopted, restored, notRestored, blocked: record, logFailure };
};

/**
 * Compare_And_Restore under the Lock_File (Requirement 12.11). When the Lock_File cannot be taken
 * the run does nothing and returns the failure, and the next event repeats it (12.12).
 */
export const compareAndRestore = (
  context: CompareContext,
  timings: LockFileTimings = DEFAULT_LOCK_TIMINGS,
): Promise<CompareResult> =>
  withLockFile(lockFilePath(context.lockRoot), () => compareAndRestoreHeld(context), timings);

const readQuietly = (path: string): Buffer | undefined => {
  try {
    return readFileSync(path);
  } catch {
    return undefined;
  }
};

/** The bytes that stand at a path before a restore: a file's bytes or a link's target text. */
const readFound = (path: string, kind: "file" | "symlink"): Result<Buffer | string> => {
  try {
    return ok(kind === "symlink" ? readlinkSync(path) : readFileSync(path));
  } catch (error) {
    return err(describeError(error));
  }
};

/**
 * The fact of a `scripts.test` key: the hash of the value and of the whole package.json. Exported
 * for the read-only Lock_View of the MCP server (mcp-server Requirement 10.1).
 */
export const testScriptFact = (path: string): { fact: FileFact; value?: string } => {
  let bytes: Buffer;
  try {
    bytes = readFileSync(path);
  } catch (error) {
    return { fact: isAbsent(error) ? { kind: "missing" } : { kind: "unreadable" } };
  }
  let json: unknown;
  try {
    json = JSON.parse(bytes.toString("utf8"));
  } catch {
    return { fact: { kind: "unreadable" } };
  }
  if (!isRecord(json)) return { fact: { kind: "unreadable" } };
  const scripts = json.scripts;
  const value = isRecord(scripts) && typeof scripts.test === "string" ? scripts.test : undefined;
  const fact: FileFact = {
    kind: "test-script",
    sha256: value === undefined ? null : sha256Hex(value),
    fileSha256: sha256Hex(bytes),
  };
  return value === undefined ? { fact } : { fact, value };
};

/**
 * The entries of the Locked_Folder that the Manifest does not list, at any depth. A folder that
 * the Manifest lists as a file is not entered: the restore of that path moves it as a whole.
 * Links are listed, never followed.
 */
const unlistedFiles = (root: string, listed: ReadonlySet<string>): string[] => {
  const found: string[] = [];
  const visit = (relative: string): void => {
    let entries: Dirent[];
    try {
      entries = readdirSync(join(root, relative), { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const path = `${relative}/${entry.name}`;
      if (listed.has(path)) continue;
      if (entry.isDirectory()) visit(path);
      else found.push(path);
    }
  };
  visit(LOCKED_FOLDER);
  return found.sort();
};
