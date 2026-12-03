// Runs one Audit in the Audit_Child under the Run_Deadline (mcp-server Requirement 9). The engine's
// process runner kills a whole process group; on the deadline this module sends SIGTERM to the
// child's group, so the child stops its own children and removes its Sandboxes, and SIGKILL after
// the grace time. (The `timeoutMs` of the process runner sends SIGKILL at once, so it is not used.)
import { fileURLToPath } from "node:url";
import { createProcessRunner } from "../adapters/process-runner.js";
import type { BaselineFailure } from "../core/baseline-failures.js";
import { type AuditRequest, auditLineSchema } from "./schemas.js";

/** 270 seconds: inside the 300 seconds that Kiro was measured to wait for one MCP call. */
export const RUN_DEADLINE_MS = 270_000;
/** The time between SIGTERM and SIGKILL. */
export const AUDIT_GRACE_MS = 10_000;

export const DEFAULT_AUDIT_CHILD = fileURLToPath(new URL("./audit-child.js", import.meta.url));

export interface EngineError {
  readonly message: string;
  readonly file?: string;
  readonly field?: string;
}

export type AuditOutcome =
  | { readonly kind: "ok" }
  | { readonly kind: "baseline-failed"; readonly failures: BaselineFailure[] }
  | { readonly kind: "engine-failed"; readonly errors: EngineError[] }
  | { readonly kind: "timed-out" };

export interface AuditRunOptions {
  /** The time left for the Audit, in milliseconds. Defaults to the Run_Deadline. */
  readonly deadlineMs?: number;
  readonly childPath?: string;
  readonly graceMs?: number;
}

/** Runs the Audit_Child of a request; something that answers the same way replaces it in tests. */
export type AuditRunner = (request: AuditRequest, deadlineMs: number) => Promise<AuditOutcome>;

const NO_ANSWER = "The audit child ended without an answer.";

const lastLine = (text: string): string | undefined =>
  text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line !== "")
    .at(-1);

const parseLine = (line: string | undefined): AuditOutcome | undefined => {
  if (line === undefined) return undefined;
  let json: unknown;
  try {
    json = JSON.parse(line);
  } catch {
    return undefined;
  }
  const parsed = auditLineSchema.safeParse(json);
  if (!parsed.success) return undefined;
  const value = parsed.data;
  if (value.ok) return { kind: "ok" };
  if (value.kind === "baseline-failed")
    return { kind: "baseline-failed", failures: value.failures };
  return {
    kind: "engine-failed",
    errors: value.errors.map((e) => ({
      message: e.message,
      ...(e.file === undefined ? {} : { file: e.file }),
      ...(e.field === undefined ? {} : { field: e.field }),
    })),
  };
};

/** Starts the Audit_Child, waits for it at most `deadlineMs`, and parses its one line. */
export const runAuditChild = async (
  request: AuditRequest,
  options: AuditRunOptions = {},
): Promise<AuditOutcome> => {
  const runner = createProcessRunner({ graceMs: options.graceMs ?? AUDIT_GRACE_MS });
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    void runner.killAll("SIGTERM");
  }, options.deadlineMs ?? RUN_DEADLINE_MS);
  try {
    const result = await runner.run(
      process.execPath,
      [options.childPath ?? DEFAULT_AUDIT_CHILD, JSON.stringify(request)],
      { cwd: request.project, maxOutputBytes: 4 * 1024 * 1024 },
    );
    if (timedOut) return { kind: "timed-out" };
    if (result.spawnError !== undefined) {
      return {
        kind: "engine-failed",
        errors: [{ message: `The audit child failed: ${result.spawnError}` }],
      };
    }
    if (result.exitCode !== 0) {
      const last = lastLine(result.stderr);
      return {
        kind: "engine-failed",
        errors: [{ message: last === undefined ? NO_ANSWER : `The audit child failed: ${last}` }],
      };
    }
    return (
      parseLine(lastLine(result.stdout)) ?? {
        kind: "engine-failed",
        errors: [{ message: NO_ANSWER }],
      }
    );
  } finally {
    clearTimeout(timer);
  }
};
