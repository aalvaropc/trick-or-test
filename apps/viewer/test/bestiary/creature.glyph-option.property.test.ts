// Feature: bestiary-story, Property 51: The option glyph false removes the glyph and nothing else
// **Validates: Requirements 62.4**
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
  fc.oneof(fc.constantFrom(0, 48, 96, 199, 200, 320), fc.integer({ min: -5, max: 600 })),
  { nil: undefined },
);

/** The one glyph element that `creature()` writes; its text is XML-escaped, so it holds no `<`. */
const GLYPH = /<text data-glyph="true"[^>]*>[^<]*<\/text>/g;

describe("Property 51", () => {
  it("62.4 glyph false equals the drawing of today with its glyph element removed, and glyph true equals it whole", () => {
    fc.assert(
      fc.property(
        fc.constantFrom(...SPECIES),
        fc.constantFrom(...STATES),
        fc.string(),
        mutantArb,
        sizeArb,
        (species, state, seed, mutant, size) => {
          const today = creature(species, seed, state, mutant, size);
          const without = creature(species, seed, state, mutant, size, { glyph: false });
          expect(creature(species, seed, state, mutant, size, { glyph: true })).toBe(today);
          expect((today.match(GLYPH) ?? []).length).toBeLessThanOrEqual(1);
          expect(without).toBe(today.replace(GLYPH, ""));
          expect(without).not.toContain("data-glyph");
        },
      ),
    );
  });
});
