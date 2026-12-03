// The pure part of the Refresh_Command (agent-guard Requirement 2.3, 2.4, 2.15).
import type { Manifest } from "../../report/lock-manifest.js";

export interface RefreshPlan {
  /** The new Manifest, with its keys in ascending order. */
  readonly manifest: Manifest;
  readonly added: string[];
  readonly changed: string[];
  readonly removed: string[];
}

/**
 * The new Manifest from the hashes of the Closure, and the paths added, changed and removed
 * against the Manifest_Copy when it is valid, otherwise the Manifest when it is valid, otherwise
 * all added (Requirement 2.4). An empty Closure gives zero entries (Requirement 2.15).
 */
export const planRefresh = (input: {
  readonly hashes: ReadonlyMap<string, string>;
  readonly copy: Manifest | undefined;
  readonly manifest: Manifest | undefined;
}): RefreshPlan => {
  const base = (input.copy ?? input.manifest)?.entries ?? {};
  const paths = [...input.hashes.keys()].sort();
  const entries: Record<string, string> = {};
  for (const path of paths) entries[path] = input.hashes.get(path) as string;
  return {
    manifest: { schemaVersion: 1, entries },
    added: paths.filter((path) => !Object.hasOwn(base, path)),
    changed: paths.filter((path) => Object.hasOwn(base, path) && base[path] !== entries[path]),
    removed: Object.keys(base)
      .filter((path) => !input.hashes.has(path))
      .sort(),
  };
};
