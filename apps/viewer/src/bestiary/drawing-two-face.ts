import type { Layer, SpeciesDrawing } from "./layers.js";
import type { BoneRole, LivingRole } from "./paint.js";

const live = (role: LivingRole, d: string): Layer<LivingRole> => ({ role, d });
const bone = (role: BoneRole, d: string): Layer<BoneRole> => ({ role, d });

const LIMBS = "M80 150 L76 178 L62 180 M120 162 L124 186 L138 188";
const BODY_RIGHT_LM =
  "M100 54 A56 56 0 0 1 150 84 L153 96 L170 112 L156 116 L159 122 L154 126 L158 131 L159 141 Q154 150 138 152 A56 56 0 0 1 100 166 Z";
const BODY_LEFT_LM =
  "M100 42 A56 56 0 0 0 50 72 L47 84 L30 100 L44 104 L41 110 L46 114 L42 119 L41 129 Q46 138 62 140 A56 56 0 0 0 100 154 Z";
const HATCH = "M100 132 L151.5 132 A56 56 0 0 1 100 166 Z";

const LIVE_LARGE: readonly Layer<LivingRole>[] = [
  live("limb", LIMBS),
  live("solid", BODY_LEFT_LM),
  live("body", BODY_RIGHT_LM),
  live("hatch", HATCH),
  {
    role: "eyes",
    eyes: [
      [70, 80, 10],
      [130, 92, 10],
    ],
  },
];

const LIVE_SMALL: readonly Layer<LivingRole>[] = [
  live("limb", LIMBS),
  live(
    "solid",
    "M100 42 A56 56 0 0 0 50 72 L47 82 L28 101 L44 106 L40 128 Q46 138 62 140 A56 56 0 0 0 100 154 Z",
  ),
  live(
    "body",
    "M100 54 A56 56 0 0 1 150 84 L153 94 L172 113 L156 118 L160 140 Q154 150 138 152 A56 56 0 0 1 100 166 Z",
  ),
  {
    role: "eyes",
    eyes: [
      [70, 80, 9],
      [130, 92, 9],
    ],
  },
];

const BONE_LEFT = "M95 44 C62 44 42 68 42 98 C42 118 50 130 62 136 L62 152 L95 152 Z";
const BONE_RIGHT = "M105 56 C138 56 158 80 158 110 C158 130 150 142 138 148 L138 164 L105 164 Z";
const SOCKETS =
  "M63 78 A9 9 0 1 0 81 78 A9 9 0 1 0 63 78 Z M119 90 A9 9 0 1 0 137 90 A9 9 0 1 0 119 90 Z";

const BONES_LARGE: readonly Layer<BoneRole>[] = [
  bone("bone", BONE_LEFT),
  bone("bone", BONE_RIGHT),
  bone("socket", SOCKETS),
  bone("bone", "M95 100 L86 112 L95 112 M105 112 L114 124 L105 124"),
  bone(
    "bone",
    "M62 136 L95 136 M70 136 L70 144 M78 136 L78 144 M86 136 L86 144 M105 148 L138 148 M114 148 L114 156 M122 148 L122 156 M130 148 L130 156",
  ),
  bone("bone", "M79 157 L76 178 M73 181 L61 182 M121 169 L124 186 M127 189 L139 190"),
];

const BONES_MEDIUM: readonly Layer<BoneRole>[] = [
  bone("bone", BONE_LEFT),
  bone("bone", BONE_RIGHT),
  bone("socket", SOCKETS),
  bone("bone", "M79 158 L76 181 M121 170 L124 190"),
];

const BONES_SMALL: readonly Layer<BoneRole>[] = [
  bone("bone", "M88 44 C60 44 42 68 42 98 C42 118 50 130 62 136 L62 152 L88 152"),
  bone("bone", "M112 56 C140 56 158 80 158 110 C158 130 150 142 138 148 L138 164 L112 164"),
  bone("bone", "M78 162 L74 186 M122 174 L126 194"),
];

/** Two faces looking opposite ways: the Drawing data of the Species. */
export const TWO_FACE_DRAWING: SpeciesDrawing = {
  live: { L: LIVE_LARGE, M: LIVE_LARGE, S: LIVE_SMALL },
  bones: { L: BONES_LARGE, M: BONES_MEDIUM, S: BONES_SMALL },
  glyph: [126, 120],
};
