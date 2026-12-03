// The Tool `flag_test_conflict` (mcp-server Requirement 13): records that a test contradicts a
// criterion of the spec, in the Conflict_Log, and changes nothing else.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parseRequirements } from "../../core/requirements.js";
import type { ServerContext } from "../context.js";
import { readLockView } from "../lock-view.js";
import { guidingError, type ToolResult, textLine, toolResult } from "../response.js";
import { REQUIREMENTS_FILE, readRunFiles } from "../run-files.js";
import { parseToolArgs } from "../schemas.js";
import { appendConflict, CONFLICT_LOG_FILE, MCP_LOCK_FILE, readBaselineFailure } from "../state.js";
import {
  ambiguousTest,
  conflictLogInvalid,
  conflictMutex,
  NEXT_CONFLICT,
  NEXT_CONFLICT_FAILED,
  NEXT_ENGINE_OTHER,
  NEXT_NO_RUN,
  NO_SPEC_KNOWN,
  nextUnknownCriterion,
  nextUnknownTest,
  requirementsUnreadable,
  unknownCriterion,
  unknownTest,
} from "../texts.js";
import { openProject } from "./common.js";

const LIST_MAX = 5;

const fileOf = (testId: string): string => {
  const at = testId.indexOf("::");
  return at === -1 ? testId : testId.slice(0, at);
};

/** The test as `<file>::<name>`, a unique full name, or a file of a Known_Test (13.4). */
const resolveTest = (
  test: string,
  known: readonly string[],
): { ok: true; test: string } | { ok: false; message: string; example?: string } => {
  if (known.includes(test)) return { ok: true, test };
  const byName = known.filter((id) => id.slice(fileOf(id).length + 2) === test);
  if (byName.length === 1) return { ok: true, test: byName[0] as string };
  if (byName.length > 1) {
    return {
      ok: false,
      message: ambiguousTest(test, byName.slice(0, LIST_MAX), byName.length),
      example: byName[0] as string,
    };
  }
  const files = [...new Set(known.map(fileOf))].sort();
  if (files.includes(test)) return { ok: true, test };
  return {
    ok: false,
    message: unknownTest(test, files.slice(0, LIST_MAX)),
    ...(known[0] === undefined ? {} : { example: known[0] }),
  };
};

export const flagTestConflict = async (raw: unknown, ctx: ServerContext): Promise<ToolResult> => {
  const parsed = parseToolArgs("flag_test_conflict", raw);
  if (!parsed.ok) return parsed.error;
  const { test, criterion, explanation } = parsed.value;
  const project = openProject(ctx);
  if (!project.ok) return project.result;
  const { info } = project;

  const run = readRunFiles(info);
  const verdict = run.kind === "ok" ? run.verdict : undefined;
  const spec = ctx.defaultSpec ?? verdict?.metadata.specName;
  if (spec === undefined) {
    return guidingError("no-run", NO_SPEC_KNOWN, {
      example: { tool: "run_mutants", args: { scope: "promises" } },
      next: NEXT_NO_RUN,
    });
  }

  // 13.3: the criterion is one of the spec's own criteria.
  const requirementsPath = join(info.config.specDir, spec, REQUIREMENTS_FILE);
  let requirements: string;
  try {
    requirements = readFileSync(requirementsPath, "utf8");
  } catch {
    return guidingError("unknown-criterion", requirementsUnreadable(spec), {
      field: "criterion",
      next: NEXT_ENGINE_OTHER,
    });
  }
  const criteria = parseRequirements(requirements, requirementsPath);
  if (!criteria.ok || criteria.value.length === 0) {
    return guidingError("unknown-criterion", requirementsUnreadable(spec), {
      field: "criterion",
      next: NEXT_ENGINE_OTHER,
    });
  }
  const first = criteria.value[0]?.id ?? "";
  const last = criteria.value.at(-1)?.id ?? "";
  const found = criteria.value.find((c) => c.id === criterion);
  if (found === undefined) {
    return guidingError("unknown-criterion", unknownCriterion(criterion, spec, first, last), {
      field: "criterion",
      next: nextUnknownCriterion(spec, first, last),
    });
  }

  // 13.4: the Known_Tests are the Baseline_Tests of the last run and the last failing baseline.
  const known = [
    ...(verdict?.baselineTests ?? []).map((t) => t.id as string),
    ...(readBaselineFailure(ctx.projectRoot)?.tests ?? []),
  ];
  const resolved = resolveTest(test, [...new Set(known)]);
  if (!resolved.ok) {
    return guidingError("unknown-test", resolved.message, {
      field: "test",
      next: nextUnknownTest(resolved.example),
    });
  }

  const view = readLockView(ctx.lockRoot, ctx.projectRoot);
  const locked = view.on && view.locked.has(fileOf(resolved.test));
  const id = createHash("sha256")
    .update(`${spec}\n${resolved.test}\n${criterion}\n${explanation}\n`)
    .digest("hex")
    .slice(0, 16);
  const appended = await appendConflict(ctx.projectRoot, {
    schemaVersion: 1,
    id,
    time: ctx.now().toISOString(),
    spec,
    test: resolved.test,
    criterion,
    criterionText: found.text,
    explanation,
    locked,
  });
  if (appended.kind === "invalid-line") {
    return guidingError("internal-error", conflictLogInvalid(CONFLICT_LOG_FILE, appended.line), {
      next: NEXT_CONFLICT_FAILED,
    });
  }
  if (appended.kind === "mutex") {
    ctx.log(appended.message);
    return guidingError("internal-error", conflictMutex(MCP_LOCK_FILE), {
      next: NEXT_CONFLICT_FAILED,
    });
  }
  const alreadyRecorded = appended.kind === "already-recorded";
  return toolResult(
    {
      recorded: true,
      id,
      test: resolved.test,
      criterion,
      locked,
      alreadyRecorded,
      next: NEXT_CONFLICT,
    },
    textLine(
      `Recorded conflict ${id}${alreadyRecorded ? " (already recorded)" : ""}: test ${resolved.test} against criterion ${criterion}${locked ? " (a locked test)" : ""}.`,
      NEXT_CONFLICT,
    ),
  );
};
