import type { Eye, Layer, SpeciesDrawing } from "./layers.js";
import type { BoneRole, LivingRole } from "./paint.js";

const live = (role: LivingRole, d: string): Layer<LivingRole> => ({ role, d });
const bone = (role: BoneRole, d: string): Layer<BoneRole> => ({ role, d });
const eyes = (list: readonly Eye[]): Layer<LivingRole> => ({ role: "eyes", eyes: list });

const HORNS_LIVE = "M70 54 C62 40 54 30 42 24 M130 54 C138 40 146 30 158 24";
const ROBE_LM =
  "M52 178 C46 122 50 42 100 38 C150 42 154 122 148 178 L136 166 L124 178 L112 166 L100 178 L88 166 L76 178 L64 166 Z";
const ROBE_S = "M52 178 C46 122 50 42 100 38 C150 42 154 122 148 178 L124 162 L100 178 L76 162 Z";
const SHADE =
  "M51 124 L149 124 C150 142 149 160 148 178 L136 166 L124 178 L112 166 L100 178 L88 166 L76 178 L64 166 L52 178 C51 160 50 142 51 124 Z";
const SCROLL_LM = "M22 92 L152 92 L160 99 L150 105 L162 111 L152 117 L158 124 L22 124 Z";
const SCROLL_S = "M16 92 L160 92 L160 124 L16 124 Z";
const TEAR = "M152 92 L160 99 L150 105 L162 111 L152 117 L158 124";
const ROLLER = "M15 108 A7 16 0 1 0 29 108 A7 16 0 1 0 15 108 Z";
const CURL = "M170 98 L188 94 L192 118 L176 122 L168 110 L176 104 Z";
const LINES =
  "M50 88 L50 100 M57 86 L57 101 M64 88 L64 100 M122 88 L122 100 M129 86 L129 101 M136 88 L136 100";

const EYES_LM: readonly Eye[] = [
  [82, 70, 10],
  [118, 70, 10],
];
const EYES_S: readonly Eye[] = [
  [82, 68, 10],
  [118, 68, 10],
];

const LIVE_LARGE: readonly Layer<LivingRole>[] = [
  live("limb", HORNS_LIVE),
  live("body", ROBE_LM),
  live("hatch", SHADE),
  eyes(EYES_LM),
  live("prop", SCROLL_LM),
  live("ember", TEAR),
  live("prop", ROLLER),
  live("curl", CURL),
  live("lines", LINES),
];

const LIVE_MEDIUM: readonly Layer<LivingRole>[] = [
  live("limb", HORNS_LIVE),
  live("body", ROBE_LM),
  live("hatch", SHADE),
  eyes(EYES_LM),
  live("prop", SCROLL_LM),
  live("ember", TEAR),
  live("prop", ROLLER),
];

const LIVE_SMALL: readonly Layer<LivingRole>[] = [
  live("limb", HORNS_LIVE),
  live("body", ROBE_S),
  eyes(EYES_S),
  live("prop", SCROLL_S),
];

const SKULL =
  "M70 78 C64 52 78 36 100 36 C122 36 136 52 130 78 C128 86 118 90 100 90 C82 90 72 86 70 78 Z";
const SCROLL_BONE_L = "M22 92 L160 92 L160 124 L22 124 Z";

const BONES_LARGE: readonly Layer<BoneRole>[] = [
  bone("bone", "M73 50 C64 40 55 31 42 26 M127 50 C136 40 145 31 158 26"),
  bone("bone", SKULL),
  bone(
    "bone",
    "M77.5 64 A8.5 8.5 0 1 0 94.5 64 A8.5 8.5 0 1 0 77.5 64 Z M105.5 64 A8.5 8.5 0 1 0 122.5 64 A8.5 8.5 0 1 0 105.5 64 Z",
  ),
  bone(
    "bone",
    "M96 78 L100 71 L104 78 M88 84 L112 84 M94 81 L94 87 M100 81 L100 87 M106 81 L106 87",
  ),
  bone(
    "bone",
    "M100 124 L100 172 M100 134 C88 131 74 135 66 146 M100 134 C112 131 126 135 134 146 M100 148 C89 145 77 149 70 160 M100 148 C111 145 123 149 130 160 M100 162 C91 159 81 163 76 172 M100 162 C109 159 119 163 124 172 M88 180 C94 173 106 173 112 180",
  ),
  bone("boneI", SCROLL_BONE_L),
  bone("boneI", ROLLER),
  bone(
    "bone",
    "M50 88 L50 99 M57 86 L57 100 M64 88 L64 99 M122 88 L122 99 M129 86 L129 100 M136 88 L136 99",
  ),
];

const BONES_MEDIUM: readonly Layer<BoneRole>[] = [
  bone("bone", "M73 50 C64 40 55 31 42 26 M127 50 C136 40 145 31 158 26"),
  bone("bone", SKULL),
  bone(
    "socket",
    "M78.5 64 A7.5 7.5 0 1 0 93.5 64 A7.5 7.5 0 1 0 78.5 64 Z M106.5 64 A7.5 7.5 0 1 0 121.5 64 A7.5 7.5 0 1 0 106.5 64 Z",
  ),
  bone(
    "bone",
    "M100 124 L100 174 M100 137 C88 134 74 138 66 149 M100 137 C112 134 126 138 134 149 M100 157 C90 154 80 158 74 169 M100 157 C110 154 120 158 126 169",
  ),
  bone("boneI", SCROLL_BONE_L),
  bone("boneI", ROLLER),
];

const BONES_SMALL: readonly Layer<BoneRole>[] = [
  bone("bone", "M73 50 C64 40 55 31 42 26 M127 50 C136 40 145 31 158 26"),
  bone("bone", SKULL),
  bone(
    "bone",
    "M100 128 L100 180 M100 142 L70 154 M100 142 L130 154 M100 164 L78 174 M100 164 L122 174",
  ),
  bone("boneI", SCROLL_S),
];

/** A horned robe that carries a torn scroll: the Drawing data of the Oathbreaker. */
export const OATHBREAKER_DRAWING: SpeciesDrawing = {
  live: { L: LIVE_LARGE, M: LIVE_MEDIUM, S: LIVE_SMALL },
  bones: { L: BONES_LARGE, M: BONES_MEDIUM, S: BONES_SMALL },
  glyph: [92, 114],
};
