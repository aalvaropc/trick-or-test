// The locked state of a Decoy folder, written directly by the tests and not by the Refresh_Command:
// the locked files, the Manifest, the Manifest_Copy and the Store. Also a snapshot of a folder,
// for byte-for-byte comparisons before and after a run of the Lock.
import { createHash } from "node:crypto";
import {
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  readlinkSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";

export const sha256 = (data: string | Uint8Array): string =>
  createHash("sha256").update(data).digest("hex");

export const MANIFEST = "trickortest.manifest.json";
export const MANIFEST_COPY = ".trickortest/lock/manifest.copy.json";
export const LOCK_DIR = ".trickortest/lock";

export interface LockedState {
  /** Locked files, by path relative to the root, with their text. */
  readonly files: Readonly<Record<string, string>>;
  /** Projects whose `scripts.test` is locked, by project path, with the value of the field. */
  readonly testScripts?: Readonly<Record<string, string>>;
}

export interface ManifestData {
  readonly schemaVersion: 1;
  readonly entries: Readonly<Record<string, string>>;
}

/** Writes text or bytes at a path relative to the root, creating the folders. */
export const writeAt = (root: string, path: string, data: string | Uint8Array): void => {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), data);
};

/** The package.json of a Decoy project, with or without a `scripts.test` value. */
export const packageJsonText = (testScript: string | undefined): string =>
  `${JSON.stringify(
    {
      name: "decoy",
      private: true,
      scripts: testScript === undefined ? { lint: "true" } : { lint: "true", test: testScript },
    },
    null,
    2,
  )}\n`;

/** The Manifest of a state: each file by its SHA-256, each `scripts.test` value by its hash. */
export const manifestOf = (state: LockedState): ManifestData => {
  const entries: [string, string][] = Object.entries(state.files).map(([path, text]) => [
    path,
    sha256(text),
  ]);
  for (const [project, value] of Object.entries(state.testScripts ?? {})) {
    entries.push([`${project}/package.json#scripts.test`, sha256(value)]);
  }
  entries.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return { schemaVersion: 1, entries: Object.fromEntries(entries) };
};

export const manifestText = (manifest: ManifestData): string =>
  `${JSON.stringify(manifest, null, 2)}\n`;

/**
 * Writes the files of the state, the package.json of each project, the Manifest and, unless
 * turned off, the Manifest_Copy (same bytes) and one Store file per hash. Returns the Manifest.
 */
export const writeLockedState = (
  root: string,
  state: LockedState,
  options: { readonly copy?: boolean; readonly store?: boolean } = {},
): ManifestData => {
  for (const [path, text] of Object.entries(state.files)) writeAt(root, path, text);
  for (const [project, value] of Object.entries(state.testScripts ?? {})) {
    writeAt(root, `${project}/package.json`, packageJsonText(value));
  }
  const manifest = manifestOf(state);
  const text = manifestText(manifest);
  writeAt(root, MANIFEST, text);
  if (options.copy !== false) writeAt(root, MANIFEST_COPY, text);
  if (options.store !== false) {
    const contents = [...Object.values(state.files), ...Object.values(state.testScripts ?? {})];
    for (const content of contents) writeAt(root, `${LOCK_DIR}/store/${sha256(content)}`, content);
  }
  return manifest;
};

/** Writes a Lock_Config that lists the given projects. */
export const writeLockConfig = (
  root: string,
  projects: readonly { readonly path: string; readonly testFolders?: readonly string[] }[],
): void => {
  writeAt(root, "trickortest.lock.json", `${JSON.stringify({ schemaVersion: 1, projects })}\n`);
};

/**
 * Every entry below a folder, by relative path: a file as `file:<sha256>`, a link as
 * `link:<target>`, a folder as `dir`. Paths in `skip` (and everything below them) are left out.
 */
export const snapshotTree = (
  root: string,
  skip: readonly string[] = [],
): Record<string, string> => {
  const out: Record<string, string> = {};
  const visit = (relative: string): void => {
    const names = readdirSync(relative === "" ? root : join(root, relative)).sort();
    for (const name of names) {
      const path = relative === "" ? name : `${relative}/${name}`;
      if (skip.some((s) => path === s || path.startsWith(`${s}/`))) continue;
      const full = join(root, path);
      const stat = lstatSync(full);
      if (stat.isSymbolicLink()) out[path] = `link:${readlinkSync(full)}`;
      else if (stat.isDirectory()) {
        out[path] = "dir";
        visit(path);
      } else out[path] = `file:${sha256(readFileSync(full))}`;
    }
  };
  visit("");
  return out;
};
