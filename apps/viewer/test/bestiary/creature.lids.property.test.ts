import fc from "fast-check";
import type { Species } from "trick-or-test/report";
import { describe, expect, it } from "vitest";
import { type CreatureMutant, creature } from "../../src/bestiary/creature.js";
import { SPECIES_DRAWINGS } from "../../src/bestiary/species-drawings.js";
import type { CreatureState } from "../../src/bestiary/state.js";

const SPECIES = Object.keys(SPECIES_DRAWINGS) as Species[];
const OTHER_STATES: readonly CreatureState[] = ["killed", "in-the-dark", "ghost"];
const CLOSED = { closedEyeSurvivor: true } as const;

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

// Sizes around the level thresholds 80 and 200 are drawn on purpose.
const sizeArb = fc.oneof(
  fc.constantFrom(1, 79, 80, 199, 200, 600),
  fc.integer({ min: 1, max: 600 }),
);

const kindsOutsideEye = (svg: string): string[] =>
  [...svg.matchAll(/data-kind="([^"]+)"/g)].map((m) => m[1] as string).filter((k) => k !== "eye");

describe("closed-eye survivor properties", () => {
  it("Property 45: The Closed-eye survivor has one lid for each eye and no ember colour", () => {
    // Feature: bestiary-story, Property 45: The Closed-eye survivor has one lid for each eye and no ember colour
    // **Validates: Requirements 39.4, 39.5, 39.6, 39.7**
    fc.assert(
      fc.property(
        fc.constantFrom(...SPECIES),
        fc.string(),
        mutantArb,
        sizeArb,
        (species, seed, mutant, size) => {
          const open = creature(species, seed, "survivor", mutant, size);
          const closed = creature(species, seed, "survivor", mutant, size, CLOSED);
          const pupils = open.match(/<circle data-kind="eye"/g)?.length ?? 0;
          expect(pupils).toBeGreaterThan(0);
          expect(closed.match(/<path data-kind="eye"/g)?.length ?? 0).toBe(pupils);
          expect(closed).not.toMatch(/<circle/);
          expect(closed).not.toMatch(/#E5484D/i);
          expect(closed).not.toMatch(/#F2B544/i);
          expect(kindsOutsideEye(closed)).toEqual(kindsOutsideEye(open));
          for (const state of OTHER_STATES) {
            expect(creature(species, seed, state, mutant, size, CLOSED)).toBe(
              creature(species, seed, state, mutant, size),
            );
          }
        },
      ),
    );
  });
});
