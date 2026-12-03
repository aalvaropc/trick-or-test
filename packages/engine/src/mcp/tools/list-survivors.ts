// The Tool `list_survivors` (mcp-server Requirement 11): the survivors of the last run in short
// rows. Read-only.

import { scopeOf } from "../../core/run-scope.js";
import { runSummary } from "../../core/run-summary.js";
import { type MechanicalRow, type PromiseRow, survivorRows } from "../../core/survivors.js";
import type { ServerContext } from "../context.js";
import {
  capList,
  type Dropper,
  fitToBudget,
  type Structured,
  type ToolResult,
  textLine,
  toolResult,
} from "../response.js";
import { parseToolArgs } from "../schemas.js";
import { listCut, NEXT_STALE, nextShowShort, noSurvivor } from "../texts.js";
import { openLastRun } from "./last-run.js";

const dropLastRow: Dropper = (s) => {
  const rows = s.rows as unknown[];
  return rows.length === 0 ? undefined : { ...s, rows: rows.slice(0, -1) };
};

export const listSurvivors = async (raw: unknown, ctx: ServerContext): Promise<ToolResult> => {
  const parsed = parseToolArgs("list_survivors", raw);
  if (!parsed.ok) return parsed.error;
  const { kind, limit } = parsed.value;
  const opened = openLastRun(ctx);
  if (!opened.ok) return opened.result;
  const { verdict, report, stale } = opened.run;

  const rows: readonly (PromiseRow | MechanicalRow)[] = survivorRows(verdict, report, kind);
  const capped = capList(rows, limit);
  const first = rows[0]?.id;
  const next = stale ? NEXT_STALE : first === undefined ? noSurvivor(kind) : nextShowShort(first);
  // 11.6: the mechanical survivors that a promise list leaves out; none when they were not run.
  const mechanical =
    scopeOf(verdict.metadata) === "spec-only"
      ? null
      : (runSummary(verdict, report, []).counts.mechanical?.Survived ?? 0);
  const structured: Structured = {
    kind,
    rows: capped.items,
    total: rows.length,
    stale,
    ...(kind === "promise" ? { mechanicalLeftOut: mechanical } : {}),
    next,
  };
  const fitted = fitToBudget(structured, [dropLastRow], { cut: capped.cut });
  const shown = (fitted.structured.rows as unknown[]).length;
  // The cut note comes before the ids, so that a long line loses ids and never the note.
  const ids = capped.items
    .slice(0, Math.min(shown, 5))
    .map((r) => r.id)
    .join(", ");
  const summary = [
    `${rows.length} ${kind} survivor(s)${stale ? " (stale: older than the files)" : ""}.`,
    fitted.truncated ? listCut(shown, rows.length) : "",
    ids === "" ? "" : `First: ${ids}.`,
  ]
    .filter((part) => part !== "")
    .join(" ");
  return toolResult(fitted.structured, textLine(summary, next));
};
