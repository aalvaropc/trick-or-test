import type { Level } from "./levels.js";
import type { BoneRole, Eye, LivingRole } from "./paint.js";

export type { BoneRole, Eye, Level, LivingRole };

/** One layer of a drawing: a path of one role, or the eyes of the creature. */
export type Layer<R extends string> =
  | { readonly role: R; readonly d: string }
  | { readonly role: "eyes"; readonly eyes: readonly Eye[] };

/** The Drawing data of one Species. A bone list holds no `eyes` layer. */
export type SpeciesDrawing = {
  readonly live: Readonly<Record<Level, readonly Layer<LivingRole>[]>>;
  readonly bones: Readonly<Record<Level, readonly Layer<BoneRole>[]>>;
  /** Place of the glyph in the `viewBox`: x from 60 to 140, y from 80 to 120. */
  readonly glyph: readonly [x: number, y: number];
};
