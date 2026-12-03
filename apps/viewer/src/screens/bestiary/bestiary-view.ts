import type { Species } from "trick-or-test/report";
import type { RunOrigin } from "../../app/run-state.js";
import { computeStateCounts, LEGEND_TEXT } from "../../bestiary/counts.js";
import type { CreatureMutant } from "../../bestiary/creature.js";
import { glyphFor } from "../../bestiary/glyph.js";
import { mutantHash } from "../../bestiary/mutant-hash.js";
import { SPECIES_TABLE } from "../../bestiary/species.js";
import type { CreatureState } from "../../bestiary/state.js";
import type { Mutant, RunModel } from "../../loader/run-model.js";
import { descriptionOf, requirementOf } from "../verdict/card.js";
import { plantedCounts } from "../verdict/planted.js";
import { STATE_WORDS } from "../verdict/state-words.js";
import { buildStrayRows, type StrayRow } from "../verdict/strays.js";
import {
  FILES_TEXT,
  FIXED_SEED,
  GLYPH_RULES,
  type GlyphPart,
  GROUPS,
  KEY,
  KEY_STATE_TEXT,
  OATHBREAKER_LEAD,
  READING_LINE,
  STATE_ORDER,
  STATE_PHRASE,
  STATE_TEXT,
  STATES_LINE,
  stateCountText,
} from "./bestiary-text.js";

/** One drawing of the screen: the arguments of `Creature`, without its place. */
export type BestiaryDrawing = {
  species: Species;
  seed: string;
  state: CreatureState;
  mutant: CreatureMutant;
  /** False for an Illustration: it carries no glyph that no data gave. */
  glyph: boolean;
};

/** The State label: the state of `StateShape` and the word of `STATE_LABEL`. */
export type StateMark = { state: CreatureState; word: string };

export type KeyItem = {
  n: 1 | 2 | 3;
  title: string;
  text: string;
  chip: string | undefined;
  chipText: string | undefined;
  promise: string | undefined;
};

export type ReadingView = {
  line: string;
  plate: BestiaryDrawing;
  caption: { species: "Oathbreaker"; mark: StateMark; where: string | undefined };
  key: KeyItem[];
};

export type ExampleView = {
  id: string;
  href: string;
  original: string | undefined;
  replacement: string | undefined;
  where: string;
  mark: StateMark;
};

export type CountsView = {
  total: number;
  caught: number;
  through: number;
  totalText: string;
  caughtText: string;
  throughText: string;
};

export type BreaksView = {
  id: string;
  requirement: string;
  text: string | undefined;
  description: string | undefined;
};

export type FilesView = {
  text: string | undefined;
  code: string | undefined;
  /** The mutator names of the Unclassified strays of the open Run. */
  runCode: string | undefined;
};

export type EntryView = {
  species: Species;
  tag: "stray" | "planted bug";
  lead: string | undefined;
  kind: string;
  plate: BestiaryDrawing;
  breaks: BreaksView | undefined;
  body: string;
  glyph: string | undefined;
  glyphRule: readonly GlyphPart[];
  example: ExampleView | undefined;
  counts: CountsView | undefined;
  files: FilesView;
};

export type GroupView = { eyebrow: string; line: string; entries: EntryView[] };

export type StateCard = {
  mark: StateMark;
  means: string;
  drawnAs: string;
  onTheVerdict: string;
  inThisRun: { count: number; text: string } | undefined;
  plate: BestiaryDrawing;
};

export type GridRow = { species: Species; cells: BestiaryDrawing[] };

export type BestiaryView = {
  reading: ReadingView;
  groups: GroupView[];
  states: { line: string; cards: StateCard[] };
  grid: GridRow[];
};

type CountedState = "survivor" | "killed" | "in-the-dark";

/** The order in which an Example is looked for among the candidates of a Species. */
const EXAMPLE_ORDER: readonly CountedState[] = ["survivor", "in-the-dark", "killed"];

const isCounted = (state: Mutant["state"]): state is CountedState =>
  state === "survivor" || state === "killed" || state === "in-the-dark";

/**
 * The candidates of a Species: the counted planted bugs for the Oathbreaker, the counted strays of
 * that Species otherwise, so that an Example always belongs to the count beside it.
 */
const isCandidate = (m: Mutant, species: Species): boolean =>
  isCounted(m.state) &&
  (species === "Oathbreaker"
    ? m.requirement !== undefined
    : m.requirement === undefined && m.species === species);

