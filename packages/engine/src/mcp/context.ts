// The context of the MCP server: where it runs, which project and spec it audits, the Audit_Runner
// and the one piece of state that lives between calls, the `busy` flag (mcp-server Requirement 1.9).
import { resolve } from "node:path";
import { type AuditRunner, RUN_DEADLINE_MS, runAuditChild } from "./audit-runner.js";

export type { AuditRunner };

export interface ServerContext {
  /** The working directory of the server, and the Lock_Root when it holds the Lock_Config. */
  readonly serverRoot: string;
  readonly lockRoot: string;
  /** `--project` as given, for messages. */
  readonly projectGiven: string;
  readonly projectRoot: string;
  readonly defaultSpec?: string;
  readonly runAudit: AuditRunner;
  readonly deadlineMs: number;
  /** The clock of the Conflict_Log. */
  readonly now: () => Date;
  /** One diagnostic line to standard error. */
  readonly log: (line: string) => void;
  /** True while an Audit runs. */
  busy: boolean;
}

export const createServerContext = (options: {
  readonly serverRoot: string;
  readonly project?: string;
  readonly spec?: string;
  readonly runAudit?: AuditRunner;
  readonly deadlineMs?: number;
  readonly now?: () => Date;
  readonly log?: (line: string) => void;
}): ServerContext => {
  const projectGiven = options.project ?? ".";
  return {
    serverRoot: options.serverRoot,
    lockRoot: options.serverRoot,
    projectGiven,
    projectRoot: resolve(options.serverRoot, projectGiven),
    ...(options.spec === undefined ? {} : { defaultSpec: options.spec }),
    runAudit: options.runAudit ?? ((request, deadlineMs) => runAuditChild(request, { deadlineMs })),
    deadlineMs: options.deadlineMs ?? RUN_DEADLINE_MS,
    now: options.now ?? (() => new Date()),
    log: options.log ?? ((line) => void process.stderr.write(`${line}\n`)),
    busy: false,
  };
};
