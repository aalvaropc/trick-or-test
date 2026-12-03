// The Tool `run_mutants` (mcp-server Requirements 5, 6, 8, 9, 10): checks the locked files, runs
// one Audit in the Audit_Child, and answers from the Run_Files that it wrote.
import { relative } from "node:path";
import { cutText } from "../../core/cut-text.js";
import { type RunSummary, runSummary } from "../../core/run-summary.js";
import type { ServerContext } from "../context.js";
import { readLockView } from "../lock-view.js";
import {
  capList,
  type Dropper,
  fitToBudget,
  guidingError,
  type Structured,
  type ToolResult,
  textLine,
  toolResult,
} from "../response.js";
import { readRunFiles, readSpecMutants } from "../run-files.js";
import { parseToolArgs } from "../schemas.js";
import { clearBaselineFailure, writeBaselineFailure } from "../state.js";
import {
  AUDIT_FAILED,
  BUSY,
  baselineFailed,
  chooseSpec,
  lockedChanged,
  NEXT_ALL_GUARDED,
  NEXT_BASELINE_FREE,
  NEXT_BASELINE_LOCKED,
  NEXT_BUSY,
  NEXT_ENGINE_OTHER,
  NEXT_LIST_MECHANICAL,
  NEXT_LOCKED_CHANGED,
  NEXT_REJECTED_ONLY,
  NEXT_RUN_FILES_INVALID_AFTER_AUDIT,
  nextEngineFile,
  nextShow,
  nextTimedOut,
  runCut,
  timedOut,
  unknownSpec,
} from "../texts.js";
import { openProject } from "./common.js";

export const UNGUARDED_CAP = 10;
export const REJECTED_CAP = 5;
export const FAILING_TESTS_CAP = 20;
export const ENGINE_MESSAGES_CAP = 3;
export const ENGINE_MESSAGE_MAX = 200;

const countsText = (label: string, counts: Readonly<Record<string, number>>): string => {
  const entries = Object.entries(counts);
  const total = entries.reduce((sum, [, n]) => sum + n, 0);
  return entries.length === 0
    ? `${label} 0`
    : `${label} ${total} (${entries.map(([status, n]) => `${n} ${status}`).join(", ")})`;
};

const nextOf = (summary: RunSummary, scope: "promises" | "all"): string => {
  const first = summary.unguarded[0]?.survivors[0];
  if (first !== undefined) return nextShow(first);
  if (scope === "all" && (summary.counts.mechanical?.Survived ?? 0) > 0)
    return NEXT_LIST_MECHANICAL;
  if (summary.rejected.length > 0) return NEXT_REJECTED_ONLY;
  return NEXT_ALL_GUARDED;
};

const dropLast =
  (key: string): Dropper =>
  (s) => {
    const list = s[key] as unknown[];
    return list.length === 0 ? undefined : { ...s, [key]: list.slice(0, -1) };
  };