/** The Example of a Species: the first survivor, else the first in the dark, else the first killed. */
export function exampleOf(run: RunModel | undefined, species: Species): Mutant | undefined {
  if (run === undefined) return undefined;
  const pool = run.mutants.filter((m) => isCandidate(m, species));
  for (const state of EXAMPLE_ORDER) {
    const found = pool.find((m) => m.state === state);
    if (found !== undefined) return found;
  }
  return undefined;
}

/** The Reading bug: the Example of the Oathbreaker, a planted bug. */
export const readingBugOf = (run: RunModel | undefined): Mutant | undefined =>
  exampleOf(run, "Oathbreaker");

const present = (text: string | undefined): text is string =>
  typeof text === "string" && text.trim() !== "";

const markOf = (state: CreatureState): StateMark => ({ state, word: STATE_WORDS[state] });

const illustration = (species: Species, state: CreatureState): BestiaryDrawing => ({
  species,
  seed: FIXED_SEED,
  state,
  mutant: {},
  glyph: false,
});

/** What the glyph needs, and no file or line: the drawing does not show the bug where it is. */
const glyphData = (m: Mutant): CreatureMutant => ({
  original: m.original,
  replacement: m.replacement,
  requirement: m.requirement,
});

const fullData = (m: Mutant): CreatureMutant => ({
  file: m.file,
  location: { start: { line: m.location.start.line } },
  original: m.original,
  replacement: m.replacement,
  requirement: m.requirement,
});

/** The text `creature()` draws as the glyph of this data (see `creature.ts`). */
const glyphOf = (species: Species, m: Mutant): string =>
  species === "Oathbreaker" && m.requirement !== undefined
    ? String(m.requirement)
    : glyphFor(species, m.original, m.replacement) || "?";

const promiseText = (run: RunModel, id: string): string | undefined => {
  const coverage: unknown = run.verdict?.coverage;
  if (!Array.isArray(coverage)) return undefined;
  const entry = run.verdict?.coverage.find((c) => c.criterion === id);
  return present(entry?.text) ? entry.text : undefined;
};

function readingOf(run: RunModel | undefined, origin: RunOrigin | undefined): ReadingView {
  const bodyItem: KeyItem = {
    n: 1,
    title: KEY.bodyTitle,
    text: KEY.bodyText,
    chip: undefined,
    chipText: undefined,
    promise: undefined,
  };
  const stateItem = (state: CountedState): KeyItem => ({
    n: 2,
    title: KEY.stateTitle,
    text: KEY_STATE_TEXT[state],
    chip: undefined,
    chipText: undefined,
    promise: undefined,
  });
  const bug = readingBugOf(run);
  if (run === undefined || bug === undefined || !isCounted(bug.state)) {
    return {
      line: run === undefined ? READING_LINE.noRun : READING_LINE.noBug,
      plate: illustration("Oathbreaker", "survivor"),
      caption: { species: "Oathbreaker", mark: markOf("survivor"), where: undefined },
      key: [
        bodyItem,
        stateItem("survivor"),
        {
          n: 3,
          title: KEY.glyphTitle,
          text: KEY.glyphIllustration,
          chip: undefined,
          chipText: undefined,
          promise: undefined,
        },
      ],
    };
  }
  const id = String(bug.requirement);
  const where = `${bug.file} · line ${bug.location.start.line}`;
  return {
    line: READING_LINE.bug(id),
    plate: {
      species: "Oathbreaker",
      seed: bug.id,
      state: bug.state,
      mutant: fullData(bug),
      glyph: true,
    },
    caption: {
      species: "Oathbreaker",
      mark: markOf(bug.state),
      where: origin === undefined ? where : `${where} · ${origin} the hunt`,
    },
    key: [
      bodyItem,
      stateItem(bug.state),
      {
        n: 3,
        title: KEY.glyphTitle,
        text: KEY.glyphStray,
        chip: id,
        chipText: KEY.glyphChipText,
        promise: promiseText(run, id),
      },
    ],
  };
}

const plural = (n: number, one: string, many: string): string =>
  n === 1 ? `1 ${one}` : `${n} ${many}`;

function countsOf(
  run: RunModel,
  species: Species,
  strayRows: readonly StrayRow[],
): CountsView | undefined {
  if (species === "Oathbreaker") {
    const p = plantedCounts(run);
    if (p.total === 0) return undefined;
    return {
      total: p.total,
      caught: p.caught,
      through: p.gotThrough,
      totalText: plural(p.total, "planted bug", "planted bugs"),
      caughtText: `${p.caught} caught`,
      throughText: `${p.gotThrough} got through`,
    };
  }
  const row = strayRows.find((r) => r.species === species);
  if (row === undefined) return undefined;
  return {
    total: row.total,
    caught: row.caught,
    through: row.gotThrough,
    totalText: plural(row.total, "stray", "strays"),
    caughtText: `${row.caught} caught`,
    throughText: `${row.gotThrough} got through`,
  };
}

