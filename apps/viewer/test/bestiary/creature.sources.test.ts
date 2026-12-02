import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { SPECIES_LIST } from "../../src/bestiary/creature.config.js";
import { SPECIES_DRAWINGS } from "../../src/bestiary/species-drawings.js";

const bestiary = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "src", "bestiary");
const read = (name: string): string => readFileSync(join(bestiary, name), "utf8");

const DATA_FILES = readdirSync(bestiary)
  .filter((name) => /^drawing-.+\.ts$/.test(name))
  .sort();
const NEW_FILES = [
  "creature.ts",
  "draw-layers.ts",
  "hatch.ts",
  "layers.ts",
  "levels.ts",
  "paint.ts",
  "prng.ts",
  "species-drawings.ts",
  ...DATA_FILES,
];

describe("Sources of the drawing", () => {
  it("37.1 the new files read no clock and no unseeded random source", () => {
    expect(DATA_FILES).toHaveLength(7);
    for (const name of NEW_FILES) {
      const text = read(name);
      expect(text, name).not.toMatch(/Math\.random|Date\b|performance\.now|crypto\./);
    }
  });

  it("37.9 the new files import no react", () => {
    for (const name of NEW_FILES) {
      expect(read(name), name).not.toMatch(/from\s+["']react(?:-dom)?(?:\/[^"']*)?["']/);
    }
  });

  it("37.9 the data files hold no http:// or https://", () => {
    for (const name of DATA_FILES) {
      expect(read(name), name).not.toMatch(/https?:\/\//);
    }
  });

  it("37.8 SPECIES_DRAWINGS has an entry for each of the seven Species", () => {
    expect(Object.keys(SPECIES_DRAWINGS).sort()).toEqual([...SPECIES_LIST].sort());
    for (const species of SPECIES_LIST) expect(SPECIES_DRAWINGS[species], species).toBeDefined();
  });
});