export const runMutants = async (raw: unknown, ctx: ServerContext): Promise<ToolResult> => {
  const started = performance.now();
  const parsed = parseToolArgs("run_mutants", raw);
  if (!parsed.ok) return parsed.error;
  const args = parsed.value;

  const project = openProject(ctx);
  if (!project.ok) return project.result;
  const { info } = project;

  // 5.4: the argument, then the Default_Spec, then the one spec of the project.
  const listed = [
    ...info.specsWithMutants,
    ...info.specs.filter((s) => !info.specsWithMutants.includes(s)),
  ].slice(0, 10);
  const spec =
    args.spec ?? ctx.defaultSpec ?? (info.specs.length === 1 ? info.specs[0] : undefined);
  if (spec === undefined || !info.specs.includes(spec)) {
    const message = spec === undefined ? chooseSpec(listed) : unknownSpec(spec, listed);
    const first = listed[0];
    return guidingError("unknown-spec", message, {
      field: "spec",
      next: first === undefined ? NEXT_ENGINE_OTHER : `Call run_mutants({ spec: "${first}" }).`,
    });
  }

  if (ctx.busy) return guidingError("busy", BUSY, { next: NEXT_BUSY });

  // 10.1, 10.2: no Audit over a locked file that differs from the Manifest.
  const view = readLockView(ctx.lockRoot, ctx.projectRoot);
  if (view.on && view.changed.length > 0) {
    return guidingError("locked-files-changed", lockedChanged(view.changed.length), {
      extra: { lockedTestsChanged: view.changed },
      next: NEXT_LOCKED_CHANGED,
    });
  }

  const scope = args.scope === "all" ? "full" : "spec-only";
  ctx.busy = true;
  let outcome: Awaited<ReturnType<ServerContext["runAudit"]>>;
  try {
    outcome = await ctx.runAudit(
      {
        project: ctx.projectRoot,
        spec,
        scope,
        ...(args.since === undefined ? {} : { since: args.since }),
      },
      Math.max(0, ctx.deadlineMs - (performance.now() - started)),
    );
  } finally {
    ctx.busy = false;
  }

  switch (outcome.kind) {
    case "timed-out": {
      const projectPath = relative(ctx.serverRoot, ctx.projectRoot) || ".";
      return guidingError("timed-out", timedOut(args.scope), {
        next: nextTimedOut(
          projectPath,
          spec,
          scope,
          args.scope === "all" ? "mechanical" : "promise",
        ),
      });
    }
    case "engine-failed": {
      const withFile = outcome.errors.find((e) => e.file !== undefined);
      return guidingError("engine-failed", AUDIT_FAILED, {
        extra: {
          messages: outcome.errors
            .slice(0, ENGINE_MESSAGES_CAP)
            .map((e) => cutText(e.message, ENGINE_MESSAGE_MAX)),
        },
        next:
          withFile?.file === undefined
            ? NEXT_ENGINE_OTHER
            : nextEngineFile(withFile.file, withFile.field),
      });
    }
    case "baseline-failed": {
      const failing = outcome.failures.map((f) => ({
        file: f.file,
        name: f.name,
        locked: view.on && view.locked.has(f.file),
        message: f.message,
      }));
      writeBaselineFailure(ctx.projectRoot, {
        schemaVersion: 1,
        spec,
        tests: outcome.failures.map((f) => (f.name === f.file ? f.file : `${f.file}::${f.name}`)),
      });
      const hasLocked = failing.some((f) => f.locked);
      const hasFree = failing.some((f) => !f.locked);
      const next = [hasLocked ? NEXT_BASELINE_LOCKED : "", hasFree ? NEXT_BASELINE_FREE : ""]
        .filter((t) => t !== "")
        .join(" ");
      const capped = capList(failing, FAILING_TESTS_CAP);
      const result = guidingError("baseline-failed", baselineFailed(failing.length), {
        extra: { failingTests: capped.items },
        next,
      });
      const fitted = fitToBudget(result.structured, [dropLast("failingTests")], {
        cut: capped.cut,
      });
      return { ...result, structured: fitted.structured };
    }
    case "ok":
      break;
  }

  clearBaselineFailure(ctx.projectRoot);
  const files = readRunFiles(info);
  if (files.kind !== "ok") {
    const message =
      files.kind === "missing"
        ? `${info.outputRelative}/verdict.json was not written.`
        : files.message;
    return guidingError("run-files-invalid", message, {
      ...(files.kind === "invalid" ? { field: files.field } : {}),
      next: NEXT_RUN_FILES_INVALID_AFTER_AUDIT,
    });
  }

  const summary = runSummary(files.verdict, files.report, readSpecMutants(info, spec));
  const unguarded = capList(summary.unguarded, UNGUARDED_CAP);
  const rejected = capList(summary.rejected, REJECTED_CAP);
  const next = nextOf(summary, args.scope);
  const structured: Structured = {
    spec,
    scope: args.scope,
    counts: summary.counts,
    unguarded: unguarded.items,
    unguardedTotal: summary.unguarded.length,
    rejected: rejected.items,
    rejectedTotal: summary.rejected.length,
    lockedTestsChanged: [],
    next,
  };
  const fitted = fitToBudget(structured, [dropLast("rejected"), dropLast("unguarded")], {
    cut: unguarded.cut || rejected.cut,
  });

  const ids = summary.unguarded.map((u) => u.criterion);
  const parts = [
    countsText("spec mutants", summary.counts.spec),
    ...(summary.counts.mechanical === undefined
      ? []
      : [countsText("mechanical mutants", summary.counts.mechanical)]),
    `unguarded criteria ${ids.length}${ids.length === 0 ? "" : `: ${ids.slice(0, 5).join(", ")}${ids.length > 5 ? ", …" : ""}`}`,
    `rejected ${summary.rejected.length}`,
  ];
  const shownUnguarded = (fitted.structured.unguarded as unknown[]).length;
  const shownRejected = (fitted.structured.rejected as unknown[]).length;
  const cut = fitted.truncated
    ? ` ${runCut(
        { shown: shownUnguarded, total: summary.unguarded.length },
        { shown: shownRejected, total: summary.rejected.length },
      )}`
    : "";
  return toolResult(
    fitted.structured,
    textLine(`${spec}, scope ${args.scope}: ${parts.join("; ")}.${cut}`, next),
  );
};
