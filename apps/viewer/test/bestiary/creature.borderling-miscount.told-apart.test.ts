import type { Species } from "trick-or-test/report";
import { describe, expect, it } from "vitest";
import { creature } from "../../src/bestiary/creature.js";
import type { CreatureState } from "../../src/bestiary/state.js";

const STATES: readonly CreatureState[] = ["survivor", "killed", "in-the-dark", "ghost"];
const SPECIES: readonly Species[] = ["Borderling", "Miscount"];
const mutant = {
  file: "src/a.ts",
  location: { start: { line: 3 } },
  original: "a >= b",
  replacement: "a > b",
};

/** The drawing at 48 px with every colour value and the title removed. */
const plain = (species: Species, state: CreatureState): string =>
  creature(species, "s", state, mutant, 48)
    .replace(/<title>.*?<\/title>/, "")
    .replace(/#[0-9A-Fa-f]{6}\b/g, "");

describe("Borderling and Miscount told apart without colour", () => {
  it("41.2 at 48 px with every colour value removed the four states of Borderling differ from each other", () => {
    expect(new Set(STATES.map((state) => plain("Borderling", state))).size).toBe(4);
  });

  it("41.2 at 48 px with every colour value removed the four states of Miscount differ from each other", () => {
    expect(new Set(STATES.map((state) => plain("Miscount", state))).size).toBe(4);
  });

  it("41.3 at 48 px with every colour value removed the survived Borderling and Miscount differ from each other and from the other drawn Species", () => {
    const others: readonly Species[] = ["Hollow", "Oathbreaker", "Two-Face"];
    const drawn = [...SPECIES, ...others].map((species) => plain(species, "survivor"));
    expect(new Set(drawn).size).toBe(5);
  });
});
