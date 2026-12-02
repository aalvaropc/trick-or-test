import type { Species } from "trick-or-test/report";
import { describe, expect, it } from "vitest";
import { SPECIES_LIST } from "../../src/bestiary/creature.config.js";
import { creature } from "../../src/bestiary/creature.js";
import type { CreatureState } from "../../src/bestiary/state.js";

const STATES: readonly CreatureState[] = ["survivor", "killed", "in-the-dark", "ghost"];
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

const kinds = (svg: string): string[] =>
  [...svg.matchAll(/data-kind="([^"]+)"/g)].map((m) => m[1] as string);

describe("The seven Species told apart without colour", () => {
  it("41.2 for each of the seven Species the four states differ at 48 px with every colour removed", () => {
    expect(SPECIES_LIST).toHaveLength(7);
    for (const species of SPECIES_LIST) {
      const drawn = STATES.map((state) => plain(species, state));
      expect(new Set(drawn).size, species).toBe(4);
    }
  });

  it("41.3 the seven survived silhouettes differ at 48 px with every colour removed", () => {
    const drawn = SPECIES_LIST.map((species) => plain(species, "survivor"));
    expect(new Set(drawn).size).toBe(7);
  });

  it("41.4 the level boundaries are tested at 79, 80, 199 and 200 through creature()", () => {
    const small = ["body", "body", "eye", "eye"];
    const medium = ["body", "eye", "eye", "body", "hatch"];
    const large = ["body", "fine", "eye", "eye", "body", "hatch"];
    const at = (size: number) => kinds(creature("Unclassified", "s", "survivor", mutant, size));
    expect(at(79)).toEqual(small);
    expect(at(80)).toEqual(medium);
    expect(at(199)).toEqual(medium);
    expect(at(200)).toEqual(large);
  });
});
