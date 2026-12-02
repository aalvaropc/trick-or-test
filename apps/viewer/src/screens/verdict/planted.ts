import type { RunModel } from "../../loader/run-model.js";

export type PlantedCounts = {
  total: number;
  caught: number;
  gotThrough: number;
  inTheDark: number;
  survivors: number;
};

/**
 * Counts over planted bugs only: Mutants that carry a criterion id. A ghost and a
 * not-counted Mutant are not planted bugs. A Timeout is already `killed` in the Run_Model.
 * Reads the Mutants, never `mutantCounts`.
 */
export function plantedCounts(model: RunModel): PlantedCounts {
  let caught = 0;
  let survivors = 0;
  let inTheDark = 0;
  for (const m of model.mutants) {
    if (m.requirement === undefined) continue;
    if (m.state === "killed") caught += 1;
    else if (m.state === "survivor") survivors += 1;
    else if (m.state === "in-the-dark") inTheDark += 1;
  }
  const gotThrough = survivors + inTheDark;
  return { total: caught + gotThrough, caught, gotThrough, inTheDark, survivors };
}
