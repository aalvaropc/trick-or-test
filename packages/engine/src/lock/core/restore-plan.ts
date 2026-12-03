// The plan of a Compare_And_Restore run (agent-guard Requirement 5, design "One
// Compare_And_Restore function"). The shell carries the steps out and reports each outcome.
import { z } from "zod";
import type { Manifest } from "../../report/lock-manifest.js";
import type { BlockedRecord } from "./blocked-state.js";
import { isTestScriptKey, packageJsonOfKey } from "./lock-paths.js";
import { type FileFact, type ManifestPair, matchesManifest } from "./manifest.js";
import { baseName } from "./posix-path.js";

export type RestoreStep =
  /** Save the found bytes under `rejected` (unless null), then write the Store file `hash`. */
  | {
      readonly kind: "restore";
      readonly path: string;
      readonly hash: string;
      readonly rejected: string | null;
      readonly replaces: "file" | "symlink" | "nothing";
    }
  /** Move the directory in place of a Locked_File to the Quarantine, then write the file. */
  | {
      readonly kind: "quarantine-and-restore";
      readonly path: string;
      readonly hash: string;
      readonly sha256: string;
      readonly name: string;
    }
  /** Save the package.json bytes, then write back the `scripts.test` value held under `hash`. */
  | {
      readonly kind: "write-test-script";
      readonly path: string;
      readonly key: string;
      readonly hash: string;
      readonly rejected: string;
    }
  /** Move an unlisted file of the Locked_Folder to the Quarantine as `name`. */
  | {
      readonly kind: "quarantine";
      readonly path: string;
      readonly sha256: string;
      readonly name: string;
    }
  /** Copy the bytes of a path that equals the Manifest into the Store under `hash` (5.9). */
  | { readonly kind: "store-write"; readonly path: string; readonly hash: string }
  | { readonly kind: "changed-not-restored"; readonly path: string; readonly reason: string };

export interface RestoreInput {
  readonly manifest: Manifest;
  /** One fact per Manifest key; a key without a fact is missing. */
  readonly facts: ReadonlyMap<string, FileFact>;
  /** The files of the Locked_Folder that the Manifest does not list. */
  readonly unlisted: ReadonlyMap<string, FileFact>;
  /** The hashes whose Store file exists and hashes to its name. */
  readonly validStore: ReadonlySet<string>;
}

const NO_STORE = "the lock store has no valid copy of the manifest content";
const UNREADABLE = "the file cannot be read";

const stepFor = (path: string, hash: string, fact: FileFact, store: boolean): RestoreStep[] => {
  if (matchesManifest(fact, hash)) return store ? [] : [{ kind: "store-write", path, hash }];
  if (fact.kind === "unreadable") {
    return [{ kind: "changed-not-restored", path, reason: UNREADABLE }];
  }
  if (!store) return [{ kind: "changed-not-restored", path, reason: NO_STORE }];
  switch (fact.kind) {
    case "test-script":
      return [
        {
          kind: "write-test-script",
          path: packageJsonOfKey(path),
          key: path,
          hash,
          rejected: fact.fileSha256,
        },
      ];
    case "file":
    case "symlink":
      return [{ kind: "restore", path, hash, rejected: fact.sha256, replaces: fact.kind }];
    case "directory": {
      const name = `${fact.sha256}-${baseName(path)}`;
      return [{ kind: "quarantine-and-restore", path, hash, sha256: fact.sha256, name }];
    }
    case "missing":
      return isTestScriptKey(path)
        ? [{ kind: "changed-not-restored", path, reason: UNREADABLE }]
        : [{ kind: "restore", path, hash, rejected: null, replaces: "nothing" }];
  }
};

/**
 * The steps of one run after its first step, in ascending path order: restore every listed path
 * that differs from the Manifest (5.3 to 5.8), quarantine every unlisted file of the Locked_Folder
 * (5.5), heal the Store for every path that equals the Manifest (5.9), and give
 * `changed-not-restored` for each path that cannot be restored (5.15, 6.2, 6.8). An empty plan
 * changes nothing (5.17).
 */
export const restorePlan = (input: RestoreInput): RestoreStep[] => {
  const steps: RestoreStep[] = [];
  for (const [path, hash] of Object.entries(input.manifest.entries)) {
    const fact = input.facts.get(path) ?? { kind: "missing" };
    steps.push(...stepFor(path, hash, fact, input.validStore.has(hash)));
  }
  for (const [path, fact] of input.unlisted) {
    if (fact.kind === "missing") continue;
    if (fact.kind === "unreadable" || fact.kind === "test-script") {
      steps.push({ kind: "changed-not-restored", path, reason: UNREADABLE });
      continue;
    }
    const name = `${fact.sha256}-${baseName(path)}`;
    steps.push({ kind: "quarantine", path, sha256: fact.sha256, name });
  }
  return steps.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
};

const packageJsonSchema = z.looseObject({ scripts: z.looseObject({}).optional() });

/**
 * The package.json with `scripts.test` set to `value` and every other field kept, in the
 * indentation of the file (5.6); `undefined` when the text is not a JSON object.
 */
export const rewriteTestScript = (text: string, value: string): string | undefined => {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return undefined;
  }
  // The schema checks the shape; the raw object is rewritten so that the key order stays.
  if (!packageJsonSchema.safeParse(json).success) return undefined;
  const found = json as Record<string, unknown>;
  const indent = /^[{[]\s*\n([ \t]+)/.exec(text)?.[1] ?? "";
  const scripts = {
    ...((found.scripts as Record<string, unknown> | undefined) ?? {}),
    test: value,
  };
  const out = JSON.stringify({ ...found, scripts }, null, indent);
  return text.endsWith("\n") ? `${out}\n` : out;
};

/** What the first step of a run does (Requirement 2.12, 5.16). */
export type FirstStep =
  | { readonly kind: "proceed"; readonly adopt: boolean }
  | {
      readonly kind: "stop";
      readonly cause: "manifest" | "no-manifest";
      /** One `changed-not-restored` line for the Manifest path, only when the state begins. */
      readonly logChangedNotRestored: boolean;
    };

/**
 * Row 1 goes on; row 4 writes the copy from the Manifest, logs `manifest-adopted`, records the
 * adoption and goes on; every block row stops after the first step and changes no file. No row
 * writes the Manifest from the copy, or the copy over an existing file.
 */
export const firstStep = (pair: ManifestPair, previous: BlockedRecord | undefined): FirstStep => {
  if (pair.outcome === "normal") return { kind: "proceed", adopt: false };
  if (pair.outcome === "adopt") return { kind: "proceed", adopt: true };
  return { kind: "stop", cause: pair.cause, logChangedNotRestored: previous?.cause !== pair.cause };
};
