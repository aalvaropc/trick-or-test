import { COLOR_TOKENS, LIT_EYE_COLOR } from "./creature.config.js";
import { hatchDefs } from "./hatch.js";
import type { BoneRole, Layer, Level, LivingRole } from "./layers.js";
import type { Eye, Paint, PaintRole } from "./paint.js";
import { eyeGeometry, layerPaint, lidPath, lidStrokeWidth } from "./paint.js";
import type { CreatureState } from "./state.js";

function pathMarkup(role: string, d: string, paint: Paint): string {
  let out = `<path data-kind="${role}" d="${d}" fill="${paint.fill}" stroke="${paint.stroke}"`;
  if (paint.strokeWidth !== undefined) out += ` stroke-width="${paint.strokeWidth}"`;
  if (paint.dash !== undefined) out += ` stroke-dasharray="${paint.dash}"`;
  if (paint.linecap !== undefined) out += ` stroke-linecap="${paint.linecap}"`;
  if (paint.linejoin !== undefined) out += ` stroke-linejoin="${paint.linejoin}"`;
  return `${out}/>`;
}

function openEyes(eyes: readonly Eye[], level: Level): string {
  return eyeGeometry(eyes, level)
    .map(({ ring, halo, pupil }) => {
      let out = "";
      if (ring !== undefined) {
        out += `<circle cx="${ring.cx}" cy="${ring.cy}" r="${ring.r}" fill="${COLOR_TOKENS.ink}" stroke="${LIT_EYE_COLOR}" stroke-width="${ring.strokeWidth}"/>`;
      }
      if (halo !== undefined) {
        out += `<circle cx="${halo.cx}" cy="${halo.cy}" r="${halo.r}" fill="${COLOR_TOKENS.ink}"/>`;
      }
      return `${out}<circle data-kind="eye" fill="${LIT_EYE_COLOR}" cx="${pupil.cx}" cy="${pupil.cy}" r="${pupil.r}"/>`;
    })
    .join("");
}

function closedEyes(eyes: readonly Eye[], level: Level): string {
  const width = lidStrokeWidth(level);
  return eyes
    .map(
      (eye) =>
        `<path data-kind="eye" d="${lidPath(eye)}" fill="none" stroke="${COLOR_TOKENS.bone}" stroke-width="${width}" stroke-linecap="round"/>`,
    )
    .join("");
}

/**
 * Markup of a drawing: the `<defs>` with the hatch pattern when a drawn layer
 * is a hatch layer, then the layers in order. A layer that `layerPaint` does
 * not paint in this state and level is skipped. Eyes are drawn for the state
 * survivor only: open, or as lids when `closedEye` is set.
 */
export function drawLayers(
  layers: readonly Layer<LivingRole>[] | readonly Layer<BoneRole>[],
  state: CreatureState,
  level: Level,
  patternId: string,
  closedEye: boolean,
): string {
  const closed = state === "survivor" && closedEye;
  let defs = "";
  let body = "";
  for (const layer of layers) {
    if (layer.role === "eyes") {
      if (state !== "survivor" || !("eyes" in layer)) continue;
      body += closed ? closedEyes(layer.eyes, level) : openEyes(layer.eyes, level);
      continue;
    }
    if (!("d" in layer)) continue;
    const paint = layerPaint(layer.role as PaintRole, state, level, patternId, closed);
    if (paint === undefined) continue;
    if (layer.role === "hatch") defs = hatchDefs(patternId, level);
    body += pathMarkup(layer.role, layer.d, paint);
  }
  return defs + body;
}
