import { COLOR_TOKENS, LIT_EYE_COLOR } from "./creature.config.js";
import type { Level } from "./levels.js";
import type { CreatureState } from "./state.js";

/** Roles of the Living drawing of a Species. */
export type LivingRole =
  | "body"
  | "solid"
  | "limb"
  | "hatch"
  | "fine"
  | "mid"
  | "prop"
  | "curl"
  | "lines"
  | "ember"
  | "ctx"
  | "ctxfine";

/** Roles of the Skeleton of a Species. */
export type BoneRole = "bone" | "boneI" | "socket" | "twin" | "twinfine" | "ctx";

export type PaintRole = LivingRole | BoneRole;

/** One eye of the Drawing data: centre x, centre y, radius. */
export type Eye = readonly [x: number, y: number, r: number];

/** What a layer is drawn with. A missing field writes no attribute. */
export type Paint = {
  readonly fill: string;
  readonly stroke: string;
  readonly strokeWidth?: number;
  readonly dash?: string;
  readonly linecap?: "round";
  readonly linejoin?: "round";
};

type PartialByLevel = Readonly<Partial<Record<Level, number>>>;

const NONE = "none";
const { ink, bone, mist } = COLOR_TOKENS;

/** Stroke widths by level, from the table "Paint of the creatures". */
export const WIDTHS = {
  body: { L: 3, M: 4.2, S: 8.4 },
  prop: { L: 2.6, M: 3.6, S: 7 },
  limb: { L: 3, M: 4.2, S: 8.4 },
  mid: { L: 2.6, M: 3.4, S: 6.3 },
  fine: { L: 1.8, M: 2.6, S: 6.3 },
  ember: { L: 3, M: 4, S: 7 },
  ctx: { L: 2, M: 3, S: 6.3 },
  curl: { L: 2.2 },
  lines: { L: 3.2 },
  bones: { L: 1.8, M: 3.4, S: 6.3 },
  socket: { L: 1.8, M: 2.8 },
  edge: { L: 2, M: 3, S: 5 },
  ghost: { L: 2.6, M: 3.6, S: 7 },
} as const satisfies Readonly<Record<string, PartialByLevel>>;

/** Dashes by level. A dash of 0.1 with round caps draws a dot. */
export const DASHES = {
  ctx: { L: "7 6", M: "9 8", S: "13 11" },
  twin: { L: "4 4", M: "7 6", S: "11 9" },
  ghost: { L: "0.1 7", M: "0.1 9.5", S: "0.1 15" },
} as const satisfies Readonly<Record<string, Readonly<Record<Level, string>>>>;

const width = (table: PartialByLevel, level: Level): number | undefined => table[level];

function stroked(
  fill: string,
  stroke: string,
  strokeWidth: number | undefined,
  extra: Pick<Paint, "dash" | "linecap" | "linejoin"> = {},
): Paint | undefined {
  if (strokeWidth === undefined) return undefined;
  return { fill, stroke, strokeWidth, ...extra };
}

const ROUND_BOTH = { linecap: "round", linejoin: "round" } as const;
const ROUND_JOIN = { linejoin: "round" } as const;
const ROUND_CAP = { linecap: "round" } as const;

function ctxPaint(level: Level): Paint {
  return {
    fill: NONE,
    stroke: mist,
    strokeWidth: WIDTHS.ctx[level],
    dash: DASHES.ctx[level],
    ...ROUND_CAP,
  };
}

function survivorPaint(
  role: PaintRole,
  level: Level,
  patternId: string,
  closedEye: boolean,
): Paint | undefined {
  switch (role) {
    case "ctx":
      return ctxPaint(level);
    case "ctxfine":
      return stroked(NONE, mist, width(WIDTHS.fine, level), ROUND_CAP);
    case "body":
      return stroked(ink, bone, width(WIDTHS.body, level), ROUND_JOIN);
    case "solid":
      return stroked(bone, bone, width(WIDTHS.body, level), ROUND_JOIN);
    case "limb":
      return stroked(NONE, bone, width(WIDTHS.limb, level), ROUND_BOTH);
    case "fine":
      return stroked(NONE, bone, width(WIDTHS.fine, level), ROUND_BOTH);
    case "mid":
      return stroked(NONE, bone, width(WIDTHS.mid, level), ROUND_BOTH);
    case "prop":
      return stroked(ink, bone, width(WIDTHS.prop, level), ROUND_JOIN);
    case "curl":
      return stroked(ink, bone, width(WIDTHS.curl, level), ROUND_JOIN);
    case "lines":
      return stroked(NONE, bone, width(WIDTHS.lines, level), ROUND_CAP);
    case "ember":
      return stroked(
        NONE,
        closedEye ? bone : LIT_EYE_COLOR,
        width(WIDTHS.ember, level),
        ROUND_BOTH,
      );
    case "hatch":
      return level === "S" ? undefined : { fill: `url(#${patternId})`, stroke: NONE };
    default:
      return undefined;
  }
}

