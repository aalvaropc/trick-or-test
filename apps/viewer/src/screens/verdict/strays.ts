import type { Species } from "trick-or-test/report";
import { computeSpeciesLegend } from "../../bestiary/counts.js";
import { SPECIES_TABLE } from "../../bestiary/species.js";
import type { Mutant, RunModel } from "../../loader/run-model.js";
import { STATE_WORDS } from "./state-words.js";

export const SQUARE_LIMIT = 60;
export const LINK_LIMIT = 6;

export type StrayLink = {
  id: string;
  /** Accessible name: "<Species>, <state word>: <file>:<line>". */
  name: string;
  /** Visible text: "<file>:<line>". */
  text: string;
};

export type StrayRow = {
  species: Species;
  kind: string;
  total: number;
  caught: number;
  gotThrough: number;
  squares: { caught: number; through: number };
  moreSquares: number;
  links: StrayLink[];
  moreLinks: number;
  /** Accessible name of the group of squares (16.23). */
  label: string;
};

const SPECIES_ORDER: readonly Species[] = [...SPECIES_TABLE.map((r) => r.species), "Unclassified"];

const compareText = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

/** A counted stray has no requirement and is killed, a survivor or in the dark (16.20). */
function isCountedStray(m: Mutant): boolean {
  return (
    m.requirement === undefined &&
    (m.state === "killed" || m.state === "survivor" || m.state === "in-the-dark")
  );
}

export function buildStrayRows(model: RunModel): StrayRow[] {
  const bySpecies = new Map<Species, Mutant[]>();
  for (const m of model.mutants) {
    if (!isCountedStray(m)) continue;
    const list = bySpecies.get(m.species);
    if (list === undefined) bySpecies.set(m.species, [m]);
    else list.push(m);
  }
  const kinds = new Map(computeSpeciesLegend(model).map((e) => [e.species, e.mutationType]));
  const rows: StrayRow[] = [];
  for (const species of SPECIES_ORDER) {
    const list = bySpecies.get(species);
    if (list === undefined) continue;
    const through = list
      .filter((m) => m.state !== "killed")
      .sort(
        (a, b) =>
          compareText(a.file, b.file) ||
          a.location.start.line - b.location.start.line ||
          compareText(a.id, b.id),
      );
    const total = list.length;
    const gotThrough = through.length;
    const caught = total - gotThrough;
    const squaresThrough = Math.min(gotThrough, SQUARE_LIMIT);
    const squaresCaught = Math.min(caught, SQUARE_LIMIT - squaresThrough);
    const links = through.slice(0, LINK_LIMIT).map((m) => {
      const where = `${m.file}:${m.location.start.line}`;
      const word = STATE_WORDS[m.state as keyof typeof STATE_WORDS];
      return { id: m.id, name: `${species}, ${word}: ${where}`, text: where };
    });
    rows.push({
      species,
      kind: kinds.get(species) ?? "",
      total,
      caught,
      gotThrough,
      squares: { caught: squaresCaught, through: squaresThrough },
      moreSquares: total - squaresCaught - squaresThrough,
      links,
      moreLinks: gotThrough - links.length,
      label: `${species}: ${caught} of ${total} caught, ${gotThrough} got through`,
    });
  }
  // Array.sort is stable, so equal counts keep the table order built above.
  return rows.sort((a, b) => b.total - a.total);
}

export function straysHeading(total: number, caught: number): string {
  return `${total} ${total === 1 ? "stray" : "strays"}, ${caught} caught`;
}

export function twinsSentence(model: RunModel, strayTotal: number): string | undefined {
  const verdict = model.verdict;
  const twins = verdict?.mutantCounts?.twinsMerged;
  const stryker = verdict?.strykerCounts;
  if (twins === undefined || twins === 0 || stryker === undefined) return undefined;
  if (stryker.total !== strayTotal + twins) return undefined;
  return `StrykerJS counts ${stryker.total}: it made ${twins} of these changes twice.`;
}
