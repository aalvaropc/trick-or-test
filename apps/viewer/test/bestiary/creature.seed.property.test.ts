// Feature: bestiary-story, Property 43: The seed changes only the pattern identifier
// **Validates: Requirements 37.5, 40.7**
import fc from "fast-check";
import type { Species } from "trick-or-test/report";
import { describe, expect, it } from "vitest";
import { type CreatureMutant, creature } from "../../src/bestiary/creature.js";
import { SPECIES_DRAWINGS } from "../../src/bestiary/species-drawings.js";
import type { CreatureState } from "../../src/bestiary/state.js";

const SPECIES = Object.keys(SPECIES_DRAWINGS) as Species[];
const STATES: readonly CreatureState[] = ["survivor", "killed", "in-the-dark", "ghost"];

const mutantArb: fc.Arbitrary<CreatureMutant> = fc.record({
  file: fc.option(fc.string(), { nil: undefined }),
  location: fc.option(
    fc.record({ start: fc.record({ line: fc.integer({ min: 0, max: 100000 }) }) }),
    { nil: undefined },
  ),
  original: fc.option(fc.string(), { nil: undefined }),
  replacement: fc.option(fc.string(), { nil: undefined }),
  requirement: fc.option(fc.string(), { nil: undefined }),
});

const sizeArb = fc.option(
  fc.oneof(
    fc.constantFrom(0, 47, 48, 79, 80, 96, 199, 200, 320),
    fc.integer({ min: -5, max: 600 }),
  ),
  { nil: undefined },
);

const mask = (svg: string): string => svg.replace(/shade-[0-9a-f]+-[LMS]/g, "ID");
const kinds = (svg: string): string[] =>
  [...svg.matchAll(/data-kind="([^"]+)"/g)].map((m) => m[1] as string);

describe("creature seed properties", () => {
  it("40.7 the loop covers at least one Species", () => {
    expect(SPECIES.length).toBeGreaterThan(0);
  });

  it("37.5 two seeds differ only in the pattern identifier and the places that use it", () => {
    fc.assert(
      fc.property(
        fc.constantFrom(...SPECIES),
        fc.constantFrom(...STATES),
        fc.string(),
        fc.string(),
        mutantArb,
        sizeArb,
        fc.boolean(),
        (species, state, seedA, seedB, mutant, size, closedEyeSurvivor) => {
          const a = creature(species, seedA, state, mutant, size, { closedEyeSurvivor });
          const b = creature(species, seedB, state, mutant, size, { closedEyeSurvivor });
          expect(mask(a)).toBe(mask(b));
          expect(kinds(a)).toEqual(kinds(b));
        },
      ),
    );
  });
});
