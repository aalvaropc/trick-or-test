import { SPECIES_TABLE } from "../../bestiary/species.js";
import type { RunModel } from "../../loader/run-model.js";

const SPECIES_ORDER: readonly string[] = [
  ...SPECIES_TABLE.map((row) => row.species),
  "Unclassified",
];

/**
 * Reorders a Newly caught list (31.9), for every list, a Long list or not: planted bugs first
 * (by their Criterion's position in the coverage list of the open Run), then strays (by Species
 * order, Unclassified last), then ids the Run does not hold. Ids of the same group keep their
 * input order. A permutation of the input; never drops or adds an id.
 */
export const orderKilledList = (ids: readonly string[], run: RunModel): string[] => {
  const coverage = run.verdict?.coverage ?? [];
  const criterionPosition = new Map<string, number>();
  coverage.forEach((entry, index) => {
    if (!criterionPosition.has(entry.criterion)) criterionPosition.set(entry.criterion, index);
  });
  const mutantById = new Map(run.mutants.map((m) => [m.id, m]));

  const rank = (id: string): [number, number] => {
    const mutant = mutantById.get(id);
    if (mutant === undefined) return [2, 0];
    const position =
      mutant.requirement === undefined ? undefined : criterionPosition.get(mutant.requirement);
    if (position !== undefined) return [0, position];
    const species = SPECIES_ORDER.indexOf(mutant.species);
    return [1, species === -1 ? SPECIES_ORDER.length : species];
  };

  return ids
    .map((id, index) => ({ id, index, rank: rank(id) }))
    .sort((a, b) => a.rank[0] - b.rank[0] || a.rank[1] - b.rank[1] || a.index - b.index)
    .map(({ id }) => id);
};
