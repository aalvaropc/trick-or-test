import type { Layer, SpeciesDrawing } from "./layers.js";
import type { BoneRole, LivingRole } from "./paint.js";

const live = (role: LivingRole, d: string): Layer<LivingRole> => ({ role, d });
const bone = (role: BoneRole, d: string): Layer<BoneRole> => ({ role, d });

const LEGS = "M30 166 L26 184 M52 152 L48 172 M78 136 L74 158 M108 119 L104 144";
const ANTENNAE = "M158 55 L166 34 M169 64 L190 52";
const SEGMENTS =
  "M22 156 A12 12 0 1 0 46 156 A12 12 0 1 0 22 156 Z M42 140 A14 14 0 1 0 70 140 A14 14 0 1 0 42 140 Z M66 122 A16 16 0 1 0 98 122 A16 16 0 1 0 66 122 Z M93 102 A19 19 0 1 0 131 102 A19 19 0 1 0 93 102 Z M124 76 A24 24 0 1 0 172 76 A24 24 0 1 0 124 76 Z";
const HATCH = "M126.2 86 A24 24 0 0 0 169.8 86 Z";

const LIVE_LARGE: readonly Layer<LivingRole>[] = [
  live("limb", LEGS),
  live("limb", ANTENNAE),
  live("body", SEGMENTS),
  live("hatch", HATCH),
  live(
    "fine",
    "M34 150 L34 162 M52 133 L52 147 M60 133 L60 147 M74 114 L74 130 M82 114 L82 130 M90 114 L90 130",
  ),
  {
    role: "eyes",
    eyes: [
      [139, 71, 9],
      [159, 67, 5.5],
    ],
  },
];

const LIVE_MEDIUM: readonly Layer<LivingRole>[] = [
  live("limb", LEGS),
  live("limb", ANTENNAE),
  live("body", SEGMENTS),
  live("hatch", HATCH),
  {
    role: "eyes",
    eyes: [
      [139, 71, 9],
      [159, 67, 5.5],
    ],
  },
];

const LIVE_SMALL: readonly Layer<LivingRole>[] = [
  live("limb", LEGS),
  live("body", SEGMENTS),
  {
    role: "eyes",
    eyes: [
      [139, 72, 9],
      [160, 67, 5],
    ],
  },
];

const SPINE_LARGE = "M22 165 L34 156 L56 140 L82 122 L99.5 110.3 M124.5 93.7 L130.5 88.6";
const SPINE_MEDIUM = "M22 165 L34 156 L56 140 L82 122 L112 102 L131 88";
const RIB_PAIRS_LARGE = "M28.2 147.9 L39.8 164.1 M48.5 129.5 L63.5 150.5 M72.7 109 L91.3 135";
const RIB_PAIRS_MEDIUM =
  "M28.2 147.9 L39.8 164.1 M48.5 129.5 L63.5 150.5 M72.7 109 L91.3 135 M101.6 87.4 L122.4 116.6";
const HEAD_RING = "M127 76 A21 21 0 1 0 169 76 A21 21 0 1 0 127 76 Z";
const SOCKETS =
  "M132.5 72 A7.5 7.5 0 1 0 147.5 72 A7.5 7.5 0 1 0 132.5 72 Z M153.5 68 A4.5 4.5 0 1 0 162.5 68 A4.5 4.5 0 1 0 153.5 68 Z";

const BONES_LARGE: readonly Layer<BoneRole>[] = [
  bone("bone", SPINE_LARGE),
  bone("bone", "M97 102 A15 15 0 1 0 127 102 A15 15 0 1 0 97 102 Z"),
  bone("bone", RIB_PAIRS_LARGE),
  bone("bone", ANTENNAE),
  bone("boneI", HEAD_RING),
  bone("socket", SOCKETS),
  bone("bone", "M139 89 L158 85 M144 88 L145 93 M149 87 L150 92 M154 86 L155 91"),
  bone("bone", "M29 172 L26 184 M51 158 L48 172 M77 143 L74 158 M106 128 L104 144"),
];

const BONES_MEDIUM: readonly Layer<BoneRole>[] = [
  bone("bone", SPINE_MEDIUM),
  bone("bone", RIB_PAIRS_MEDIUM),
  bone("bone", ANTENNAE),
  bone("boneI", HEAD_RING),
  bone("socket", SOCKETS),
];

const BONES_SMALL: readonly Layer<BoneRole>[] = [
  bone("bone", "M22 165 L34 156 L56 140 L82 122 L112 102 L128 90"),
  bone("bone", RIB_PAIRS_MEDIUM),
  bone("bone", "M128 76 A20 20 0 1 0 168 76 A20 20 0 1 0 128 76 Z"),
];

/** A centipede with an uneven count of legs: the Drawing data of the Species. */
export const MISCOUNT_DRAWING: SpeciesDrawing = {
  live: { L: LIVE_LARGE, M: LIVE_MEDIUM, S: LIVE_SMALL },
  bones: { L: BONES_LARGE, M: BONES_MEDIUM, S: BONES_SMALL },
  glyph: [112, 109],
};