function killedPaint(role: PaintRole, level: Level): Paint | undefined {
  const bones = width(WIDTHS.bones, level);
  switch (role) {
    case "bone":
      return stroked(NONE, bone, bones, ROUND_BOTH);
    case "boneI":
      return stroked(ink, bone, bones, ROUND_BOTH);
    case "socket":
      return stroked(ink, bone, width(WIDTHS.socket, level));
    case "twin":
      return stroked(NONE, mist, bones, { dash: DASHES.twin[level], ...ROUND_BOTH });
    case "twinfine":
      return stroked(NONE, mist, bones);
    case "ctx":
      return ctxPaint(level);
    default:
      return undefined;
  }
}

function inTheDarkPaint(role: PaintRole, level: Level): Paint | undefined {
  switch (role) {
    case "body":
    case "solid":
    case "prop":
      return stroked(mist, ink, WIDTHS.edge[level], ROUND_JOIN);
    case "limb":
      return stroked(NONE, mist, WIDTHS.limb[level], ROUND_BOTH);
    case "mid":
      return stroked(NONE, mist, WIDTHS.mid[level], ROUND_BOTH);
    case "ctx":
      return ctxPaint(level);
    default:
      return undefined;
  }
}

function ghostPaint(role: PaintRole, level: Level): Paint | undefined {
  switch (role) {
    case "body":
    case "solid":
    case "prop":
    case "limb":
    case "mid":
      return {
        fill: NONE,
        stroke: mist,
        strokeWidth: WIDTHS.ghost[level],
        dash: DASHES.ghost[level],
        ...ROUND_CAP,
      };
    case "ctx":
      return ctxPaint(level);
    default:
      return undefined;
  }
}

/**
 * Paint of one layer, or `undefined` when the role is not drawn in this state
 * and level. `closedEye` draws the role ember in bone (Closed-eye survivor).
 */
export function layerPaint(
  role: PaintRole,
  state: CreatureState,
  level: Level,
  patternId: string,
  closedEye = false,
): Paint | undefined {
  switch (state) {
    case "survivor":
      return survivorPaint(role, level, patternId, closedEye);
    case "killed":
      return killedPaint(role, level);
    case "in-the-dark":
      return inTheDarkPaint(role, level);
    case "ghost":
      return ghostPaint(role, level);
    default:
      return undefined;
  }
}

/** Smallest radius of an eye that gets a ring at level M. */
const RING_FROM_RADIUS_AT_M = 8;

const HALO_GROWTH: Readonly<Record<Level, number>> = { L: 0, M: 2, S: 3.5 };

export type EyeGeometry = {
  /** Present for a large eye: a circle filled in ink, stroked in ember. */
  readonly ring?: {
    readonly cx: number;
    readonly cy: number;
    readonly r: number;
    readonly strokeWidth: number;
  };
  /** Present for a small eye: a disc filled in ink around the pupil. */
  readonly halo?: { readonly cx: number; readonly cy: number; readonly r: number };
  readonly pupil: {
    readonly dataKind: "eye";
    readonly cx: number;
    readonly cy: number;
    readonly r: number;
  };
};

/** Geometry of the open eyes of a survivor at a level: one entry per eye, in order. */
export function eyeGeometry(eyes: readonly Eye[], level: Level): readonly EyeGeometry[] {
  return eyes.map(([cx, cy, r]) => {
    const large = level === "L" || (level === "M" && r >= RING_FROM_RADIUS_AT_M);
    if (large) {
      const pupilR = level === "L" ? Math.round(0.45 * r * 2) / 2 : 0.5 * r;
      return {
        ring: { cx, cy, r, strokeWidth: WIDTHS.edge[level] },
        pupil: { dataKind: "eye", cx, cy, r: pupilR },
      };
    }
    return {
      halo: { cx, cy, r: r + HALO_GROWTH[level] },
      pupil: { dataKind: "eye", cx, cy, r },
    };
  });
}

const round1 = (n: number): number => Math.round(n * 10) / 10;

/** The lid of a closed eye: one quadratic curve centred on the eye. */
export function lidPath([x, y, r]: Eye): string {
  return `M${round1(x - 0.9 * r)} ${round1(y)} Q${round1(x)} ${round1(y + 0.8 * r)} ${round1(x + 0.9 * r)} ${round1(y)}`;
}

/** Stroke width of a lid at a level: the mid width. */
export function lidStrokeWidth(level: Level): number {
  return WIDTHS.mid[level];
}
