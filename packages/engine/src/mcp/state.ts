// The files of the MCP_State, `.trickortest/mcp/` in the Target_Project (mcp-server Requirements
// 8.3, 13): the Baseline_Failure_Record. Never under `.trickortest/lock/`.
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { type BaselineFailureRecord, baselineFailureRecordSchema } from "./schemas.js";

export const MCP_STATE_FOLDER = ".trickortest/mcp";
export const BASELINE_FAILURE_FILE = `${MCP_STATE_FOLDER}/baseline-failure.json`;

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
