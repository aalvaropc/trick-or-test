import type { Species } from "trick-or-test/report";
import type { CreatureState } from "../../bestiary/state.js";

/** The Fixed texts of the Bestiary_Screen (Requirements 56 to 60). Every sentence has at most 20 words. */

export const BESTIARY_TITLE = "Seven species, four states";

export const BESTIARY_LEDE =
  "Every creature on this site is one small change made to the code on purpose. Its body says what kind of change it is. Its eyes, bones or mist say what the tests did. The glyph inside a large drawing shows the exact change.";

export const HEADINGS = {
  reading: "Reading one creature",
  species: "Seven species: the kind of change",
  states: "Four states: what the tests did",
  grid: "All twenty-eight, at list size",
} as const;

/** The seed of every drawing that has no Example behind it. */
export const FIXED_SEED = "bestiary";

export const READING_LINE = {
  bug: (id: string): string => `The planted bug for promise ${id}, as the Autopsy draws it.`,
  noRun: "An Oathbreaker drawn as an illustration. No run is open, so it carries no glyph.",
  noBug:
    "An Oathbreaker drawn as an illustration. This run has no planted bug, so it carries no glyph.",
} as const;

export const KEY = {
  bodyTitle: "The body: what kind of change",
  bodyText:
    "A horned robe that carries a torn scroll is an Oathbreaker: the creature of a planted bug. It breaks one written promise. Each species has one body, at every size and in every state.",
  stateTitle: "The eyes, bones or mist: what the tests did",
  glyphTitle: "The glyph: the exact change",
  glyphChipText: "is the promise it breaks:",
  glyphStray:
    "On a stray, the glyph is the operator, value or call the change left behind. It is drawn only on large plates, as on the Autopsy.",
  glyphIllustration:
    "On a planted bug, the glyph is the number of the promise it breaks. On a stray, it is the operator, value or call the change left behind. It is drawn only on large plates, as on the Autopsy.",
} as const;

/** The second item of the key, for the state that the Reading plate draws (a planted bug is never a ghost). */
export const KEY_STATE_TEXT: Readonly<Record<Exclude<CreatureState, "ghost">, string>> = {
  survivor:
    "Lit eyes: the bug survived. Every test passed with it in place. A skeleton, a solid mist shape and a dotted outline are the other three states.",
  killed:
    "Bones: the bug was killed. At least one test failed with it in place. Lit eyes, a solid mist shape and a dotted outline are the other three states.",
  "in-the-dark":
    "A solid mist shape: no test runs the line the bug is on. Lit eyes, a skeleton and a dotted outline are the other three states.",
};

export const SPECIES_LINE =
  "The body says what kind of change a bug makes. The order is the order of the species table.";

export type GroupText = {
  readonly eyebrow: string;
  readonly line: string;
  readonly species: readonly Species[];
};

export const GROUPS: readonly GroupText[] = [
  {
    eyebrow: "Strays · five species",
    line: "A stray is a change StrykerJS made from the code alone. It is not tied to a promise.",
    species: ["Borderling", "Miscount", "Two-Face", "Hollow", "Impostor"],
  },
  {
    eyebrow: "Planted bugs · one species",
    line: "A planted bug is one small change made to the code on purpose, built from one promise of the spec. Its creature is always an Oathbreaker.",
    species: ["Oathbreaker"],
  },
  {
    eyebrow: "Any other stray",
    line: "A stray whose kind of change has no species of its own.",
    species: ["Unclassified"],
  },
];

export const OATHBREAKER_LEAD = "The creature of a planted bug. It breaks one written promise.";

/** One part of a Glyph rule: words, or code drawn in its own `code` element. */
export type GlyphPart = { readonly text: string } | { readonly code: string };

export const GLYPH_RULES: Readonly<Record<Species, readonly GlyphPart[]>> = {
  Borderling: [{ text: "Shows the comparison operator." }],
  Miscount: [{ text: "Shows the arithmetic operator." }],
  "Two-Face": [
    { text: "Shows " },
    { code: "&&" },
    { text: ", " },
    { code: "||" },
    { text: ", " },
    { code: "true" },
    { text: " or " },
    { code: "false" },
    { text: ", and " },
    { code: "?" },
    { text: " when the change holds none of them, such as a " },
    { code: "!" },
    { text: " removed." },
  ],
  Hollow: [
    { text: "Shows " },
    { code: "{}" },
    { text: ", " },
    { code: "[]" },
    { text: " or " },
    { code: '""' },
    { text: "." },
  ],
  Impostor: [{ text: "Shows the swapped call." }],
  Oathbreaker: [{ text: "Shows the number of the promise it breaks." }],
  Unclassified: [{ text: "Always a question mark." }],
};

export const FILES_TEXT = {
  oathbreaker: "Planted from the spec, not by StrykerJS",
  unclassified: "Any mutator the table does not list.",
  inThisRun: "In this run:",
} as const;

export const FACT = {
  breaks: "Breaks",
  body: "Body",
  glyph: "Glyph",
  example: "Example",
  inThisRun: "In this run",
  inTheFiles: "In the files",
  drawnAs: "Drawn as",
  onTheVerdict: "On the Verdict",
  to: "to",
} as const;

export const STATE_ORDER: readonly CreatureState[] = ["survivor", "killed", "in-the-dark", "ghost"];

export type StateText = {
  readonly means: string;
  readonly drawnAs: string;
  readonly onTheVerdict: string;
};

export const STATE_TEXT: Readonly<Record<CreatureState, StateText>> = {
  survivor: {
    means: "Every test passed with the bug in place.",
    drawnAs: "Full ink, lit eyes",
    onTheVerdict: "got through",
  },
  killed: {
    means: "At least one test failed with the bug in place. Its Autopsy names the tests.",
    drawnAs: "Its skeleton in the same place, thin bone stroke, no eyes",
    onTheVerdict: "caught",
  },
  "in-the-dark": {
    means: "No test runs the line the bug is on.",
    drawnAs: "A solid mist shape, no eyes",
    onTheVerdict: "got through",
  },
  ghost: {
    means: "The bug changes nothing you can observe. It is left out of every count.",
    drawnAs: "An outline dotted in mist, no fill",
    onTheVerdict: "not counted",
  },
};

/** How the line of the four states ends, for the state the Run gives the Reading bug. */
export const STATE_PHRASE: Readonly<Record<Exclude<CreatureState, "ghost">, string>> = {
  survivor: "survived",
  killed: "was killed",
  "in-the-dark": "is on a line no test runs",
};

export const STATES_LINE = {
  bug: (id: string, phrase: string): string =>
    `The planted bug for promise ${id}, drawn in each state. In this run it ${phrase}.`,
  noRun: "An Oathbreaker drawn in each state, as an illustration. No run is open.",
  noBug: "An Oathbreaker drawn in each state, as an illustration. This run has no planted bug.",
} as const;

/** "In this run" of a state card. */
export const stateCountText = (n: number): string =>
  n === 0 ? "None. This drawing is an illustration." : n === 1 ? "1 bug" : `${n} bugs`;

export const GRID_LINE =
  "In the lists of the Verdict and History, creatures are about this small and carry no glyph. These are 48 px, the smallest drawing.";

export const GRID_LABEL = "Every species in every state, at 48 px";

export const GRID_CORNER = "Species";
