import { describe, expect, it } from "vitest";
import { creature } from "../../src/bestiary/creature.js";
import { CREATURE_SIZES } from "../../src/bestiary/creature-sizes.js";

const mutant = { file: "src/a.ts", original: "a >= b", replacement: "a > b" };
const glyphCount = (svg: string): number => (svg.match(/data-glyph/g) ?? []).length;

describe("creature glyph size floor", () => {
  it("15.5 renderSize 199 draws no glyph", () => {
    expect(glyphCount(creature("Borderling", "s", "survivor", mutant, 199))).toBe(0);
  });

  it("15.5 renderSize 200 draws the glyph", () => {
    expect(glyphCount(creature("Borderling", "s", "survivor", mutant, 200))).toBe(1);
  });

  it("15.5 renderSize 201 draws the glyph", () => {
    expect(glyphCount(creature("Borderling", "s", "survivor", mutant, 201))).toBe(1);
  });

  it("15.5 no renderSize draws the glyph", () => {
    expect(glyphCount(creature("Borderling", "s", "survivor", mutant))).toBe(1);
  });

  const small = [
    ["sealDrawing", 64],
    ["sealCreature", 56],
    ["panelList", 48],
    ["straysStrip", 56],
    ["speciesLegend", 96],
    ["huntEntry", 48],
  ] as const;

  for (const [place, px] of small) {
    it(`15.5 place ${place} (${px}px) draws no glyph`, () => {
      expect(CREATURE_SIZES[place]).toBe(px);
      expect(glyphCount(creature("Miscount", "s", "killed", mutant, CREATURE_SIZES[place]))).toBe(
        0,
      );
    });
  }

  it("15.5 place specimenPlate (320px) draws the glyph", () => {
    expect(CREATURE_SIZES.specimenPlate).toBe(320);
    expect(
      glyphCount(creature("Miscount", "s", "killed", mutant, CREATURE_SIZES.specimenPlate)),
    ).toBe(1);
  });
});
