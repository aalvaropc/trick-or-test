import type { PlantedCounts } from "./planted.js";

/** The text of the single `<h1>` of a Verdict with a Verdict_File. One string, no markup. */
export function verdictHeadline(counts: PlantedCounts): string {
  const { total, caught, gotThrough } = counts;
  if (total === 0) return "No planted bug was counted.";
  const noun = total === 1 ? "planted bug" : "planted bugs";
  const second =
    gotThrough === 0
      ? "None got through."
      : gotThrough === 1
        ? "One got through."
        : `${gotThrough} got through.`;
  return `${caught} of ${total} ${noun} caught. ${second}`;
}
