// The Lock_Log line format (agent-guard Requirement 10). This file imports only `zod`, so the
// `trick-or-test/report` subpath stays free of `node:` imports (Requirement 10.7).
import { z } from "zod";

/** The eight actions a Lock_Log line can record (Requirement 10.2). */
export const lockLogActionSchema = z.enum([
  "denied",
  "asked",
  "restored",
  "changed-not-restored",
  "manifest-adopted",
  "event-not-understood",
  "launcher-failed",
  "summary",
]);

/** One line of `.trickortest/lock/log.jsonl` (Requirement 10.1 to 10.5, 10.11, 10.12). */
export const lockLogLineSchema = z.strictObject({
  schemaVersion: z.literal(1),
  time: z.iso.datetime(),
  sessionId: z.string(),
  layer: z.number().int().min(1).max(5),
  tool: z.string().nullable(),
  path: z.string().nullable(),
  action: lockLogActionSchema,
  reason: z.string().min(1).max(200),
  rejected: z
    .string()
    .regex(/^[0-9a-f]{64}$/)
    .nullable(),
});

export type LockLogAction = z.infer<typeof lockLogActionSchema>;
export type LockLogLine = z.infer<typeof lockLogLineSchema>;

/** A Lock_Log line that is not JSON (`field` null) or does not match the schema. `line` is 1-based. */
export type LockLogLineError = {
  readonly line: number;
  readonly field: string | null;
  readonly message: string;
};

export type LockLogParseResult =
  | { readonly ok: true; readonly value: LockLogLine[] }
  | { readonly ok: false; readonly error: LockLogLineError };

const describeIssues = (error: z.ZodError): string =>
  error.issues.map((issue) => `${issue.path.join(".") || "(line)"}: ${issue.message}`).join("; ");

/**
 * One record as a single-line JSON object without the line feed: the writer appends one. Throws
 * on a record outside the schema, because the Lock builds its records and such a record is a bug.
 */
export const serializeLockLogLine = (record: LockLogLine): string => {
  const parsed = lockLogLineSchema.safeParse(record);
  if (!parsed.success) throw new Error(`Invalid Lock_Log line: ${describeIssues(parsed.error)}`);
  return JSON.stringify(parsed.data);
};

/**
 * Parses the text of the Lock_Log. Blank lines are skipped and the records keep their order. The
 * first line that is not JSON or does not match the schema gives a failure that names its line
 * number and its field (Requirement 10.9).
 */
export const parseLockLogLines = (text: string): LockLogParseResult => {
  const records: LockLogLine[] = [];
  const lines = text.split("\n");
  for (const [index, raw] of lines.entries()) {
    if (raw.trim() === "") continue;
    const line = index + 1;
    let json: unknown;
    try {
      json = JSON.parse(raw);
    } catch (error) {
      const message = `Line ${line}: not JSON (${(error as Error).message})`;
      return { ok: false, error: { line, field: null, message } };
    }
    const parsed = lockLogLineSchema.safeParse(json);
    if (!parsed.success) {
      const field = parsed.error.issues[0]?.path.join(".") || "(line)";
      const message = `Line ${line}, field ${field}: ${describeIssues(parsed.error)}`;
      return { ok: false, error: { line, field, message } };
    }
    records.push(parsed.data);
  }
  return { ok: true, value: records };
};
