import type { Species } from "trick-or-test/report";
import { BORDERLING_DRAWING } from "./drawing-borderling.js";
import { HOLLOW_DRAWING } from "./drawing-hollow.js";
import { MISCOUNT_DRAWING } from "./drawing-miscount.js";
import { OATHBREAKER_DRAWING } from "./drawing-oathbreaker.js";
import { TWO_FACE_DRAWING } from "./drawing-two-face.js";
import type { SpeciesDrawing } from "./layers.js";

/** The Species that have Drawing data. A Species without an entry keeps the drawing of today. */
export const SPECIES_DRAWINGS: Partial<Record<Species, SpeciesDrawing>> = {
  Borderling: BORDERLING_DRAWING,
  Hollow: HOLLOW_DRAWING,
  Miscount: MISCOUNT_DRAWING,
  Oathbreaker: OATHBREAKER_DRAWING,
  "Two-Face": TWO_FACE_DRAWING,
};
