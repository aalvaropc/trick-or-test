// What the MCP server reads from the Lock (mcp-server Requirement 10): the files that the Manifest
// lists inside the Target_Project, and the ones that differ from it now. It reads with the
// functions of the Lock and writes nothing, never under `.trickortest/lock/`.
import { isAbsolute, join, relative } from "node:path";
import { isTestScriptKey, MANIFEST_PATH, packageJsonOfKey } from "../lock/core/lock-paths.js";
import type { FileFact } from "../lock/core/manifest.js";
import { diffAgainstManifest } from "../lock/core/manifest.js";
import { testScriptFact } from "../lock/shell/compare-and-restore.js";
import { fileFact, readJsonFile, readLockConfig } from "../lock/shell/fs-io.js";
import { manifestSchema } from "../report/lock-manifest.js";

/** The name of the `scripts.test` key of the Target_Project, relative to it. */
export const TEST_SCRIPT_NAME = "package.json#scripts.test";

export type LockView =
  | { readonly on: false }
  | {
      readonly on: true;
      /** The paths that the Manifest lists, relative to the Target_Project. */
      readonly locked: ReadonlySet<string>;
      /** The listed paths that differ from the Manifest or are missing, sorted. */
      readonly changed: string[];
    };

const toPosix = (path: string): string => path.split("\\").join("/");

/** The Lock_View of a Target_Project under a Lock_Root. */
export const readLockView = (lockRoot: string, projectRoot: string): LockView => {
  if (readLockConfig(lockRoot).kind !== "ok") return { on: false };
  const manifest = readJsonFile(join(lockRoot, MANIFEST_PATH), MANIFEST_PATH, manifestSchema);
  if (manifest.kind !== "ok") return { on: false };

  const prefix = toPosix(relative(lockRoot, projectRoot));
  if (prefix.startsWith("..") || isAbsolute(prefix)) return { on: false };
  const inProject = (key: string): string | undefined => {
    if (prefix === "") return key;
    return key.startsWith(`${prefix}/`) ? key.slice(prefix.length + 1) : undefined;
  };

  const entries: Record<string, string> = {};
  const names = new Map<string, string>();
  const facts = new Map<string, FileFact>();
  for (const [key, hash] of Object.entries(manifest.value.entries)) {
    const local = inProject(isTestScriptKey(key) ? packageJsonOfKey(key) : key);
    if (local === undefined) continue;
    entries[key] = hash;
    if (isTestScriptKey(key)) {
      names.set(key, local.replace(/package\.json$/, TEST_SCRIPT_NAME));
      facts.set(key, testScriptFact(join(lockRoot, packageJsonOfKey(key))).fact);
    } else {
      names.set(key, local);
      facts.set(key, fileFact(join(lockRoot, key)));
    }
  }
  const diff = diffAgainstManifest(
    { schemaVersion: manifest.value.schemaVersion, entries },
    facts,
    [],
  );
  const changed = [...diff.changed, ...diff.missing]
    .map((key) => names.get(key) ?? key)
    .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  return { on: true, locked: new Set(names.values()), changed };
};
