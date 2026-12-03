import type { Species } from "trick-or-test/report";
import { COLOR_TOKENS, VIEW_BOX } from "./creature.config.js";
import { drawLayers } from "./draw-layers.js";
import { escapeXml } from "./escape-xml.js";
import { glyphFor } from "./glyph.js";
import { hatchId } from "./hatch.js";
import { isPlate, levelFor } from "./levels.js";
import { SPECIES_DRAWINGS } from "./species-drawings.js";
import type { CreatureState } from "./state.js";

/** The parts of a mutant that the structure needs. All optional: a missing part never throws. */
export type CreatureMutant = {
  file?: string | undefined;
  location?: { start: { line: number } } | undefined;
  /** Code before and after the change. For Oathbreaker the replacement is the criterion id. */
  original?: string | undefined;
  replacement?: string | undefined;
  /** Criterion id. Drawn as the glyph of an Oathbreaker; ignored by every other species. */
  requirement?: string | undefined;
};

/**
 * Options of `creature`. `closedEyeSurvivor` draws a survivor's eyes as closed lids; other states
 * ignore it. `glyph: false` draws no glyph, for a drawing that stands for no bug (62.4); absent or
 * `true`, the output is the one without options.
 */
export type CreatureOptions = {
  closedEyeSurvivor?: boolean | undefined;
  glyph?: boolean | undefined;
};

function titleOf(species: Species, state: CreatureState, mutant: CreatureMutant): string {
  const file = mutant.file;
  const line = mutant.location?.start.line;
  const where =
    typeof file === "string" && file !== "" && typeof line === "number" && Number.isFinite(line)
      ? `${file}:${line}`
      : "unknown location";
  return `${species}, ${state}: ${where}`;
}

const GLYPH_FILL: Readonly<Record<CreatureState, string>> = {
  survivor: COLOR_TOKENS.bone,
  killed: COLOR_TOKENS.bone,
  "in-the-dark": COLOR_TOKENS.ink,
  ghost: COLOR_TOKENS.mist,
};

/**
 * Structure of one creature as an SVG string. Pure and deterministic.
 * Every Species is drawn from its Drawing data, at the level of the render size;
 * the seed decides only the identifier of the hatch pattern.
 */
export function creature(
  species: Species,
  seed: string,
  state: CreatureState,
  mutant: CreatureMutant,
  renderSize?: number,
  options?: CreatureOptions,
): string {
  const drawing = SPECIES_DRAWINGS[species];
  const level = levelFor(renderSize, state);
  const layers = state === "killed" ? drawing.bones[level] : drawing.live[level];
  const closedEye = state === "survivor" && options?.closedEyeSurvivor === true;
  const body = drawLayers(layers, state, level, hatchId(seed, level), closedEye);
  const { minX, minY, width, height } = VIEW_BOX;
  let glyph = "";
  if (isPlate(renderSize) && options?.glyph !== false) {
    const text =
      species === "Oathbreaker" && mutant.requirement !== undefined
        ? mutant.requirement
        : glyphFor(species, mutant.original, mutant.replacement) || "?";
    const [x, y] = drawing.glyph;
    glyph = `<text data-glyph="true" x="${x}" y="${y}" text-anchor="middle" dominant-baseline="central" font-family="JetBrains Mono, monospace" font-size="14" fill="${GLYPH_FILL[state]}" stroke="none">${escapeXml(text)}</text>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" role="img" viewBox="${minX} ${minY} ${width} ${height}"><title>${escapeXml(titleOf(species, state, mutant))}</title>${body}${glyph}</svg>`;
}
