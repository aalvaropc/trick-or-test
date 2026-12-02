import type { CreatureState } from "./state.js";

export type Level = "L" | "M" | "S";

/** Smallest render size, in CSS pixels, that gets the medium drawing. */
const MEDIUM_FROM = 80;
/** Smallest render size, in CSS pixels, that gets the large drawing and the glyph plate. */
const LARGE_FROM = 200;

/**
 * Level of a drawing from its render size. An absent or non-finite size reads
 * as absent and gives L. Zero and negative sizes give S.
 */
export function sizeLevel(renderSize: number | undefined): Level {
  if (renderSize === undefined || !Number.isFinite(renderSize)) return "L";
  if (renderSize >= LARGE_FROM) return "L";
  if (renderSize >= MEDIUM_FROM) return "M";
  return "S";
}

/** The level for a state: in the dark and ghost never go above M. */
export function levelFor(renderSize: number | undefined, state: CreatureState): Level {
  const level = sizeLevel(renderSize);
  if (level === "L" && (state === "in-the-dark" || state === "ghost")) return "M";
  return level;
}

/** True when the drawing is large enough to carry its glyph. */
export function isPlate(renderSize: number | undefined): boolean {
  return sizeLevel(renderSize) === "L";
}
