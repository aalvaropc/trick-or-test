import type { Species } from "trick-or-test/report";
import { LEGEND_TEXT } from "../bestiary/counts.js";

/**
 * The Kind of change text for any Species (33.6, 33.13), including one absent from the Run.
 * It reads the table that computeSpeciesLegend already uses, so the two never differ.
 */
export function kindOfChangeText(species: Species): string {
  return LEGEND_TEXT[species].type;
}
