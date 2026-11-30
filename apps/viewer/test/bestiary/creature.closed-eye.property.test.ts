import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { SPECIES_LIST } from "../../src/bestiary/creature.config.js";
import { type CreatureMutant, creature } from "../../src/bestiary/creature.js";
import type { CreatureState } from "../../src/bestiary/state.js";

const STATES: readonly CreatureState[] = ["survivor", "killed", "in-the-dark", "ghost"];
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

const kinds = (svg: string): string[] =>
  [...svg.matchAll(/data-kind="([^"]+)"/g)].map((m) => m[1] as string);

describe("closed-eye creature properties", () => {
  it("Property 1: closed-eye survivor keeps the topology", () => {
    // Feature: bestiary-story, Property 1: Closed-eye survivor keeps the topology
    // **Validates: Requirements 4.4**
    fc.assert(
      fc.property(fc.constantFrom(...SPECIES_LIST), fc.string(), (species, seed) => {
        const o = kinds(creature(species, seed, "survivor", {}));
        const c = kinds(creature(species, seed, "survivor", {}, undefined, CLOSED));
        expect(c.filter((k) => k !== "eye")).toEqual(o.filter((k) => k !== "eye"));
        expect(c.filter((k) => k === "curve")).toHaveLength(o.filter((k) => k === "curve").length);
      }),
    );
  });

  it("Property 2: closed-eye output is deterministic", () => {
    // Feature: bestiary-story, Property 2: Closed-eye output is deterministic
    // **Validates: Requirements 4.3**
    fc.assert(
      fc.property(
        fc.constantFrom(...SPECIES_LIST),
        fc.string(),
        mutantArb,
        (species, seed, mutant) => {
          expect(creature(species, seed, "survivor", mutant, undefined, CLOSED)).toBe(
            creature(species, seed, "survivor", mutant, undefined, CLOSED),
          );
        },
      ),
    );
  });

  it("Property 3: an absent option changes nothing", () => {
    // Feature: bestiary-story, Property 3: An absent option changes nothing
    // **Validates: Requirements 4.1, 4.5**
    fc.assert(
      fc.property(
        fc.constantFrom(...SPECIES_LIST),
        fc.string(),
        fc.constantFrom(...STATES),
        mutantArb,
        fc.option(fc.integer({ min: 1, max: 600 }), { nil: undefined }),
        (species, seed, state, mutant, size) => {
          const base = creature(species, seed, state, mutant, size);
          expect(creature(species, seed, state, mutant, size, {})).toBe(base);
          expect(creature(species, seed, state, mutant, size, { closedEyeSurvivor: false })).toBe(
            base,
          );
          if (state !== "survivor") {
            expect(creature(species, seed, state, mutant, size, CLOSED)).toBe(base);
          }
        },
      ),
    );
  });

  it("Property 4: closed-eye and open-eyed survivors differ", () => {
    // Feature: bestiary-story, Property 4: Closed-eye and open-eyed survivors differ
    // **Validates: Requirements 4.2, 4.6**
    fc.assert(
      fc.property(fc.constantFrom(...SPECIES_LIST), fc.string(), (species, seed) => {
        const o = creature(species, seed, "survivor", {});
        const c = creature(species, seed, "survivor", {}, undefined, CLOSED);
        expect(c).not.toBe(o);
        expect(c.toUpperCase()).not.toContain("#F2B544");
      }),
    );
  });
});
