// Feature: bestiary-story, Property 42: The paint uses only tokens, none or the hatch pattern
// **Validates: Requirements 38.7, 40.6**
import fc from "fast-check";
import type { Species } from "trick-or-test/report";
import { describe, expect, it } from "vitest";
import { COLOR_TOKENS } from "../../src/bestiary/creature.config.js";
import { type CreatureMutant, creature } from "../../src/bestiary/creature.js";
import { SPECIES_DRAWINGS } from "../../src/bestiary/species-drawings.js";
import type { CreatureState } from "../../src/bestiary/state.js";

const SPECIES = Object.keys(SPECIES_DRAWINGS) as Species[];
const STATES: readonly CreatureState[] = ["survivor", "killed", "in-the-dark", "ghost"];
const ALLOWED = new Set<string>([
  COLOR_TOKENS.ink,
  COLOR_TOKENS.bone,
  COLOR_TOKENS.verdigris,
  COLOR_TOKENS.mist,
  COLOR_TOKENS.ember,
  "none",
]);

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

/** The string without the title and glyph text, which carry the text of the mutant. */
const markup = (svg: string): string =>
  svg.replace(/<title>[\s\S]*?<\/title>/, "").replace(/<text[^>]*>[\s\S]*?<\/text>/, "");

describe("creature paint properties", () => {
  it("38.7 the loop covers at least one Species", () => {
    expect(SPECIES.length).toBeGreaterThan(0);
  });

  it("38.7 every fill and stroke is a token other than amber, none or a pattern defined in the string", () => {
    fc.assert(
      fc.property(
        fc.constantFrom(...SPECIES),
        fc.string(),
        fc.constantFrom(...STATES),
        mutantArb,
        sizeArb,
        fc.boolean(),
        (species, seed, state, mutant, size, closedEyeSurvivor) => {
          const svg = creature(species, seed, state, mutant, size, { closedEyeSurvivor });
          const body = markup(svg);
          const ids = [...body.matchAll(/<pattern id="([^"]+)"/g)].map((m) => m[1]);
          const values = [...body.matchAll(/\s(?:fill|stroke)="([^"]*)"/g)].map((m) => m[1] ?? "");
          expect(values.length).toBeGreaterThan(0);
          for (const value of values) {
            const url = /^url\(#([^)]+)\)$/.exec(value);
            if (url !== null) {
              expect(ids).toContain(url[1]);
            } else {
              expect(ALLOWED.has(value)).toBe(true);
            }
          }
          expect(svg.toUpperCase()).not.toContain(COLOR_TOKENS.amber);
        },
      ),
    );
  });

  it("40.6 the string holds no opacity, gradient, filter, ellipse, rect or web address", () => {
    fc.assert(
      fc.property(
        fc.constantFrom(...SPECIES),
        fc.string(),
        fc.constantFrom(...STATES),
        mutantArb,
        sizeArb,
        fc.boolean(),
        (species, seed, state, mutant, size, closedEyeSurvivor) => {
          const body = markup(creature(species, seed, state, mutant, size, { closedEyeSurvivor }));
          expect(body).not.toMatch(/opacity|gradient|filter|<ellipse|<rect/i);
          expect(body.replace('xmlns="http://www.w3.org/2000/svg"', "")).not.toMatch(/https?:\/\//);
        },
      ),
    );
  });
});
