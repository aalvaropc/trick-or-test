// The Lock_Log `.trickortest/lock/log.jsonl` (agent-guard Requirement 10). A record is one line,
// appended with one appendFileSync call, so the earlier lines stay byte-identical (10.10). The
// caller holds the Lock_File around the append; only the Launcher appends without it.
import { appendFileSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  type LockLogAction,
  type LockLogLine,
  lockLogLineSchema,
  serializeLockLogLine,
} from "../../report/lock-log.js";
import { LOCK_FOLDER, LOCK_LOG_PATH } from "../core/lock-paths.js";
import { err, ok, type Result } from "../core/result.js";
import { describeError, isAbsent } from "./fs-io.js";

/** The longest `reason` of a line (Requirement 10.5). */
const MAX_REASON = 200;

/**
 * A Lock_Log record with the fixed fields filled in. The reason is put on one line and cut to
 * 200 characters, so that every record the Lock builds fits the schema (Requirement 10.5).
 */
export const lockLogLine = (fields: {
  readonly time: string;
  readonly sessionId: string;
  readonly layer: number;
  readonly tool: string | null;
  readonly path: string | null;
  readonly action: LockLogAction;
  readonly reason: string;
  readonly rejected?: string | null;
}): LockLogLine => ({
  schemaVersion: 1,
  time: fields.time,
  sessionId: fields.sessionId,
  layer: fields.layer,
  tool: fields.tool,
  path: fields.path,
  action: fields.action,
  reason: fields.reason.replace(/\s+/g, " ").trim().slice(0, MAX_REASON) || "no reason given",
  rejected: fields.rejected ?? null,
});

/** Appends one record as one line ended by one line feed, creating the lock folder (10.1). */
export const appendLogLine = (lockRoot: string, line: LockLogLine): Result<void, string> => {
  try {
    const text = `${serializeLockLogLine(line)}\n`;
    mkdirSync(join(lockRoot, LOCK_FOLDER), { recursive: true });
    appendFileSync(join(lockRoot, LOCK_LOG_PATH), text);
    return ok(undefined);
  } catch (error) {
    return err(describeError(error));
  }
};

/** The one STDERR line about a record that could not be written (10.6, 11.8). */
export const logFailureLine = (error: string): string =>
  `Trick or Test: a line could not be recorded in the lock log ${LOCK_LOG_PATH} (${error.replace(/\s+/g, " ")}).\n`;

/** The one STDERR line of the Stop_Hook when it cannot read or append to the Lock_Log (8.8). */
export const logTroubleLine = (error: string): string =>
  `Trick or Test: the lock log ${LOCK_LOG_PATH} could not be read or written (${error.replace(/\s+/g, " ")}).\n`;

/**
 * Appends a record, and when that fails writes one line about it through `writeError` instead of
 * throwing, so that the caller still applies its decision (Requirement 10.6, 11.8).
 */
export const appendLogLineOrReport = (
  lockRoot: string,
  line: LockLogLine,
  writeError: (text: string) => void,
): Result<void, string> => {
  const result = appendLogLine(lockRoot, line);
  if (!result.ok) writeError(logFailureLine(result.error));
  return result;
};

/** The records of the Lock_Log with their 1-based line numbers, and the number of lines. */
export interface LogRecords {
  readonly records: readonly { readonly line: number; readonly record: LockLogLine }[];
  readonly lineCount: number;
}

/**
 * Reads the Lock_Log. A missing file has no lines (6.7). A line that is not JSON or does not fit
 * the schema is skipped, so one damaged line does not hide the others, and the other lines keep
 * their numbers. A file that cannot be read is a failure (8.8).
 */
export const readLogRecords = (lockRoot: string): Result<LogRecords, string> => {
  let text: string;
  try {
    text = readFileSync(join(lockRoot, LOCK_LOG_PATH), "utf8");
  } catch (error) {
    if (isAbsent(error)) return ok({ records: [], lineCount: 0 });
    return err(describeError(error));
  }
  const lines = text.split("\n");
  if (lines[lines.length - 1] === "") lines.pop();
  const records: { line: number; record: LockLogLine }[] = [];
  for (const [index, raw] of lines.entries()) {
    let json: unknown;
    try {
      json = JSON.parse(raw);
    } catch {
      continue;
    }
    const parsed = lockLogLineSchema.safeParse(json);
    if (parsed.success) records.push({ line: index + 1, record: parsed.data });
  }
  return ok({ records, lineCount: lines.length });
};
