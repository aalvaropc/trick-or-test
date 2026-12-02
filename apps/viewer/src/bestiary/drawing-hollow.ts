import type { Layer, SpeciesDrawing } from "./layers.js";
import type { BoneRole, LivingRole } from "./paint.js";

const live = (role: LivingRole, d: string): Layer<LivingRole> => ({ role, d });
const bone = (role: BoneRole, d: string): Layer<BoneRole> => ({ role, d });

const OUTLINE =
  "M46 184 L46 96 C46 14 154 14 154 96 L154 184 L146 176 L138 184 L130 176 L130 100 C130 54 70 54 70 100 L70 176 L62 184 L54 176 Z";

const LIVE_LARGE: readonly Layer<LivingRole>[] = [
  live("body", OUTLINE),
  live("hatch", OUTLINE),
  live(
    "mid",
    "M70 134 Q80 134 86 141 M70 150 Q80 150 86 157 M70 166 Q80 166 86 173 M130 134 Q120 134 114 141 M130 150 Q120 150 114 157 M130 166 Q120 166 114 173",
  ),
  {
    role: "eyes",
    eyes: [
      [86, 90, 9],
      [114, 90, 9],
    ],
  },
];

const LIVE_MEDIUM: readonly Layer<LivingRole>[] = [
  live("body", OUTLINE),
  live("hatch", OUTLINE),
  live(
    "mid",
    "M70 138 Q80 138 87 146 M70 160 Q80 160 87 168 M130 138 Q120 138 113 146 M130 160 Q120 160 113 168",
  ),
  {
    role: "eyes",
    eyes: [
      [86, 90, 9],
      [114, 90, 9],
    ],
  },
];

const LIVE_SMALL: readonly Layer<LivingRole>[] = [
  live(
    "body",
    "M46 182 L46 96 C46 14 154 14 154 96 L154 182 L130 182 L130 100 C130 54 70 54 70 100 L70 182 Z",
  ),
  {
    role: "eyes",
    eyes: [
      [86, 94, 9],
      [114, 94, 9],
    ],
  },
];

const SKULL = "M79 50 C79 26 121 26 121 50 C121 62 115 69 100 69 C85 69 79 62 79 50 Z";
const SOCKETS =
  "M85 49 A6 6 0 1 0 97 49 A6 6 0 1 0 85 49 Z M103 49 A6 6 0 1 0 115 49 A6 6 0 1 0 103 49 Z";
const SPINE = "M80 61 C64 64 58 80 58 100 L58 182 M120 61 C136 64 142 80 142 100 L142 182";

const BONES_LARGE: readonly Layer<BoneRole>[] = [
  bone("bone", SPINE),
  bone(
    "bone",
    "M58 96 C66 94 74 98 78 105 M142 96 C134 94 126 98 122 105 M58 114 C66 112 74 116 78 123 M142 114 C134 112 126 116 122 123 M58 132 C66 130 74 134 78 141 M142 132 C134 130 126 134 122 141 M58 150 C66 148 74 152 78 159 M142 150 C134 148 126 152 122 159 M58 168 C66 166 74 170 78 177 M142 168 C134 166 126 170 122 177",
  ),
  bone("bone", "M51 182 L65 182 M135 182 L149 182"),
  bone("boneI", SKULL),
  bone("socket", SOCKETS),
  bone("bone", "M98 62 L100 58 L102 62"),
];

const BONES_MEDIUM: readonly Layer<BoneRole>[] = [
  bone("bone", SPINE),
  bone(
    "bone",
    "M58 100 C66 98 74 102 78 109 M142 100 C134 98 126 102 122 109 M58 128 C66 126 74 130 78 137 M142 128 C134 126 126 130 122 137 M58 156 C66 154 74 158 78 165 M142 156 C134 154 126 158 122 165",
  ),
  bone("boneI", SKULL),
  bone("socket", SOCKETS),
];

const BONES_SMALL: readonly Layer<BoneRole>[] = [
  bone("bone", "M76 66 C62 68 58 82 58 100 L58 182 M124 66 C138 68 142 82 142 100 L142 182"),
  bone("bone", "M58 112 L80 122 M58 148 L80 158 M142 112 L120 122 M142 148 L120 158"),
  bone("bone", SKULL),
];

/** An outline with an empty ribcage: the Drawing data of the Species. */
export const HOLLOW_DRAWING: SpeciesDrawing = {
  live: { L: LIVE_LARGE, M: LIVE_MEDIUM, S: LIVE_SMALL },
  bones: { L: BONES_LARGE, M: BONES_MEDIUM, S: BONES_SMALL },
  glyph: [100, 120],
};
