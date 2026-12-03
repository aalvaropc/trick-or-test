// An Audit_Runner double for the handler tests of the MCP server: it records each request and,
// for an `ok` outcome, writes the given Run_Files into the output folder as the engine does. No
// process starts. Tests import it and never edit it.
import type { AuditOutcome, AuditRunner } from "../../src/mcp/audit-runner.js";
import type { AuditRequest } from "../../src/mcp/schemas.js";
import type { McpDecoy } from "./mcp-decoy.js";

export interface RunFilesToWrite {
  readonly verdict?: unknown;
  readonly report?: unknown;
  readonly history?: string;
}

export interface AuditDouble {
  readonly runner: AuditRunner;
  readonly requests: AuditRequest[];
}

export const auditDouble = (
  decoy: McpDecoy,
  outcome: AuditOutcome | ((request: AuditRequest) => AuditOutcome | Promise<AuditOutcome>),
  runFiles: RunFilesToWrite = {},
): AuditDouble => {
  const requests: AuditRequest[] = [];
  return {
    requests,
    runner: async (request) => {
      requests.push(request);
      const result = typeof outcome === "function" ? await outcome(request) : outcome;
      if (result.kind === "ok") decoy.writeRunFiles(runFiles);
      return result;
    },
  };
};
