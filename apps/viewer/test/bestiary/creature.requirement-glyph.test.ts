import type { Species } from "trick-or-test/report";
import { describe, expect, it } from "vitest";
import { creature } from "../../src/bestiary/creature.js";
import type { CreatureState } from "../../src/bestiary/state.js";

const glyphOf = (svg: string): string | undefined =>
  /<text data-glyph="true"[^>]*>([^<]*)<\/text>/.exec(svg)?.[1];

const SPECIES: Species[] = [
  "Borderling",
  "Miscount",
  "Two-Face",
  "Hollow",
  "Impostor",
  "Oathbreaker",
  "Unclassified",
];
const STATES: CreatureState[] = ["survivor", "killed", "in-the-dark", "ghost"];

describe("creature requirement glyph", () => {
  it("15.3 an Oathbreaker with a requirement draws the requirement id as its glyph", () => {
    const svg = creature("Oathbreaker", "oath-7.4-x", "survivor", {
      file: "src/a.ts",
      original: "a >= b",
      replacement: "a > b",
      requirement: "7.4",
    });
    expect(glyphOf(svg)).toBe("7.4");
  });

  it("15.3 the requirement glyph is escaped", () => {
    const svg = creature("Oathbreaker", "s", "survivor", { requirement: '<&">' });
    expect(glyphOf(svg)).toBe("&lt;&amp;&quot;&gt;");
    expect(svg).not.toContain('<&">');
  });

  it("15.3 the requirement wins over whatever glyphFor finds in the code text", () => {
    const withText = creature("Oathbreaker", "s", "killed", {
      original: "x === 1",
      replacement: "4.3",
      requirement: "7.4",
    });
    expect(glyphOf(withText)).toBe("7.4");
  });

  it("15.4 an Oathbreaker without requirement keeps its output byte for byte", () => {
    const base = { file: "src/a.ts", original: "a", replacement: "4.3" };
    expect(creature("Oathbreaker", "s", "survivor", { ...base, requirement: undefined })).toBe(
      creature("Oathbreaker", "s", "survivor", base),
    );
    expect(glyphOf(creature("Oathbreaker", "s", "survivor", base))).toBe("4.3");
  });

  it("15.4 every other species ignores the requirement, byte for byte", () => {
    const base = { file: "src/a.ts", original: "a >= b", replacement: "a > b" };
    for (const species of SPECIES) {
      if (species === "Oathbreaker") continue;
      for (const state of STATES) {
        expect(creature(species, "seed", state, { ...base, requirement: "7.4" })).toBe(
          creature(species, "seed", state, base),
        );
      }
    }
  });
});
