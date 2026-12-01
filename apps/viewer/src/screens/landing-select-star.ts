import type { VerdictWitness } from "trick-or-test/report";
import type { RunModel } from "../loader/run-model.js";

export type Star = {
  id: string;
  criterionId: string;
  requirement: { requirement: number; title: string };
  witness: VerdictWitness | undefined;
  file: string;
  line: number;
  original: string;
  replacement: string;
  killingTests: readonly string[];
};

/** N, M, K, A and B of the requirements. */
export type Numbers = {
  baseline: number;
  newTests: number;
  killed: number;
  guardedBefore: number;
  guardedAfter: number;
};

export type SelectStarResult = { ok: true; star: Star; numbers: Numbers } | { ok: false };

const NOT_OK: SelectStarResult = { ok: false };

const countGuarded = (run: RunModel): number =>
  (run.verdict?.coverage ?? []).filter((c) => c.status === "guarded").length;

/**
 * Single gate for criteria 1.1, 1.2, 2.10 and 3.13. Pure. A ghost is neither surviving nor killed,
 * and a Timeout counts as killed.
 */
export function selectStar(before: RunModel, after: RunModel): SelectStarResult {
  const beforeVerdict = before.verdict;
  const afterVerdict = after.verdict;
  if (beforeVerdict === undefined || afterVerdict === undefined) return NOT_OK;

  const afterById = new Map(afterVerdict.mutants.map((m) => [m.id as string, m]));
  const candidates = new Map<string, { criterionId: string; killingTests: readonly string[] }>();
  for (const m of beforeVerdict.mutants) {
    if (m.status !== "Survived" || m.requirement === undefined) continue;
    const later = afterById.get(m.id);
    if (later === undefined || (later.status !== "Killed" && later.status !== "Timeout")) continue;
    candidates.set(m.id, { criterionId: m.requirement, killingTests: later.killingTests });
  }
  if (candidates.size !== 1) return NOT_OK;
  const [entry] = [...candidates];
  if (entry === undefined) return NOT_OK;
  const [id, { criterionId, killingTests }] = entry;

  const beforeTests = beforeVerdict.baselineTests ?? [];
  const afterTests = afterVerdict.baselineTests ?? [];
  if (beforeTests.length === 0) return NOT_OK;

  const beforeIds = new Set(beforeTests.map((t) => t.id as string));
  const newTests = afterTests.filter((t) => !beforeIds.has(t.id));
  if (newTests.length === 0) return NOT_OK;
  const killing = new Set<string>(killingTests);
  const killed = newTests.filter((t) => killing.has(t.id)).length;

  const requirementNumber = Number.parseInt(criterionId.split(".")[0] ?? "", 10);
  const requirement = (beforeVerdict.requirements ?? []).find(
    (r) => r.requirement === requirementNumber,
  );
  if (requirement === undefined) return NOT_OK;

  const mutant = before.mutants.find((m) => m.id === id);
  if (mutant === undefined) return NOT_OK;
  const line: unknown = mutant.location?.start?.line;
  if (typeof line !== "number" || !Number.isInteger(line) || line < 1) return NOT_OK;

  return {
    ok: true,
    star: {
      id,
      criterionId,
      requirement: { requirement: requirement.requirement, title: requirement.title },
      witness: beforeVerdict.witnesses[id as keyof typeof beforeVerdict.witnesses],
      file: mutant.file,
      line,
      original: mutant.original ?? "",
      replacement: mutant.replacement ?? "",
      killingTests,
    },
    numbers: {
      baseline: beforeTests.length,
      newTests: newTests.length,
      killed,
      guardedBefore: countGuarded(before),
      guardedAfter: countGuarded(after),
    },
  };
}
