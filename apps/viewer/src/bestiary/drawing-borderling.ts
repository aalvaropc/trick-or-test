import type { Layer, SpeciesDrawing } from "./layers.js";
import type { BoneRole, LivingRole } from "./paint.js";

const live = (role: LivingRole, d: string): Layer<LivingRole> => ({ role, d });
const bone = (role: BoneRole, d: string): Layer<BoneRole> => ({ role, d });

const LINE = "M8 152 L192 152";
const BODY = "M34 130 C34 76 166 76 166 130 C146 142 54 142 34 130 Z";

const LEGS_LM = "M56 136 L46 152 M80 139 L74 152 M120 139 L126 152 M144 136 L154 152";
const ANTENNAE_LM = "M85 91 L79 66 M115 91 L121 66";
const ARMS_LM = "M44 114 L28 102 M158 114 L178 124 L182 154";
const CLAW_LEFT =
  "M26 102 C10 102 2 86 6 66 C10 76 14 82 18 86 C18 78 20 72 24 68 C34 80 36 94 26 102 Z";
const CLAW_RIGHT =
  "M182 154 C194 158 198 174 190 188 C188 178 186 172 182 168 C180 176 178 182 174 186 C166 174 170 158 182 154 Z";
const HATCH = "M35 122 L165 122 L166 130 C146 142 54 142 34 130 Z";

const LIVE_LARGE: readonly Layer<LivingRole>[] = [
  live("ctx", LINE),
  live("limb", LEGS_LM),
  live("limb", ANTENNAE_LM),
  live("limb", ARMS_LM),
  live("body", CLAW_LEFT),
  live("body", CLAW_RIGHT),
  live("body", BODY),
  live("hatch", HATCH),
  live("fine", "M70 94 C65 108 65 124 70 137 M130 94 C135 108 135 124 130 137"),
  {
    role: "eyes",
    eyes: [
      [78, 56, 9],
      [122, 56, 9],
    ],
  },
];

const LIVE_MEDIUM: readonly Layer<LivingRole>[] = [
  live("ctx", LINE),
  live("limb", LEGS_LM),
  live("limb", ANTENNAE_LM),
  live("limb", ARMS_LM),
  live("body", CLAW_LEFT),
  live("body", CLAW_RIGHT),
  live("body", BODY),
  live("hatch", HATCH),
  {
    role: "eyes",
    eyes: [
      [78, 56, 9],
      [122, 56, 9],
    ],
  },
];

const LIVE_SMALL: readonly Layer<LivingRole>[] = [
  live("ctx", LINE),
  live("limb", "M85 91 L79 62 M115 91 L121 62"),
  live("limb", "M42 112 L20 100 L10 72 M158 114 L180 126 L184 184"),
  live("body", BODY),
  {
    role: "eyes",
    eyes: [
      [78, 54, 10],
      [122, 54, 10],
    ],
  },
];

const ARCH = "M34 130 C34 76 166 76 166 130";
const RIBS =
  "M58 99 L58 127 M72 94 L72 130 M86 91.5 L86 132 M114 91.5 L114 132 M128 94 L128 130 M142 99 L142 127";
const SOCKETS =
  "M71 58 A7 7 0 1 0 85 58 A7 7 0 1 0 71 58 Z M115 58 A7 7 0 1 0 129 58 A7 7 0 1 0 115 58 Z";
const CLAW_BONES_M =
  "M24 100 C12 98 6 84 8 68 M26 98 C20 88 20 78 24 70 M184 158 C194 162 196 176 190 188 M180 158 C172 164 172 176 176 186";

const BONES_LARGE: readonly Layer<BoneRole>[] = [
  bone("ctx", LINE),
  bone("bone", ARCH),
  bone("bone", RIBS),
  bone("bone", "M85 89 L79 68 M115 89 L121 68"),
  bone("socket", SOCKETS),
  bone("bone", "M42 116 L32 108 M24 100 C12 98 6 84 8 68 M26 98 C20 88 20 78 24 70"),
  bone(
    "bone",
    "M160 116 L176 123 M180 129 L182 150 M184 158 C194 162 196 176 190 188 M180 158 C172 164 172 176 176 186",
  ),
  bone(
    "bone",
    "M56 138 L50 147 M42 157 L52 160 M80 141 L76 150 M120 141 L124 150 M146 139 L152 148 M150 157 L162 159",
  ),
];

const BONES_MEDIUM: readonly Layer<BoneRole>[] = [
  bone("ctx", LINE),
  bone("bone", ARCH),
  bone("bone", RIBS),
  bone("bone", "M85 87 L79 68 M115 87 L121 68"),
  bone("socket", SOCKETS),
  bone("bone", CLAW_BONES_M),
];

const BONES_SMALL: readonly Layer<BoneRole>[] = [
  bone("ctx", LINE),
  bone("bone", ARCH),
  bone("bone", "M62 101 L62 128 M86 95 L86 132 M114 95 L114 132 M138 101 L138 128"),
  bone("bone", "M85 84 L79 60 M115 84 L121 60"),
];

/** A crab straddling a boundary line: the Drawing data of the Species. */
export const BORDERLING_DRAWING: SpeciesDrawing = {
  live: { L: LIVE_LARGE, M: LIVE_MEDIUM, S: LIVE_SMALL },
  bones: { L: BONES_LARGE, M: BONES_MEDIUM, S: BONES_SMALL },
  glyph: [100, 116],
};
