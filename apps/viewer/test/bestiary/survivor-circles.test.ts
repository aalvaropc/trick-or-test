import { describe, expect, it } from "vitest";
import { SPECIES_LIST } from "../../src/bestiary/creature.config.js";
import { creature } from "../../src/bestiary/creature.js";

const mutant = {
  file: "src/a.ts",
  location: { start: { line: 3 } },
  original: "a && b",
  replacement: "a || b",
};

// One size for each Level: S under 80, M from 80 to 199, L from 200.
const LEVELS = [
  ["S", 48],
  ["M", 96],
  ["L", 320],
] as const;

/** Maximal runs of adjacent circle elements, each run as a list of tags. */
const circleRuns = (svg: string): string[][] =>
  [...svg.matchAll(/(?:<circle\b[^>]*\/>)+/g)].map(
    (run) => run[0].match(/<circle\b[^>]*\/>/g) ?? [],
  );

describe("survivor drawings: the circles", () => {
  it("53.1 in every survivor drawing every circle belongs to an eye, which ends in a circle with data-kind eye", () => {
    expect(SPECIES_LIST).toHaveLength(7);
    for (const species of SPECIES_LIST) {
      for (const [level, size] of LEVELS) {
        const svg = creature(species, "s", "survivor", mutant, size);
        const runs = circleRuns(svg);
        expect(runs.length, `${species} ${level} has lit eyes`).toBeGreaterThan(0);
        for (const run of runs) {
          expect(run.at(-1), `${species} ${level}`).toContain('data-kind="eye"');
        }
      }
    }
  });

  it("53.1 the closed-eye survivor draws no circle at all", () => {
    for (const species of SPECIES_LIST) {
      for (const [level, size] of LEVELS) {
        const svg = creature(species, "s", "survivor", mutant, size, { closedEyeSurvivor: true });
        expect(svg, `${species} ${level}`).not.toContain("<circle");
      }
    }
  });
});
