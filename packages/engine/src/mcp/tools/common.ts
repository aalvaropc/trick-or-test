// What every Tool handler does first: find the Target_Project (mcp-server Requirement 1.5).

import type { ServerContext } from "../context.js";
import { guidingError, type ToolResult } from "../response.js";
import { type ProjectInfo, readProjectInfo } from "../run-files.js";
import { NEXT_PROJECT_NOT_FOUND, nextEngineFile, projectNotFound } from "../texts.js";

/** The ProjectInfo of the Target_Project, or the Guiding_Error that says why there is none. */
export const openProject = (
  ctx: ServerContext,
): { ok: true; info: ProjectInfo } | { ok: false; result: ToolResult } => {
  const read = readProjectInfo(ctx.projectRoot);
  if (read.kind === "ok") return { ok: true, info: read.info };
  if (read.kind === "not-found") {
    return {
      ok: false,
      result: guidingError("project-not-found", projectNotFound(ctx.projectGiven), {
        next: NEXT_PROJECT_NOT_FOUND,
      }),
    };
  }
  return {
    ok: false,
    result: guidingError("engine-failed", read.message, {
      next: nextEngineFile("trickortest.config.json", read.field),
    }),
  };
};
