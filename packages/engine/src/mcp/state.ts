// The files of the MCP_State, `.trickortest/mcp/` in the Target_Project (mcp-server Requirements
// 8.3, 13): the Baseline_Failure_Record and the Conflict_Log. Never under `.trickortest/lock/`.
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { withLockFile } from "../lock/shell/lock-file.js";
import {
  type BaselineFailureRecord,
  baselineFailureRecordSchema,
  type ConflictLine,
  conflictLineSchema,
} from "./schemas.js";

export const MCP_STATE_FOLDER = ".trickortest/mcp";
export const BASELINE_FAILURE_FILE = `${MCP_STATE_FOLDER}/baseline-failure.json`;
export const CONFLICT_LOG_FILE = `${MCP_STATE_FOLDER}/conflicts.jsonl`;
export const MCP_LOCK_FILE = `${MCP_STATE_FOLDER}/mcp.lock`;

export type ConflictAppend =
  | { readonly kind: "appended" }
  | { readonly kind: "already-recorded" }
  | { readonly kind: "invalid-line"; readonly line: number }
  | { readonly kind: "mutex"; readonly message: string };

/**
 * Appends one Conflict_Log line unless a line with the same id exists, under the mutual-exclusion
 * file, so that two equal reports at the same time leave one line (13.6, 13.10). A line that does
 * not parse stops the append and leaves the file as it is (13.9).
 */
export const appendConflict = async (
  projectRoot: string,
  line: ConflictLine,
): Promise<ConflictAppend> => {
  const path = join(projectRoot, CONFLICT_LOG_FILE);
  const held = await withLockFile(join(projectRoot, MCP_LOCK_FILE), (): ConflictAppend => {
    const text = existsSync(path) ? readFileSync(path, "utf8") : "";
    const lines = text.split("\n");
    for (const [index, raw] of lines.entries()) {
      if (raw.trim() === "") continue;
      let json: unknown;
      try {
        json = JSON.parse(raw);
      } catch {
        return { kind: "invalid-line", line: index + 1 };
      }
      const parsed = conflictLineSchema.safeParse(json);
      if (!parsed.success) return { kind: "invalid-line", line: index + 1 };
      if (parsed.data.id === line.id) return { kind: "already-recorded" };
    }
    mkdirSync(dirname(path), { recursive: true });
    const separator = text === "" || text.endsWith("\n") ? "" : "\n";
    appendFileSync(path, `${separator}${JSON.stringify(line)}\n`);
    return { kind: "appended" };
  });
  return held.ok ? held.value : { kind: "mutex", message: held.message };
};

export const writeBaselineFailure = (projectRoot: string, record: BaselineFailureRecord): void => {
  const path = join(projectRoot, BASELINE_FAILURE_FILE);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${JSON.stringify(record)}\n`);
};

export const clearBaselineFailure = (projectRoot: string): void => {
  rmSync(join(projectRoot, BASELINE_FAILURE_FILE), { force: true });
};

/** The record, or undefined when it is missing or does not parse. */
export const readBaselineFailure = (projectRoot: string): BaselineFailureRecord | undefined => {
  const path = join(projectRoot, BASELINE_FAILURE_FILE);
  if (!existsSync(path)) return undefined;
  try {
    const parsed = baselineFailureRecordSchema.safeParse(JSON.parse(readFileSync(path, "utf8")));
    return parsed.success ? parsed.data : undefined;
  } catch {
    return undefined;
  }
};
