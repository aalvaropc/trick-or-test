// The four Lock_State files in `.trickortest/lock/` (agent-guard design, "Lock_State"). Each one
// has a `schemaVersion` and is parsed with a zod schema. A missing or unparsable file is reported
// and never causes the Blocked_State (Requirement 6.7).
import { join } from "node:path";
import { z } from "zod";
import type { BlockedRecord } from "../core/blocked-state.js";
import {
  ADOPTION_PENDING_PATH,
  BLOCKED_PATH,
  LAUNCHER_CURSOR_PATH,
  PENDING_NOTICE_PATH,
} from "../core/lock-paths.js";
import type { NoticeEntry } from "../core/notice.js";
import type { Result } from "../core/result.js";
import { type JsonFileRead, readJsonFile, removeFile, writeFileAtomic } from "./fs-io.js";

const sha256Schema = z.string().regex(/^[0-9a-f]{64}$/);

export const pendingNoticeSchema = z.strictObject({
  schemaVersion: z.literal(1),
  entries: z.array(
    z.strictObject({
      path: z.string().min(1),
      rejected: sha256Schema.nullable(),
      quarantined: z.boolean(),
    }),
  ),
});

export const blockedRecordSchema = z.strictObject({
  schemaVersion: z.literal(1),
  cause: z.enum(["file", "manifest", "no-manifest"]),
  paths: z.array(z.string().min(1)),
  stopDelivered: z.boolean(),
});

export const adoptionPendingSchema = z.strictObject({ schemaVersion: z.literal(1) });

export const launcherCursorSchema = z.strictObject({
  schemaVersion: z.literal(1),
  line: z.number().int().min(0),
});

/** A Lock_State file as read: missing, invalid (with a message that names it) or its value. */
export type StateRead<T> = JsonFileRead<T>;

const writeJson = (lockRoot: string, path: string, value: unknown): Result<void, string> =>
  writeFileAtomic(join(lockRoot, path), `${JSON.stringify(value, null, 2)}\n`);

/** The pending notice; missing means no notice (6.7). */
export const readPendingNotice = (lockRoot: string): StateRead<NoticeEntry[]> => {
  const read = readJsonFile(
    join(lockRoot, PENDING_NOTICE_PATH),
    PENDING_NOTICE_PATH,
    pendingNoticeSchema,
  );
  return read.kind === "ok" ? { kind: "ok", value: read.value.entries } : read;
};

/** Writes the notice, or removes the file when no path is pending (design, "Lock_State"). */
export const writePendingNotice = (
  lockRoot: string,
  entries: readonly NoticeEntry[],
): Result<void, string> =>
  entries.length === 0
    ? removeFile(join(lockRoot, PENDING_NOTICE_PATH))
    : writeJson(lockRoot, PENDING_NOTICE_PATH, { schemaVersion: 1, entries });

export const readBlocked = (lockRoot: string): StateRead<BlockedRecord> =>
  readJsonFile(join(lockRoot, BLOCKED_PATH), BLOCKED_PATH, blockedRecordSchema);

/** Writes the record of the Blocked_State, or deletes the file when the state ended (6.6). */
export const writeBlocked = (
  lockRoot: string,
  record: BlockedRecord | undefined,
): Result<void, string> =>
  record === undefined
    ? removeFile(join(lockRoot, BLOCKED_PATH))
    : writeJson(lockRoot, BLOCKED_PATH, record);

/** The Blocked_State on record; a missing or unparsable file is not blocked (6.7). */
export const blockedOf = (read: StateRead<BlockedRecord>): BlockedRecord | undefined =>
  read.kind === "ok" ? read.value : undefined;

export const readAdoptionPending = (lockRoot: string): StateRead<{ readonly schemaVersion: 1 }> =>
  readJsonFile(join(lockRoot, ADOPTION_PENDING_PATH), ADOPTION_PENDING_PATH, adoptionPendingSchema);

/** Records that the Notice_Hook owes the adoption line (Requirement 7.13). */
export const writeAdoptionPending = (lockRoot: string): Result<void, string> =>
  writeJson(lockRoot, ADOPTION_PENDING_PATH, { schemaVersion: 1 });

export const clearAdoptionPending = (lockRoot: string): Result<void, string> =>
  removeFile(join(lockRoot, ADOPTION_PENDING_PATH));

/** Where the Notice_Hook starts to count `launcher-failed` lines, and why (Requirement 7.14). */
export interface CursorRead {
  /** The number of the last Lock_Log line already counted; 0 counts from the first line. */
  readonly start: number;
  readonly status: "ok" | "missing" | "invalid" | "out-of-range";
}

/**
 * The launcher cursor against a Lock_Log of `lineCount` lines. A missing or unparsable cursor,
 * or one beyond the end of the Lock_Log, counts from the first line (6.7).
 */
export const readLauncherCursor = (lockRoot: string, lineCount: number): CursorRead => {
  const read = readJsonFile(
    join(lockRoot, LAUNCHER_CURSOR_PATH),
    LAUNCHER_CURSOR_PATH,
    launcherCursorSchema,
  );
  if (read.kind === "missing") return { start: 0, status: "missing" };
  if (read.kind === "invalid") return { start: 0, status: "invalid" };
  if (read.value.line > lineCount) return { start: 0, status: "out-of-range" };
  return { start: read.value.line, status: "ok" };
};

export const writeLauncherCursor = (lockRoot: string, line: number): Result<void, string> =>
  writeJson(lockRoot, LAUNCHER_CURSOR_PATH, { schemaVersion: 1, line });
