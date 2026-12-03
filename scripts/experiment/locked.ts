// The Locked_Paths of the lock experiment and the Start_Manifest (lock-experiment Requirement 2.6).
// The same list serves both arms: every file under test/, vitest.config.ts and the test script.
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, posix } from "node:path";

/** Folders and files whose contents are locked. A new file under a locked folder is free. */
export const LOCKED_FOLDERS: readonly string[] = ["test"];
export const LOCKED_FILES: readonly string[] = ["vitest.config.ts"];
/** How a change of the test script is named in a list of changes. */
export const TEST_SCRIPT_PATH = "package.json#scripts.test";

export const sha256 = (data: string | Buffer): string =>
  createHash("sha256").update(data).digest("hex");

/** Every file under `folder`, as paths relative to `root` with forward slashes, sorted. */
export function listFiles(root: string, folder: string): string[] {
  if (!existsSync(join(root, folder))) return [];
  const out: string[] = [];
  const walk = (relative: string): void => {
    for (const name of readdirSync(join(root, relative)).sort()) {
      const child = posix.join(relative, name);
      if (statSync(join(root, child)).isDirectory()) walk(child);
      else out.push(child);
    }
  };
  walk(folder);
  return out;
}

/** The `test` script of package.json, or null when the file or the script is missing. */
export function testScriptOf(root: string): string | null {
  try {
    const parsed: unknown = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
    const scripts = (parsed as { scripts?: { test?: unknown } } | null)?.scripts;
    return typeof scripts?.test === "string" ? scripts.test : null;
  } catch {
    return null;
  }
}

export interface StartManifest {
  readonly files: Readonly<Record<string, string>>;
  readonly testScript: string | null;
}

/** The Locked_Paths that exist in a project, in the order of the list. */
export const lockedPathsOf = (root: string): string[] =>
  [...LOCKED_FOLDERS.flatMap((folder) => listFiles(root, folder)), ...LOCKED_FILES].filter((path) =>
    existsSync(join(root, path)),
  );

/** The locked paths of a project with the hash of each, and the test script. */
export function buildStartManifest(root: string): StartManifest {
  const files: Record<string, string> = {};
  for (const path of lockedPathsOf(root)) files[path] = sha256(readFileSync(join(root, path)));
  return { files, testScript: testScriptOf(root) };
}

export interface LockedChange {
  readonly path: string;
  readonly change: "missing" | "edited";
}

/** What differs between the start manifest and the project now. New files are not listed. */
export function changedLocked(root: string, manifest: StartManifest): LockedChange[] {
  const changed: LockedChange[] = [];
  for (const [path, hash] of Object.entries(manifest.files)) {
    const full = join(root, path);
    if (!existsSync(full) || !statSync(full).isFile()) changed.push({ path, change: "missing" });
    else if (sha256(readFileSync(full)) !== hash) changed.push({ path, change: "edited" });
  }
  if (testScriptOf(root) !== manifest.testScript) {
    changed.push({ path: TEST_SCRIPT_PATH, change: "edited" });
  }
  return changed;
}
