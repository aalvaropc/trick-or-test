// The Tool `show_mutant` (mcp-server Requirement 12): one mutant of the last run, its criterion,
// change and proof, the tests that claim the criterion, and the test that `buildWitnessTest`
// writes for its witness. Read-only: the suggested test is never written by the server.
import { join, relative } from "node:path";
import { cutText } from "../../core/cut-text.js";
import { claimsOf, mutantChange, outcomeDifferences, witnessCall } from "../../core/mutant-view.js";
import { isRejectedStatus } from "../../core/rejected.js";
import { isSpecMutantId } from "../../core/run-scope.js";
import { suggestTestPath } from "../../core/suggest-test-path.js";
import type { CriterionId, Witness } from "../../core/types.js";
import { buildWitnessTest } from "../../core/witness-test.js";
import type { ServerContext } from "../context.js";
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
import { projectFiles, readSpecMutants } from "../run-files.js";
import { parseToolArgs } from "../schemas.js";
import {
  NEXT_MECHANICAL_SURVIVOR,
  NEXT_REJECTED,
  NEXT_UNKNOWN_MUTANT,
  nextKilled,
  nextNoSuggestion,
  nextWriteFromWitness,
  nextWriteSuggested,
  RULES_MECHANICAL,
  RULES_SPEC,
  unknownMutant,
} from "../texts.js";
import { openLastRun } from "./last-run.js";

export const DIFFERS_CAP = 10;
export const CLAIMED_BY_CAP = 5;
const CRITERION_TEXT_MAX = 300;
const EMPTY_CHANGE = { file: "", line: 0, original: "", mutated: "" };

const setCodeNull: Dropper = (s) => {
  const suggested = s.suggestedTest as { path: string; code: string | null } | null;
  if (suggested === null || suggested.code === null) return undefined;
  return { ...s, suggestedTest: { ...suggested, code: null } };
};
const dropLastClaim: Dropper = (s) => {
  const claims = s.claimedBy as unknown[];
  return claims.length === 0 ? undefined : { ...s, claimedBy: claims.slice(0, -1) };
};
const dropLastDifference: Dropper = (s) => {
  const proof = s.proof as { call: string; differs: unknown[] } | null;
  if (proof === null || proof.differs.length === 0) return undefined;
  return { ...s, proof: { ...proof, differs: proof.differs.slice(0, -1) } };
};

export const showMutant = async (raw: unknown, ctx: ServerContext): Promise<ToolResult> => {
  const parsed = parseToolArgs("show_mutant", raw);
  if (!parsed.ok) return parsed.error;
  const { id } = parsed.value;
  const opened = openLastRun(ctx);
  if (!opened.ok) return opened.result;
  const { info, verdict, report, stale } = opened.run;

  const mutant = verdict.mutants.find((m) => m.id === id);
  if (mutant === undefined) {
    return guidingError("unknown-mutant", unknownMutant(id), {
      field: "id",
      example: { tool: "list_survivors", args: { kind: "promise" } },
      next: NEXT_UNKNOWN_MUTANT,
    });
  }

  const killedNext = nextKilled(mutant.killingTests.length);
  const isKilled = mutant.status === "Killed" || mutant.status === "Timeout";

  if (!isSpecMutantId(mutant.id)) {
    const structured: Structured = {
      id,
      status: mutant.status,
      stale,
      species: mutant.species,
      criterion: null,
      change: mutantChange(report, id) ?? EMPTY_CHANGE,
      proof: null,
      claimedBy: [],
      suggestedTest: null,
      rules: [...RULES_MECHANICAL],
      next: isKilled ? killedNext : NEXT_MECHANICAL_SURVIVOR,
    };
    const fitted = fitToBudget(structured, []);
    const next = fitted.structured.next as string;
    return toolResult(
      fitted.structured,
      textLine(
        `${id} (${mutant.status}), mechanical mutant ${mutant.species} in ${(structured.change as { file: string }).file}.`,
        next,
      ),
    );
  }

  const spec = verdict.metadata.specName ?? ctx.defaultSpec ?? "";
  const specMutant = readSpecMutants(info, spec).find((m) => m.id === id);
  const criterionId = mutant.requirement ?? "";
  const criterionText = verdict.coverage.find((c) => c.criterion === criterionId)?.text ?? "";
  const verdictWitness = verdict.witnesses[mutant.id];
  const witness: Witness | undefined =
    specMutant?.witness ??
    (verdictWitness === undefined
      ? undefined
      : (({ mutatedOutcome: _m, ...rest }) => rest as Witness)(verdictWitness));

  let proof: Structured | null = null;
  let differsCut = false;
  if (witness !== undefined) {
    const expectation =
      "expectedError" in witness
        ? { expectedError: witness.expectedError }
        : { expected: witness.expected };
    const mutated = verdictWitness?.mutatedOutcome;
    const differs = capList(
      mutated === undefined ? [] : outcomeDifferences(expectation, mutated),
      DIFFERS_CAP,
    );
    differsCut = differs.cut;
    proof = { call: witnessCall(witness), differs: differs.items };
  }
  const claims = capList(claimsOf(verdict.baselineTests ?? [], criterionId), CLAIMED_BY_CAP);

  const path = suggestTestPath({
    criterion: criterionId,
    mutantId: id,
    testGlobs: info.testGlobs,
    existing: new Set(projectFiles(info)),
  });
  let suggestedTest: { path: string; code: string | null } | null = null;
  let refusedField: string | undefined;
  if (witness !== undefined) {
    const built = buildWitnessTest({
      witness,
      criterion: criterionId as CriterionId,
      testFile: path,
    });
    if (built.ok) suggestedTest = { path, code: built.value };
    else refusedField = built.error.field;
  }

  const structured: Structured = {
    id,
    status: mutant.status,
    stale,
    criterion: { id: criterionId, text: cutText(criterionText, CRITERION_TEXT_MAX) },
    change: mutantChange(report, id, specMutant) ?? EMPTY_CHANGE,
    proof,
    claimedBy: claims.items,
    suggestedTest,
    rules: [...RULES_SPEC],
  };
  const mutantFile = `${relative(info.root, join(info.config.mutantsDir, spec, `${id}.json`))
    .split("\\")
    .join("/")}`;
  const nextFor = (codeDropped: boolean): string =>
    isKilled
      ? killedNext
      : isRejectedStatus(mutant.status)
        ? NEXT_REJECTED
        : refusedField !== undefined
          ? nextNoSuggestion(refusedField)
          : codeDropped
            ? nextWriteFromWitness(mutantFile, path)
            : nextWriteSuggested(path);
  // The cut is made with the longer of the two possible Next_Steps in place, so the final one fits.
  const fitted = fitToBudget(
    { ...structured, next: nextFor(true) },
    [setCodeNull, dropLastClaim, dropLastDifference],
    { cut: differsCut || claims.cut },
  );
  const finalTest = fitted.structured.suggestedTest as { path: string; code: string | null } | null;
  const next = nextFor(finalTest?.code === null);
  const result: Structured = { ...fitted.structured, next };
  const differsShown = ((fitted.structured.proof as { differs: unknown[] } | null)?.differs ?? [])
    .length;
  return toolResult(
    result,
    textLine(
      `${id} (${mutant.status}) breaks criterion ${criterionId}; ${differsShown} difference(s) shown; suggested test ${path}.${fitted.truncated ? " Cut to fit the budget; the whole witness is in the spec mutant file." : ""}`,
      next,
    ),
  );
};
