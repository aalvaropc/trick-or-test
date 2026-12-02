import type { Species } from "trick-or-test/report";
import type { SpeciesDrawing } from "./layers.js";

/** The Species that have Drawing data. A Species without an entry keeps the drawing of today. */
export const SPECIES_DRAWINGS: Partial<Record<Species, SpeciesDrawing>> = {};
