import type { Species } from "trick-or-test/report";

/** The viewBox is the same for every species, seed and state. */
export const VIEW_BOX = { minX: 0, minY: 0, width: 200, height: 200 } as const;

/** Colour tokens of `.kiro/steering/bestiary.md`. No other colour value exists in the viewer's drawings. */
export const COLOR_TOKENS = {
  ink: "#0C0E12",
  bone: "#E9E2D0",
  amber: "#F2B544",
  verdigris: "#4CC38A",
  mist: "#7A8699",
  ember: "#E5484D",
} as const;

/** The lit-eye colour of a survivor. */
export const LIT_EYE_COLOR = COLOR_TOKENS.ember;

export const SPECIES_LIST: readonly Species[] = [
  "Borderling",
  "Miscount",
  "Two-Face",
  "Hollow",
  "Impostor",
  "Oathbreaker",
  "Unclassified",
];
