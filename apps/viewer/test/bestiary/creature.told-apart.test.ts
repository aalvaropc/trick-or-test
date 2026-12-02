import type { Species } from "trick-or-test/report";
import { describe, expect, it } from "vitest";
import { creature } from "../../src/bestiary/creature.js";
import { SPECIES_DRAWINGS } from "../../src/bestiary/species-drawings.js";
import type { CreatureState } from "../../src/bestiary/state.js";

const STATES: readonly CreatureState[] = ["survivor", "killed", "in-the-dark", "ghost"];
const SPECIES = Object.keys(SPECIES_DRAWINGS) as Species[];
const mutant = {
  file: "src/a.ts",
  location: { start: { line: 3 } },
  original: "a && b",
  replacement: "a || b",
};

/** The drawing at 48 px with every colour value and the title removed. */
const plain = (species: Species, state: CreatureState): string =>
  creature(species, "s", state, mutant, 48)
    .replace(/<title>.*?<\/title>/, "")
    .replace(/#[0-9A-Fa-f]{6}\b/g, "");

describe("Creatures told apart without colour", () => {
  it("41.2 at 48 px with every colour value removed the four states of each Species that has data differ from each other", () => {
    for (const species of SPECIES) {
      const drawn = STATES.map((state) => plain(species, state));
      expect(new Set(drawn).size, species).toBe(STATES.length);
    }
  });

  it("41.3 at 48 px with every colour value removed the survived silhouettes of the Species that have data differ from each other", () => {
    const drawn = SPECIES.map((species) => plain(species, "survivor"));
    expect(SPECIES.length).toBeGreaterThanOrEqual(3);
    expect(new Set(drawn).size).toBe(SPECIES.length);
  });
});
