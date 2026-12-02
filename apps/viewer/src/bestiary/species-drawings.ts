import type { Species } from "trick-or-test/report";
import { BORDERLING_DRAWING } from "./drawing-borderling.js";
import { HOLLOW_DRAWING } from "./drawing-hollow.js";
import { IMPOSTOR_DRAWING } from "./drawing-impostor.js";
import { MISCOUNT_DRAWING } from "./drawing-miscount.js";
import { OATHBREAKER_DRAWING } from "./drawing-oathbreaker.js";
import { TWO_FACE_DRAWING } from "./drawing-two-face.js";
import { UNCLASSIFIED_DRAWING } from "./drawing-unclassified.js";
import type { SpeciesDrawing } from "./layers.js";

/** The Drawing data of every Species. */
export const SPECIES_DRAWINGS: Readonly<Record<Species, SpeciesDrawing>> = {
  Borderling: BORDERLING_DRAWING,
  Hollow: HOLLOW_DRAWING,
  Impostor: IMPOSTOR_DRAWING,
  Miscount: MISCOUNT_DRAWING,
  Oathbreaker: OATHBREAKER_DRAWING,
  "Two-Face": TWO_FACE_DRAWING,
  Unclassified: UNCLASSIFIED_DRAWING,
};
