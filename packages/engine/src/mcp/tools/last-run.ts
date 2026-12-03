// What `list_survivors` and `show_mutant` share: the Run_Files of the last run and `stale`
// (mcp-server Requirements 11.2, 11.8). They read and write nothing else.

import type { MutationTestingReport } from "../../core/report.js";
import { isStale } from "../../core/stale.js";
import type { Verdict } from "../../core/types.js";
import type { ServerContext } from "../context.js";
import { guidingError, type ToolResult } from "../response.js";
import { inputMtimes, type ProjectInfo, readRunFiles } from "../run-files.js";
import { NEXT_NO_RUN, NEXT_RUN_FILES_INVALID, noRun } from "../texts.js";
import { openProject } from "./common.js";

export interface LastRun {
  readonly info: ProjectInfo;
  readonly verdict: Verdict;
  readonly report: MutationTestingReport | undefined;
  readonly stale: boolean;
}

export const openLastRun = (
  ctx: ServerContext,
): { ok: true; run: LastRun } | { ok: false; result: ToolResult } => {
  const project = openProject(ctx);
  if (!project.ok) return project;
  const { info } = project;
  const files = readRunFiles(info);
  if (files.kind === "missing") {
    return {
      ok: false,
      result: guidingError("no-run", noRun(`${info.outputRelative}/verdict.json`), {
        example: { tool: "run_mutants", args: { scope: "promises" } },
        next: NEXT_NO_RUN,
      }),
    };
  }
  if (files.kind === "invalid") {
    return {
      ok: false,
      result: guidingError("run-files-invalid", files.message, {
        field: files.field,
        next: NEXT_RUN_FILES_INVALID,
      }),
    };
  }
  const spec = files.verdict.metadata.specName ?? ctx.defaultSpec;
  return {
    ok: true,
    run: {
      info,
      verdict: files.verdict,
      report: files.report,
      stale: isStale(files.verdictMtimeMs, inputMtimes(info, spec)),
    },
  };
};
