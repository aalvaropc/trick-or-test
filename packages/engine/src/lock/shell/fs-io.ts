// File I/O of the Hook_Shell: hashes, what `lstat` tells about a path, JSON files read through a
// zod schema, and writes by temporary file and rename (agent-guard design, "Modules").
import { createHash, randomBytes } from "node:crypto";
import {
  type Dirent,
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  readlinkSync,
  renameSync,
  rmSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import type { z } from "zod";
import { type LockConfig, lockConfigSchema } from "../../report/lock-config.js";
import { LOCK_CONFIG_PATH } from "../core/lock-paths.js";
import type { FileFact } from "../core/manifest.js";
import { joinPath, normalizePath } from "../core/posix-path.js";
import { err, ok, type Result } from "../core/result.js";

/** The SHA-256 of bytes, or of the UTF-8 bytes of a text, as lowercase hex. */
export const sha256Hex = (data: string | Uint8Array): string =>
  createHash("sha256").update(data).digest("hex");

const errorCode = (error: unknown): string | undefined =>
  (error as { readonly code?: string } | undefined)?.code;

/** True for the errors that mean "there is nothing at this path". */
export const isAbsent = (error: unknown): boolean =>
  errorCode(error) === "ENOENT" || errorCode(error) === "ENOTDIR";

/** One line that says what went wrong. */
export const describeError = (error: unknown): string =>
  (error instanceof Error ? error.message : String(error)).replace(/\s+/g, " ").trim();

/** The longest message that a Lock_Log `reason` holds (Requirement 10.5). */
const MAX_MESSAGE = 200;
const clip = (text: string): string => text.replace(/\s+/g, " ").trim().slice(0, MAX_MESSAGE);

/**
 * The hash of a directory: of its sorted listing of relative paths with the hash of each entry,
 * so that the Quarantine name of the same directory is always the same (design, "Rejected_Store
 * and Quarantine"). Links are listed, not followed.
 */
const directoryHash = (dir: string): string => {
  const lines: string[] = [];
  const walk = (folder: string, prefix: string): void => {
    for (const name of readdirSync(folder).sort()) {
      const path = join(folder, name);
      const relative = prefix === "" ? name : `${prefix}/${name}`;
      const stat = lstatSync(path);
      if (stat.isDirectory()) {
        lines.push(`${relative}/`);
        walk(path, relative);
      } else if (stat.isSymbolicLink()) {
        lines.push(`${relative} -> ${sha256Hex(readlinkSync(path))}`);
      } else if (stat.isFile()) {
        lines.push(`${relative} ${sha256Hex(readFileSync(path))}`);
      } else {
        lines.push(`${relative} ?`);
      }
    }
  };
  walk(dir, "");
  return sha256Hex(lines.join("\n"));
};

/**
 * What is at a path, after `lstat` (Requirement 5.8): a regular file with the hash of its bytes,
 * a symbolic link with the hash of its target text, a directory with the hash of its listing,
 * `missing`, or `unreadable` when it cannot be read or is another kind of file (6.8).
 */
export const fileFact = (path: string): FileFact => {
  try {
    const stat = lstatSync(path);
    if (stat.isSymbolicLink()) return { kind: "symlink", sha256: sha256Hex(readlinkSync(path)) };
    if (stat.isDirectory()) return { kind: "directory", sha256: directoryHash(path) };
    if (stat.isFile()) return { kind: "file", sha256: sha256Hex(readFileSync(path)) };
    return { kind: "unreadable" };
  } catch (error) {
    return isAbsent(error) ? { kind: "missing" } : { kind: "unreadable" };
  }
};

/** A JSON file read through a schema: valid means it exists, parses and fits the schema. */
export type JsonFileRead<T> =
  | { readonly kind: "missing" }
  | { readonly kind: "invalid"; readonly message: string }
  | { readonly kind: "ok"; readonly value: T };

/**
 * Reads a JSON file and parses it with a zod schema. `label` names the file in the message of a
 * failure, which also names the first field that does not fit (Requirement 1.10).
 */
export const readJsonFile = <S extends z.ZodType>(
  path: string,
  label: string,
  schema: S,
): JsonFileRead<z.output<S>> => {
  let text: string;
  try {
    text = readFileSync(path, "utf8");
  } catch (error) {
    if (isAbsent(error)) return { kind: "missing" };
    return { kind: "invalid", message: clip(`${label}: cannot be read (${describeError(error)})`) };
  }
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return { kind: "invalid", message: clip(`${label}: not valid JSON`) };
  }
  const parsed = schema.safeParse(json);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const field = issue?.path.join(".") || "(file)";
    return { kind: "invalid", message: clip(`${label}: field ${field}: ${issue?.message ?? ""}`) };
  }
  return { kind: "ok", value: parsed.data };
};

export type LockConfigRead =
  | { readonly kind: "missing" }
  | { readonly kind: "not-understood"; readonly message: string }
  | { readonly kind: "ok"; readonly config: LockConfig };

/**
 * The Lock_Config of a Lock_Root. Missing means that the Lock is off (Requirement 1.9); a file
 * that is not JSON or does not fit its schema makes the event not understood, with a message
 * that names the file and the field (Requirement 1.10).
 */
export const readLockConfig = (lockRoot: string): LockConfigRead => {
  const read = readJsonFile(join(lockRoot, LOCK_CONFIG_PATH), LOCK_CONFIG_PATH, lockConfigSchema);
  switch (read.kind) {
    case "missing":
      return read;
    case "invalid":
      return { kind: "not-understood", message: read.message };
    case "ok":
      return { kind: "ok", config: read.value };
  }
};

/**
 * Writes the bytes to a temporary file in the same folder, then renames it over the path, so a
 * reader never sees half a file. Creates the folders. A failure is returned, never thrown.
 */
export const writeFileAtomic = (path: string, data: string | Uint8Array): Result<void, string> => {
  const temp = `${path}.${process.pid}-${randomBytes(6).toString("hex")}.tmp`;
  try {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(temp, data, { flush: true });
    renameSync(temp, path);
    return ok(undefined);
  } catch (error) {
    try {
      rmSync(temp, { force: true });
    } catch {
      // Nothing to clean up when the folder could not be created.
    }
    return err(`${path}: ${describeError(error)}`);
  }
};

/**
 * The regular files below a folder of the Lock_Root, as sorted paths relative to it, at any
 * depth. Links are not followed, folders whose name is in `skip` are not entered, and a folder
 * that does not exist has no files (Requirement 1.2, 1.12).
 */
export const listRegularFiles = (
  lockRoot: string,
  folder: string,
  skip: ReadonlySet<string> = new Set(),
): string[] => {
  const found: string[] = [];
  const visit = (relative: string): void => {
    let entries: Dirent[];
    try {
      entries = readdirSync(joinPath(lockRoot, relative), { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const path = relative === "." ? entry.name : `${relative}/${entry.name}`;
      if (entry.isDirectory()) {
        if (!skip.has(entry.name)) visit(path);
      } else if (entry.isFile()) {
        found.push(path);
      }
    }
  };
  visit(normalizePath(folder));
  return found.sort();
};

/** Removes a file; a file that is not there is not a failure. */
export const removeFile = (path: string): Result<void, string> => {
  try {
    unlinkSync(path);
    return ok(undefined);
  } catch (error) {
    return isAbsent(error) ? ok(undefined) : err(`${path}: ${describeError(error)}`);
  }
};