function filesOf(run: RunModel | undefined, species: Species): FilesView {
  if (species === "Oathbreaker") {
    return { text: FILES_TEXT.oathbreaker, code: undefined, runCode: undefined };
  }
  if (species === "Unclassified") {
    const names =
      run === undefined
        ? []
        : [
            ...new Set(
              run.mutants
                .filter((m) => isCandidate(m, "Unclassified") && present(m.mutatorName))
                .map((m) => m.mutatorName),
            ),
          ].sort();
    return {
      text: FILES_TEXT.unclassified,
      code: undefined,
      runCode: names.length === 0 ? undefined : names.join(", "),
    };
  }
  const row = SPECIES_TABLE.find((r) => r.species === species);
  return { text: undefined, code: row?.mutators.join(", "), runCode: undefined };
}

function entryOf(
  run: RunModel | undefined,
  species: Species,
  strayRows: readonly StrayRow[],
): EntryView {
  const example = exampleOf(run, species);
  const oath = species === "Oathbreaker";
  const plate: BestiaryDrawing =
    example === undefined
      ? illustration(species, "survivor")
      : { species, seed: example.id, state: "survivor", mutant: glyphData(example), glyph: true };
  const breaks: BreaksView | undefined =
    oath && run !== undefined && example !== undefined
      ? {
          id: String(example.requirement),
          requirement: requirementOf(run, String(example.requirement)),
          text: promiseText(run, String(example.requirement)),
          description: descriptionOf(run, example),
        }
      : undefined;
  const exampleView: ExampleView | undefined =
    example === undefined
      ? undefined
      : {
          id: example.id,
          href: mutantHash(example.id),
          original: present(example.original) ? example.original : undefined,
          replacement: present(example.replacement) ? example.replacement : undefined,
          where: `${example.file}:${example.location.start.line}`,
          mark: markOf(example.state as CreatureState),
        };
  return {
    species,
    tag: oath ? "planted bug" : "stray",
    lead: oath ? OATHBREAKER_LEAD : undefined,
    kind: LEGEND_TEXT[species].type,
    plate,
    breaks,
    body: LEGEND_TEXT[species].body,
    glyph: example === undefined ? undefined : glyphOf(species, example),
    glyphRule: GLYPH_RULES[species],
    example: exampleView,
    counts: run === undefined ? undefined : countsOf(run, species, strayRows),
    files: filesOf(run, species),
  };
}

function statesOf(run: RunModel | undefined): BestiaryView["states"] {
  const bug = readingBugOf(run);
  const counts = run === undefined ? undefined : computeStateCounts(run);
  const line =
    bug === undefined || !isCounted(bug.state)
      ? run === undefined
        ? STATES_LINE.noRun
        : STATES_LINE.noBug
      : STATES_LINE.bug(String(bug.requirement), STATE_PHRASE[bug.state]);
  const cards = STATE_ORDER.map(
    (state): StateCard => ({
      mark: markOf(state),
      ...STATE_TEXT[state],
      inThisRun:
        counts === undefined
          ? undefined
          : { count: counts[state], text: stateCountText(counts[state]) },
      plate:
        bug === undefined
          ? illustration("Oathbreaker", state)
          : {
              species: "Oathbreaker",
              seed: bug.id,
              state,
              mutant: state === bug.state ? fullData(bug) : glyphData(bug),
              glyph: true,
            },
    }),
  );
  return { line, cards };
}

/** The seven Species in the order of the species table, Unclassified last. */
const GRID_SPECIES: readonly Species[] = [...SPECIES_TABLE.map((r) => r.species), "Unclassified"];

/**
 * The whole content of the Bestiary_Screen (56.7). Pure: the same Run and Run_Origin give the same
 * value. With no Run, no part holds Run content and every drawing is an Illustration.
 */
export function buildBestiaryView(
  run: RunModel | undefined,
  origin: RunOrigin | undefined,
): BestiaryView {
  const strayRows = run === undefined ? [] : buildStrayRows(run);
  return {
    reading: readingOf(run, origin),
    groups: GROUPS.map((group) => ({
      eyebrow: group.eyebrow,
      line: group.line,
      entries: group.species.map((species) => entryOf(run, species, strayRows)),
    })),
    states: statesOf(run),
    grid: GRID_SPECIES.map((species) => ({
      species,
      cells: STATE_ORDER.map((state) => illustration(species, state)),
    })),
  };
}
