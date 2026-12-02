import type { Layer, SpeciesDrawing } from "./layers.js";
import type { BoneRole, LivingRole } from "./paint.js";

const live = (role: LivingRole, d: string): Layer<LivingRole> => ({ role, d });
const bone = (role: BoneRole, d: string): Layer<BoneRole> => ({ role, d });

const TWIN_DISC = "M76 88 A46 46 0 1 0 168 88 A46 46 0 1 0 76 88 Z";
const BODY = "M40 114 A46 46 0 1 0 132 114 A46 46 0 1 0 40 114 Z";
const HATCH = "M42.9 130 A46 46 0 0 0 129.1 130 Z";
const LEGS = "M72 157 L66 182 L54 184 M100 157 L106 182 L118 184";

const LIVE_LARGE: readonly Layer<LivingRole>[] = [
  live("ctx", TWIN_DISC),
  live(
    "ctxfine",
    "M99 62 A9 9 0 1 0 117 62 A9 9 0 1 0 99 62 Z M129 62 A9 9 0 1 0 147 62 A9 9 0 1 0 129 62 Z",
  ),
  live("limb", LEGS),
  live("body", BODY),
  live("hatch", HATCH),
  {
    role: "eyes",
    eyes: [
      [70, 90, 9],
      [102, 90, 9],
    ],
  },
];

const LIVE_MEDIUM: readonly Layer<LivingRole>[] = [
  live("ctx", TWIN_DISC),
  live("limb", LEGS),
  live("body", BODY),
  live("hatch", HATCH),
  {
    role: "eyes",
    eyes: [
      [70, 90, 9],
      [102, 90, 9],
    ],
  },
];

const LIVE_SMALL: readonly Layer<LivingRole>[] = [
  live("ctx", TWIN_DISC),
  live("limb", "M72 157 L66 186 M100 157 L106 186"),
  live("body", BODY),
  {
    role: "eyes",
    eyes: [
      [70, 100, 10],
      [102, 100, 10],
    ],
  },
];

const TWIN_SKULL =
  "M94 70 C94 36 150 36 150 70 C150 84 148 94 142 98 L142 114 L102 114 L102 98 C96 94 94 84 94 70 Z";
const SKULL =
  "M58 96 C58 62 114 62 114 96 C114 110 112 120 106 124 L106 140 L66 140 L66 124 C60 120 58 110 58 96 Z";
const SOCKETS =
  "M66.5 94 A7.5 7.5 0 1 0 81.5 94 A7.5 7.5 0 1 0 66.5 94 Z M90.5 94 A7.5 7.5 0 1 0 105.5 94 A7.5 7.5 0 1 0 90.5 94 Z";

const BONES_LARGE: readonly Layer<BoneRole>[] = [
  bone("twin", TWIN_SKULL),
  bone(
    "twinfine",
    "M102.5 68 A7.5 7.5 0 1 0 117.5 68 A7.5 7.5 0 1 0 102.5 68 Z M126.5 68 A7.5 7.5 0 1 0 141.5 68 A7.5 7.5 0 1 0 126.5 68 Z",
  ),
  bone("boneI", SKULL),
  bone("socket", SOCKETS),
  bone("bone", "M66 131 L106 131 M76 131 L76 140 M86 131 L86 140 M96 131 L96 140"),
  bone(
    "bone",
    "M86 140 L86 163 M86 146 C77 144 69 148 65 156 M86 146 C95 144 103 148 107 156 M86 155 C79 153 73 157 70 164 M86 155 C93 153 99 157 102 164",
  ),
  bone("bone", "M72 170 L67 184 M64 187 L54 188 M100 170 L105 184 M108 187 L118 188"),
];

const BONES_MEDIUM: readonly Layer<BoneRole>[] = [
  bone("twin", TWIN_SKULL),
  bone("boneI", SKULL),
  bone("socket", SOCKETS),
  bone("bone", "M86 140 L86 164 M86 149 C76 146 68 151 64 160 M86 149 C96 146 104 151 108 160"),
  bone("bone", "M72 171 L67 190 M100 171 L105 190"),
];

const BONES_SMALL: readonly Layer<BoneRole>[] = [
  bone("twin", TWIN_SKULL),
  bone("boneI", SKULL),
  bone("bone", "M86 146 L86 166 M82 172 L73 192 M90 172 L99 192"),
];

/** A disc on two legs with a dashed twin behind it: the Drawing data of the Species. */
export const IMPOSTOR_DRAWING: SpeciesDrawing = {
  live: { L: LIVE_LARGE, M: LIVE_MEDIUM, S: LIVE_SMALL },
  bones: { L: BONES_LARGE, M: BONES_MEDIUM, S: BONES_SMALL },
  glyph: [86, 120],
};
