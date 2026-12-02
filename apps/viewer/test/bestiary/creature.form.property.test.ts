// Feature: bestiary-story, Property 44: Every drawing is well formed, absolute, in range and inside the box
// **Validates: Requirements 40.1, 40.2, 40.4, 40.5, 40.8, 41.1**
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

const ARITY: Readonly<Record<string, number>> = { M: 2, L: 2, C: 6, Q: 4, A: 7, Z: 0 };

/** Numbers and points of a path. The radii, angle and flags of an arc are not points. */
function parsePath(d: string): { numbers: number[]; points: Array<[number, number]> } {
  const numbers: number[] = [];
  const points: Array<[number, number]> = [];
  for (const [, command, args] of d.matchAll(/([A-Za-z])([^A-Za-z]*)/g)) {
    const values = (args ?? "").match(/-?\d+(?:\.\d+)?/g)?.map(Number) ?? [];
    numbers.push(...values);
    const size = ARITY[command ?? ""] ?? 0;
    for (let i = 0; size > 0 && i + size <= values.length; i += size) {
      const chunk = values.slice(i, i + size);
      const pointValues = command === "A" ? chunk.slice(5) : chunk;
      for (let j = 0; j + 1 < pointValues.length; j += 2) {
        points.push([pointValues[j] as number, pointValues[j + 1] as number]);
      }
    }
  }
  return { numbers, points };
}

function parse(svg: string): Document {
  const doc = new DOMParser().parseFromString(svg, "image/svg+xml");
  expect(doc.getElementsByTagName("parsererror")).toHaveLength(0);
  return doc;
}

const inRange = (n: number, min: number, max: number): boolean => n >= min && n <= max;

describe("creature form properties", () => {
  it("40.8 the loop covers at least one Species", () => {
    expect(SPECIES.length).toBeGreaterThan(0);
  });

  it("40.8 a drawing never throws and has one root svg with a title, at most one defs, the layers and the glyph last", () => {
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
          const doc = parse(svg);
          expect(doc.getElementsByTagName("svg")).toHaveLength(1);
          const children = Array.from(doc.documentElement.children).map((c) => c.localName);
          expect(children[0]).toBe("title");
          expect(children.filter((c) => c === "title")).toHaveLength(1);
          expect(children.filter((c) => c === "defs").length).toBeLessThanOrEqual(1);
          const texts = children.filter((c) => c === "text");
          const plate = size === undefined || !Number.isFinite(size) || size >= 200;
          expect(texts).toHaveLength(plate ? 1 : 0);
          if (plate) expect(children[children.length - 1]).toBe("text");
        },
      ),
    );
  });

  it("40.1 40.2 41.1 every d is absolute, every number is from -16 to 216 and every point from 0 to 200", () => {
    fc.assert(
      fc.property(
        fc.constantFrom(...SPECIES),
        fc.string(),
        fc.constantFrom(...STATES),
        mutantArb,
        sizeArb,
        fc.boolean(),
        (species, seed, state, mutant, size, closedEyeSurvivor) => {
          const doc = parse(creature(species, seed, state, mutant, size, { closedEyeSurvivor }));
          for (const path of Array.from(doc.getElementsByTagName("path"))) {
            const d = path.getAttribute("d") ?? "";
            expect(d).toMatch(/^[MLCQAZ0-9 .-]+$/);
            const { numbers, points } = parsePath(d);
            for (const n of numbers) expect(inRange(n, -16, 216)).toBe(true);
            for (const [x, y] of points) {
              expect(inRange(x, 0, 200)).toBe(true);
              expect(inRange(y, 0, 200)).toBe(true);
            }
          }
          for (const el of Array.from(doc.querySelectorAll("circle, text"))) {
            const pairs: Array<[string, string]> =
              el.localName === "circle" ? [["cx", "cy"]] : [["x", "y"]];
            for (const [a, b] of pairs) {
              expect(inRange(Number(el.getAttribute(a)), 0, 200)).toBe(true);
              expect(inRange(Number(el.getAttribute(b)), 0, 200)).toBe(true);
            }
          }
        },
      ),
    );
  });

  it("40.5 the title and the glyph are escaped, so the number of < does not depend on the text of the mutant", () => {
    fc.assert(
      fc.property(
        fc.constantFrom(...SPECIES),
        fc.string(),
        fc.constantFrom(...STATES),
        mutantArb,
        sizeArb,
        (species, seed, state, mutant, size) => {
          const count = (svg: string): number => (svg.match(/</g) ?? []).length;
          expect(count(creature(species, seed, state, mutant, size))).toBe(
            count(creature(species, seed, state, {}, size)),
          );
        },
      ),
    );
  });
});
