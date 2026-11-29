// Feature: bestiary-viewer, Property R2: Glyph presence follows the size floor
import fc from "fast-check";
import { expect, it } from "vitest";
import { SPECIES_LIST } from "../../src/bestiary/creature.config.js";
import { type CreatureMutant, creature } from "../../src/bestiary/creature.js";
import { escapeXml } from "../../src/bestiary/escape-xml.js";
import type { CreatureState } from "../../src/bestiary/state.js";

const states: readonly CreatureState[] = ["survivor", "killed", "in-the-dark", "ghost"];

const maybe = <T>(a: fc.Arbitrary<T>) => fc.option(a, { nil: undefined });
const text = fc.oneof(fc.string(), fc.constantFrom("<&>", "\"'", "4.3", "a >= b", ""));

const mutantArb: fc.Arbitrary<CreatureMutant> = fc.record({
  file: maybe(text),
  location: maybe(fc.record({ start: fc.record({ line: fc.integer({ min: -5, max: 5000 }) }) })),
  original: maybe(text),
  replacement: maybe(text),
});

const renderSizeArb = fc.oneof(
  fc.constant(undefined),
  fc.constantFrom(0, 48, 198, 199, 200, 201, 320),
  fc.integer({ min: 0, max: 600 }),
);

const glyphOf = (svg: string): string[] => {
  const doc = new DOMParser().parseFromString(svg, "image/svg+xml");
  expect(doc.getElementsByTagName("parsererror")).toHaveLength(0);
  expect(doc.documentElement.localName).toBe("svg");
  expect(doc.getElementsByTagName("svg")).toHaveLength(1);
  return [...doc.querySelectorAll("[data-glyph]")].map((e) => e.textContent ?? "");
};

it("15.5 glyph presence follows the size floor and the glyph text is unchanged", () => {
  // **Validates: Requirements 15.5**
  fc.assert(
    fc.property(
      fc.constantFrom(...SPECIES_LIST),
      fc.string(),
      fc.constantFrom(...states),
      mutantArb,
      maybe(text),
      renderSizeArb,
      (species, seed, state, base, requirement, renderSize) => {
        const mutant = { ...base, requirement };
        const svg = creature(species, seed, state, mutant, renderSize);
        const glyphs = glyphOf(svg);
        const shown = renderSize === undefined || renderSize >= 200;
        expect(glyphs).toHaveLength(shown ? 1 : 0);
        if (shown) {
          const fourArg = glyphOf(creature(species, seed, state, base))[0];
          const expected =
            species === "Oathbreaker" && requirement !== undefined
              ? new DOMParser().parseFromString(`<t>${escapeXml(requirement)}</t>`, "image/svg+xml")
                  .documentElement.textContent
              : fourArg;
          expect(glyphs[0]).toBe(expected);
        }
        if (requirement === undefined && renderSize === undefined) {
          expect(svg).toBe(creature(species, seed, state, base));
        }
      },
    ),
  );
});
