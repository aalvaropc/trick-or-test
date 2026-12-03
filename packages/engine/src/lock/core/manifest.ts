// The Manifest against the files that the shell found, and the recovery table of the Manifest
// and its copy (agent-guard Requirement 2.12, 5.2, design "Manifest_Copy").
import type { Manifest } from "../../report/lock-manifest.js";

/**
 * What the shell found at a path, after `lstat`. For a synthetic `scripts.test` key the fact is
 * `test-script` (with `sha256` `null` when the value is absent) or `unreadable` when the
 * package.json cannot be read or parsed. `sha256` of a link is that of its target text, and of a
 * directory that of its sorted listing, so the Quarantine name is deterministic.
 */
export type FileFact =
  | { readonly kind: "file"; readonly sha256: string }
  | { readonly kind: "symlink"; readonly sha256: string }
  | { readonly kind: "directory"; readonly sha256: string }
  | { readonly kind: "test-script"; readonly sha256: string | null; readonly fileSha256: string }
  | { readonly kind: "missing" }
  | { readonly kind: "unreadable" };

export interface ClosureDiff {
  readonly changed: string[];
  readonly missing: string[];
  readonly unlisted: string[];
}

/** True when the fact is the content that the Manifest records for the path. */
export const matchesManifest = (fact: FileFact, hash: string): boolean =>
  (fact.kind === "file" || fact.kind === "test-script") && fact.sha256 === hash;

/** The listed paths that changed or are missing, and the unlisted files, each sorted (5.2). */
export const diffAgainstManifest = (
  manifest: Manifest,
  facts: ReadonlyMap<string, FileFact>,
  unlistedLockedFolderFiles: readonly string[],
): ClosureDiff => {
  const changed: string[] = [];
  const missing: string[] = [];
  for (const [path, hash] of Object.entries(manifest.entries)) {
    const fact = facts.get(path) ?? { kind: "missing" };
    if (fact.kind === "missing") missing.push(path);
    else if (!matchesManifest(fact, hash)) changed.push(path);
  }
  return {
    changed: changed.sort(),
    missing: missing.sort(),
    unlisted: [...unlistedLockedFolderFiles].sort(),
  };
};

/** True when two manifests list the same paths with the same hashes. */
export const manifestsAgree = (a: Manifest, b: Manifest): boolean => {
  const keys = Object.keys(a.entries);
  if (keys.length !== Object.keys(b.entries).length) return false;
  return keys.every((key) => Object.hasOwn(b.entries, key) && b.entries[key] === a.entries[key]);
};

/** A Manifest or its copy as the shell read it: valid means it exists, parses and fits the schema. */
export type ManifestRead =
  | { readonly kind: "missing" }
  | { readonly kind: "invalid" }
  | { readonly kind: "valid"; readonly manifest: Manifest };

/** One of the seven rows of the recovery table, the only cases (Requirement 2.12). */
export type ManifestPair =
  | { readonly row: 1; readonly outcome: "normal" }
  | { readonly row: 4; readonly outcome: "adopt" }
  | { readonly row: 2 | 3 | 5; readonly outcome: "block"; readonly cause: "manifest" }
  | { readonly row: 6 | 7; readonly outcome: "block"; readonly cause: "no-manifest" };

export const classifyManifestPair = (manifest: ManifestRead, copy: ManifestRead): ManifestPair => {
  if (manifest.kind === "valid") {
    if (copy.kind === "valid") {
      return manifestsAgree(manifest.manifest, copy.manifest)
        ? { row: 1, outcome: "normal" }
        : { row: 2, outcome: "block", cause: "manifest" };
    }
    if (copy.kind === "missing") return { row: 4, outcome: "adopt" };
    return { row: 5, outcome: "block", cause: "manifest" };
  }
  if (copy.kind === "valid") return { row: 3, outcome: "block", cause: "manifest" };
  if (manifest.kind === "missing" && copy.kind === "missing") {
    return { row: 6, outcome: "block", cause: "no-manifest" };
  }
  return { row: 7, outcome: "block", cause: "no-manifest" };
};
