import { COLOR_TOKENS } from "./creature.config.js";
import type { Level } from "./levels.js";
import { fnv1a32 } from "./prng.js";

/** Pattern size and line width by level. Level S has no hatch. */
const HATCH: Readonly<Partial<Record<Level, { size: number; strokeWidth: number }>>> = {
  L: { size: 7, strokeWidth: 1.2 },
  M: { size: 11, strokeWidth: 2 },
};

/** The seed decides only this identifier: `shade-<hash in hexadecimal>-<level>`. */
export function hatchId(seed: string, level: Level): string {
  return `shade-${fnv1a32(seed).toString(16)}-${level}`;
}

/** The `<defs>` with the hatch pattern of a level, or an empty string at level S. */
export function hatchDefs(id: string, level: Level): string {
  const hatch = HATCH[level];
  if (hatch === undefined) return "";
  const { size, strokeWidth } = hatch;
  return (
    `<defs><pattern id="${id}" width="${size}" height="${size}" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">` +
    `<line x1="0" y1="0" x2="0" y2="${size}" stroke="${COLOR_TOKENS.mist}" stroke-width="${strokeWidth}"/>` +
    `</pattern></defs>`
  );
}
