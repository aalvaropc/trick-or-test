import type { Species } from "trick-or-test/report";
import { describe, expect, it } from "vitest";
import { creature } from "../../src/bestiary/creature.js";
import { SPECIES_DRAWINGS } from "../../src/bestiary/species-drawings.js";
import type { CreatureState } from "../../src/bestiary/state.js";

const BONE = "#E9E2D0";
const SIZES = [
  { level: "L", size: 320, width: 2.6 },
  { level: "M", size: 96, width: 3.4 },
  { level: "S", size: 48, width: 6.3 },
] as const;
const CLOSED = { closedEyeSurvivor: true } as const;
const mutant = {
  file: "src/a.ts",
  location: { start: { line: 3 } },
  original: "a && b",
  replacement: "a || b",
  requirement: "4.3",
};

const SPECIES = Object.keys(SPECIES_DRAWINGS) as Species[];

const eyeCount = (species: Species, level: "L" | "M" | "S"): number => {
  const layer = SPECIES_DRAWINGS[species]?.live[level].find((l) => l.role === "eyes");
  return layer !== undefined && "eyes" in layer ? layer.eyes.length : 0;
};

const closed = (species: Species, size: number): string =>
  creature(species, "s", "survivor", mutant, size, CLOSED);

const lids = (svg: string): string[] => svg.match(/<path data-kind="eye"[^>]*\/>/g) ?? [];

describe("Closed-eye survivor lids", () => {
  it("39.4 the registry holds at least the three drawn Species", () => {
    expect(SPECIES).toEqual(expect.arrayContaining(["Hollow", "Oathbreaker", "Two-Face"]));
  });

  it("39.4 the Closed-eye survivor holds one path with data-kind eye for each eye of the Species at L, M and S", () => {
    for (const species of SPECIES) {
      for (const { level, size } of SIZES) {
        const expected = eyeCount(species, level);
        expect(expected, `${species} ${level}`).toBeGreaterThan(0);
        expect(lids(closed(species, size)), `${species} ${level}`).toHaveLength(expected);
      }
    }
  });

  it("39.4 it holds no circle with data-kind eye, no ring, no halo and no pupil", () => {
    for (const species of SPECIES) {
      for (const { size } of SIZES) {
        const svg = closed(species, size);
        expect(svg, `${species} ${size}`).not.toContain("<circle");
        expect(svg, `${species} ${size}`).not.toMatch(/<circle[^>]*data-kind="eye"/);
      }
    }
  });

  it("39.4 each lid has no fill, a bone stroke and round caps", () => {
    for (const species of SPECIES) {
      for (const { size, width } of SIZES) {
        for (const lid of lids(closed(species, size))) {
          expect(lid, `${species} ${size}`).toContain('fill="none"');
          expect(lid, `${species} ${size}`).toContain(`stroke="${BONE}"`);
          expect(lid, `${species} ${size}`).toContain('stroke-linecap="round"');
          expect(lid, `${species} ${size}`).toContain(`stroke-width="${width}"`);
        }
      }
    }
  });

  it("39.4 the Closed-eye survivor differs from the open survivor", () => {
    for (const species of SPECIES) {
      for (const { size } of SIZES) {
        expect(closed(species, size), `${species} ${size}`).not.toBe(
          creature(species, "s", "survivor", mutant, size),
        );
      }
    }
  });

  it("39.5 the Closed-eye survivor holds no ember colour value, and the tear of the Oathbreaker is drawn in bone", () => {
    for (const species of SPECIES) {
      for (const { size } of SIZES) {
        const svg = closed(species, size);
        expect(svg, `${species} ${size}`).not.toMatch(/#E5484D/i);
        expect(svg, `${species} ${size}`).not.toMatch(/#F2B544/i);
      }
    }
    for (const size of [320, 96]) {
      expect(closed("Oathbreaker", size)).toMatch(
        new RegExp(`<path data-kind="ember" d="[^"]*" fill="none" stroke="${BONE}"`),
      );
      expect(creature("Oathbreaker", "s", "survivor", mutant, size)).toMatch(
        /<path data-kind="ember" d="[^"]*" fill="none" stroke="#E5484D"/,
      );
    }
  });

  it("39.6 the option is ignored for killed, in the dark and ghost, whose strings are byte-identical to the call without it", () => {
    const others: readonly CreatureState[] = ["killed", "in-the-dark", "ghost"];
    for (const species of SPECIES) {
      for (const state of others) {
        for (const { size } of SIZES) {
          expect(creature(species, "s", state, mutant, size, CLOSED), `${species} ${state}`).toBe(
            creature(species, "s", state, mutant, size),
          );
        }
      }
    }
  });
});
