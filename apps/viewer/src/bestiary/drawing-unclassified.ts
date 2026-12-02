import type { Layer, SpeciesDrawing } from "./layers.js";
import type { BoneRole, LivingRole } from "./paint.js";

const live = (role: LivingRole, d: string): Layer<LivingRole> => ({ role, d });
const bone = (role: BoneRole, d: string): Layer<BoneRole> => ({ role, d });

const TOP_LARGE =
  "M48 112 C52 76 72 32 100 32 C128 32 148 76 152 112 L139 122 L126 110 L113 122 L100 110 L87 122 L74 110 L61 122 Z";
const TOP_SMALL = "M48 112 C52 76 72 32 100 32 C128 32 148 76 152 112 L126 122 L100 110 L74 122 Z";
const BOTTOM_LARGE =
  "M46 134 L61 146 L74 134 L87 146 L100 134 L113 146 L126 134 L139 146 L154 134 C154 160 130 180 100 180 C70 180 46 160 46 134 Z";
const BOTTOM_SMALL =
  "M46 134 L74 146 L100 134 L126 146 L154 134 C154 160 130 180 100 180 C70 180 46 160 46 134 Z";

const LIVE_LARGE: readonly Layer<LivingRole>[] = [
  live("body", TOP_LARGE),
  live(
    "fine",
    "M73.8 72 A2.2 2.2 0 1 0 78.2 72 A2.2 2.2 0 1 0 73.8 72 Z M119.8 60 A2.2 2.2 0 1 0 124.2 60 A2.2 2.2 0 1 0 119.8 60 Z M127.8 92 A2.2 2.2 0 1 0 132.2 92 A2.2 2.2 0 1 0 127.8 92 Z M67.8 98 A2.2 2.2 0 1 0 72.2 98 A2.2 2.2 0 1 0 67.8 98 Z M95.8 50 A2.2 2.2 0 1 0 100.2 50 A2.2 2.2 0 1 0 95.8 50 Z",
  ),
  {
    role: "eyes",
    eyes: [
      [78, 129, 10],
      [122, 129, 10],
    ],
  },
  live("body", BOTTOM_LARGE),
  live("hatch", BOTTOM_LARGE),
];

const LIVE_MEDIUM: readonly Layer<LivingRole>[] = [
  live("body", TOP_LARGE),
  {
    role: "eyes",
    eyes: [
      [78, 129, 10],
      [122, 129, 10],
    ],
  },
  live("body", BOTTOM_LARGE),
  live("hatch", BOTTOM_LARGE),
];

const LIVE_SMALL: readonly Layer<LivingRole>[] = [
  live("body", TOP_SMALL),
  live("body", BOTTOM_SMALL),
  {
    role: "eyes",
    eyes: [
      [76, 131, 9],
      [124, 131, 9],
    ],
  },
];

const SHELL_LARGE =
  "M38 104 C36 78 50 50 74 36 L70 58 L80 72 L66 86 L72 102 L56 98 L48 110 Z M162 104 C164 78 150 50 126 36 L130 58 L120 72 L134 86 L128 102 L144 98 L152 110 Z";
const SKULL_LARGE =
  "M82 126 C82 100 118 100 118 126 C118 138 112 146 100 146 C88 146 82 138 82 126 Z";

const BONES_LARGE: readonly Layer<BoneRole>[] = [
  bone("bone", SHELL_LARGE),
  bone("boneI", SKULL_LARGE),
  bone(
    "socket",
    "M88 123 A5 5 0 1 0 98 123 A5 5 0 1 0 88 123 Z M102 123 A5 5 0 1 0 112 123 A5 5 0 1 0 102 123 Z",
  ),
  bone("boneI", BOTTOM_LARGE),
  bone("bone", "M100 134 L96 150 L104 160 L98 174"),
];

const BONES_MEDIUM: readonly Layer<BoneRole>[] = [
  bone("bone", SHELL_LARGE),
  bone("boneI", SKULL_LARGE),
  bone("boneI", BOTTOM_LARGE),
];

const BONES_SMALL: readonly Layer<BoneRole>[] = [
  bone("bone", "M38 106 C36 78 50 50 74 36 M162 106 C164 78 150 50 126 36"),
  bone("bone", "M84 128 C84 104 116 104 116 128"),
  bone("boneI", BOTTOM_SMALL),
];

/** An egg cracked open with eyes in the gap: the Drawing data of the Species. */
export const UNCLASSIFIED_DRAWING: SpeciesDrawing = {
  live: { L: LIVE_LARGE, M: LIVE_MEDIUM, S: LIVE_SMALL },
  bones: { L: BONES_LARGE, M: BONES_MEDIUM, S: BONES_SMALL },
  glyph: [100, 96],
};
