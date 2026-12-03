// The Lock_File mutex `.trickortest/lock/hooks.lock` (agent-guard Requirement 12.11, 12.12,
// design "Lock_File mutex"). Hook processes run in parallel (Fact 6), so every Entry_Point holds
// it around its reads and writes of the Lock_State, the Lock_Log, the Store and restored files.
import { randomBytes } from "node:crypto";
import {
  closeSync,
  lstatSync,
  mkdirSync,
  openSync,
  readFileSync,
  renameSync,
  unlinkSync,
  writeSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { LOCK_FILE_PATH } from "../core/lock-paths.js";
import { nowMs } from "./clock.js";
import { describeError } from "./fs-io.js";

export interface LockFileTimings {
  /** The wait between two attempts. */
  readonly retryMs: number;
  /** The longest total wait before the acquirer gives up (Requirement 12.12). */
  readonly retryLimitMs: number;
  /** The age of a Lock_File whose holder is taken to be dead (Requirement 12.11). */
  readonly staleMs: number;
}

/**
 * 20 ms, 6000 ms and 5000 ms (Requirement 12.11). The stale age is shorter than the retry limit,
 * so a waiter that finds the lock of a killed holder can still replace it, and the retry limit is
 * shorter than the hook timeout of 10 seconds.
 */
export const DEFAULT_LOCK_TIMINGS: LockFileTimings = {
  retryMs: 20,
  retryLimitMs: 6000,
  staleMs: 5000,
};

export type LockFileHold =
  | { readonly ok: true; readonly release: () => void }
  | { readonly ok: false; readonly reason: "timeout" | "error"; readonly message: string };

/** The Lock_File of a Lock_Root. */
export const lockFilePath = (lockRoot: string): string => join(lockRoot, LOCK_FILE_PATH);

const errorCode = (error: unknown): string | undefined =>
  (error as { readonly code?: string } | undefined)?.code;

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

const shown = (path: string): string =>
  path.endsWith(`/${LOCK_FILE_PATH}`) ? LOCK_FILE_PATH : path;

/** Creates the file only when it does not exist, and writes the token into it. */
const tryCreate = (path: string, token: string): boolean => {
  const fd = openSync(path, "wx");
  try {
    writeSync(fd, token);
  } finally {
    closeSync(fd);
  }
  return true;
};

/**
 * Removes a Lock_File older than the stale age. The mtime and the inode that were seen are
 * checked again just before the removal, and the file is renamed to a unique name before it is
 * unlinked, so a waiter never removes a lock that another waiter has just put in its place.
 */
const removeIfStale = (path: string, staleMs: number): void => {
  try {
    const seen = lstatSync(path);
    if (nowMs() - seen.mtimeMs <= staleMs) return;
    const again = lstatSync(path);
    if (again.ino !== seen.ino || again.mtimeMs !== seen.mtimeMs) return;
    const aside = `${path}.${randomBytes(6).toString("hex")}.stale`;
    renameSync(path, aside);
    unlinkSync(aside);
  } catch {
    // The holder released it in the meantime, or another waiter moved it: try again.
  }
};

/**
 * Takes the Lock_File by exclusive create (Requirement 12.11). On `EEXIST` it replaces a stale
 * file and otherwise waits `retryMs` and tries again, for at most `retryLimitMs` in total; then it
 * gives up with a timeout and leaves the other holder's file as it is (Requirement 12.12).
 */
export const acquireLockFile = async (
  path: string,
  timings: LockFileTimings = DEFAULT_LOCK_TIMINGS,
): Promise<LockFileHold> => {
  const token = `${randomBytes(16).toString("hex")} ${process.pid}\n`;
  const started = nowMs();
  let folderMade = false;
  for (;;) {
    try {
      tryCreate(path, token);
      return { ok: true, release: () => release(path, token) };
    } catch (error) {
      const code = errorCode(error);
      if (code === "ENOENT" && !folderMade) {
        try {
          mkdirSync(dirname(path), { recursive: true });
          folderMade = true;
          continue;
        } catch (mkdirError) {
          return failure("error", path, describeError(mkdirError));
        }
      }
      if (code !== "EEXIST") return failure("error", path, describeError(error));
    }
    removeIfStale(path, timings.staleMs);
    if (nowMs() - started >= timings.retryLimitMs) {
      return failure("timeout", path, `it was not free within ${timings.retryLimitMs} ms`);
    }
    await sleep(timings.retryMs);
  }
};

const failure = (reason: "timeout" | "error", path: string, detail: string): LockFileHold => ({
  ok: false,
  reason,
  message: `Trick or Test: the lock file ${shown(path)} could not be taken (${detail}), so this hook skipped its writes.`,
});

/** Removes the Lock_File only when it still holds this holder's token. */
const release = (path: string, token: string): void => {
  try {
    if (readFileSync(path, "utf8") === token) unlinkSync(path);
  } catch {
    // Gone already: a waiter took it as stale. Nothing to release.
  }
};

/**
 * Runs `run` while holding the Lock_File and releases it on every path, also when `run` throws.
 * When the Lock_File cannot be taken, `run` does not run and the failure is returned.
 */
export const withLockFile = async <T>(
  path: string,
  run: () => T | Promise<T>,
  timings: LockFileTimings = DEFAULT_LOCK_TIMINGS,
): Promise<
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly reason: "timeout" | "error"; readonly message: string }
> => {
  const held = await acquireLockFile(path, timings);
  if (!held.ok) return held;
  try {
    return { ok: true, value: await run() };
  } finally {
    held.release();
  }
};
