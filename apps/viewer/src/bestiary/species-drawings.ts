import type { Species } from "trick-or-test/report";
import { HOLLOW_DRAWING } from "./drawing-hollow.js";
import { OATHBREAKER_DRAWING } from "./drawing-oathbreaker.js";
import { TWO_FACE_DRAWING } from "./drawing-two-face.js";
import type { SpeciesDrawing } from "./layers.js";

/** The Species that have Drawing data. A Species without an entry keeps the drawing of today. */
export const SPECIES_DRAWINGS: Partial<Record<Species, SpeciesDrawing>> = {
  Hollow: HOLLOW_DRAWING,
  Oathbreaker: OATHBREAKER_DRAWING,
  "Two-Face": TWO_FACE_DRAWING,
};
