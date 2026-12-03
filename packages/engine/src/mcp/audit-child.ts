// The Audit_Child (mcp-server Requirement 5.6): runs one Audit with the production adapters of the
// CLI and prints one line of JSON. The shutdown handler of the CLI is installed by `runAudit`, so a
// SIGTERM stops the child's own processes and removes its Sandboxes. It imports no MCP SDK.
import { formatAuditFailure, runAudit } from "../cli/audit.js";
import { createDefaultDeps } from "../cli/main.js";
import { relativizePath, scrubAbsolutePaths } from "../core/paths.js";
import { type AuditLine, auditRequestSchema } from "./schemas.js";

const print = (line: AuditLine): void => {
  process.stdout.write(`${JSON.stringify(line)}\n`);
};

const main = async (): Promise<void> => {
  let request: unknown;
  try {
    request = JSON.parse(process.argv[2] ?? "");
  } catch {
    request = undefined;
  }
  const parsed = auditRequestSchema.safeParse(request);
  if (!parsed.success) {
    print({
      schemaVersion: 1,
      ok: false,
      kind: "engine-failed",
      errors: [{ message: "The audit child got no valid request." }],
    });
    return;
  }
  const { project, spec, scope, since } = parsed.data;
  const result = await runAudit(
    { project, spec, scope, ...(since === undefined ? {} : { since }) },
    createDefaultDeps(),
  );
  if (result.ok) {
    print({ schemaVersion: 1, ok: true });
    return;
  }
  const failure = result.error;
  if (failure.kind === "mechanical" && failure.failures !== undefined) {
    print({
      schemaVersion: 1,
      ok: false,
      kind: "baseline-failed",
      failures: [...failure.failures],
    });
    return;
  }
  // No absolute path leaves the child: paths are made relative to the Target_Project (2.4).
  const scrub = (text: string): string => scrubAbsolutePaths(text, project);
  const errors =
    failure.kind === "load"
      ? failure.errors.map((e) => ({
          message: scrub(formatAuditFailure({ kind: "load", errors: [e] })),
          file: relativizePath(project, e.filePath),
          ...(e.field === undefined ? {} : { field: e.field }),
        }))
      : [{ message: scrub(formatAuditFailure(failure)) }];
  print({ schemaVersion: 1, ok: false, kind: "engine-failed", errors });
};

await main();
