// Path categories of the Lock (design, "Path categories"). Every path given here is absolute and
// already resolved through symbolic links by the Hook_Shell; the core compares strings only.
import {
  LOCK_CONFIG_PATH,
  LOCK_FOLDER,
  LOCKED_FOLDER,
  MANIFEST_PATH,
  SCRATCH_FOLDER,
} from "./lock-paths.js";
import { isAtOrUnder, isUnder, joinPath } from "./posix-path.js";

export type PathCategory = "lock-folder" | "own" | "locked" | "free";

/** Plain data that the shell builds once per event. */
export interface PathView {
  /** The resolved absolute Lock_Root. */
  readonly lockRoot: string;
  /** The resolved absolute paths of the files that the Manifest lists (synthetic keys excluded). */
  readonly locked: ReadonlySet<string>;
  /** The resolved absolute paths of the Own_Files that no fixed rule names, such as the Launcher. */
  readonly ownFiles: ReadonlySet<string>;
}

/**
 * `lock-folder` for the folders `.trickortest` and `.trickortest/lock` themselves (3.13, 4.19);
 * `own` for every path under `.kiro/hooks/` or `.trickortest/lock/`, the Lock_Config, the Manifest
 * and `view.ownFiles` (2.11); `locked` for another file that the Manifest lists; `free` otherwise.
 * `own` wins over `locked`. A path outside the Lock_Root is `locked` only when it is listed (1.13).
 */
export const categorisePath = (resolved: string, view: PathView): PathCategory => {
  const at = (relative: string): string => joinPath(view.lockRoot, relative);
  if (resolved === at(SCRATCH_FOLDER) || resolved === at(LOCK_FOLDER)) return "lock-folder";
  if (
    isUnder(resolved, at(LOCKED_FOLDER)) ||
    isUnder(resolved, at(LOCK_FOLDER)) ||
    resolved === at(LOCK_CONFIG_PATH) ||
    resolved === at(MANIFEST_PATH) ||
    view.ownFiles.has(resolved)
  ) {
    return "own";
  }
  return view.locked.has(resolved) ? "locked" : "free";
};

/** How a message or a log line names a path: relative to the Lock_Root, else absolute (1.7, 1.13). */
export const reportPath = (resolved: string, lockRoot: string): string => {
  if (resolved === lockRoot) return ".";
  if (!isAtOrUnder(resolved, lockRoot)) return resolved;
  return resolved.slice(lockRoot === "/" ? 1 : lockRoot.length + 1);
};
