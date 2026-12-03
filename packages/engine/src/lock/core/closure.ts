// The Closure of the Lock: every file that the tests of the Lock_Projects depend on (agent-guard
// Requirement 1). The Hook_Shell walks the file system; this pure function only selects, unions,
// normalises and sorts what the shell found, so the same tree always gives the same list (1.11).
import type { LockProject } from "../../report/lock-config.js";
import { LOCK_CONFIG_PATH, testScriptKey } from "./lock-paths.js";
import { reportPath } from "./path-category.js";
import { baseName, joinPath, normalizePath } from "./posix-path.js";

/** What the shell found for one Lock_Project. Paths are relative to the Lock_Root, or absolute. */
export interface ProjectClosureInput {
  readonly project: LockProject;
  /** Test_Folder (the project path joined with a `testFolders` entry) to the files found under it. */
  readonly testFolderEntries: ReadonlyMap<string, readonly string[]>;
  /** Files of the project that the shell listed; those named `vitest.config.*` are kept (1.3). */
  readonly projectFiles: readonly string[];
  /** The `files` entries that name an existing regular file (Requirement 1.5). */
  readonly extraFiles: readonly string[];
  /** The `scripts.test` value of the project's `package.json`, if it has one (1.4, 1.14). */
  readonly packageJsonTestScript: string | undefined;
}

export interface ClosureInput {
  /** The absolute Lock_Root, used only to tell which paths lie outside it. Nothing is read. */
  readonly lockRoot: string;
  readonly projects: readonly ProjectClosureInput[];
  /** The files found under the Locked_Folder `.kiro/hooks/` (Requirement 1.6). */
  readonly lockedFolderFiles: readonly string[];
}

const isVitestConfig = (path: string): boolean => baseName(path).startsWith("vitest.config.");

/**
 * The sorted list of Locked_Files of the Lock, each once: relative to the Lock_Root for a path
 * inside it, absolute for a path outside it (1.7, 1.13).
 */
export const buildClosure = (input: ClosureInput): string[] => {
  const root = normalizePath(input.lockRoot);
  const members = new Set<string>();
  const add = (path: string): void => {
    members.add(reportPath(joinPath(root, path), root));
  };

  for (const entry of input.projects) {
    for (const folder of entry.project.testFolders) {
      const files = entry.testFolderEntries.get(normalizePath(`${entry.project.path}/${folder}`));
      for (const file of files ?? []) add(file);
    }
    for (const file of entry.projectFiles) if (isVitestConfig(file)) add(file);
    for (const file of entry.extraFiles) add(file);
    if (entry.packageJsonTestScript !== undefined) members.add(testScriptKey(entry.project.path));
  }
  for (const file of input.lockedFolderFiles) add(file);
  members.add(LOCK_CONFIG_PATH);

  return [...members].sort();
};
