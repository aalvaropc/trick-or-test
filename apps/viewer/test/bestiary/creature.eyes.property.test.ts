// Feature: bestiary-story, Property 46: The pupil stays inside its ring at the largest shift
// **Validates: Requirements 39.2, 39.3**
import type { Species } from "trick-or-test/report";
import { describe, expect, it } from "vitest";
import { creature } from "../../src/bestiary/creature.js";
import type { Eye } from "../../src/bestiary/layers.js";
import { eyeGeometry } from "../../src/bestiary/paint.js";
import { SPECIES_DRAWINGS } from "../../src/bestiary/species-drawings.js";

const MAX_EYE_SHIFT = 3;
const SPECIES = Object.keys(SPECIES_DRAWINGS) as Species[];

function eyesAtL(species: Species): readonly Eye[] {
  const drawing = SPECIES_DRAWINGS[species];
  const layer = drawing?.live.L.find((l) => "eyes" in l);
  return layer !== undefined && "eyes" in layer ? layer.eyes : [];
}

describe("creature eye properties", () => {
  for (const species of SPECIES) {
    it(`39.2 ${species} keeps the pupil inside the ring at the largest shift at L`, () => {
      const eyes = eyesAtL(species);
      expect(eyes.length).toBeGreaterThan(0);
      for (const geometry of eyeGeometry(eyes, "L")) {
        expect(geometry.ring).toBeDefined();
        const { ring, pupil } = geometry;
        if (ring === undefined) continue;
        expect(pupil.r + MAX_EYE_SHIFT).toBeLessThanOrEqual(ring.r + ring.strokeWidth / 2);
      }
    });

    it(`39.3 ${species} at L has one pupil with data-kind eye for each ring and no other element carries it`, () => {
      const eyes = eyesAtL(species);
      const svg = creature(species, "seed", "survivor", {}, 320);
      const pupils = svg.match(/<circle data-kind="eye"/g) ?? [];
      const rings =
        svg.match(/<circle cx="[^"]*" cy="[^"]*" r="[^"]*" fill="#0C0E12" stroke="#E5484D"/g) ?? [];
      expect(pupils).toHaveLength(eyes.length);
      expect(rings).toHaveLength(eyes.length);
      expect((svg.match(/data-kind="eye"/g) ?? []).length).toBe(eyes.length);
    });
  }
});
