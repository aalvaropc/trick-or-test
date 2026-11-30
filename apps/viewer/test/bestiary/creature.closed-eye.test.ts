import { describe, expect, it } from "vitest";
import { SPECIES_LIST } from "../../src/bestiary/creature.config.js";
import { creature } from "../../src/bestiary/creature.js";
import type { CreatureState } from "../../src/bestiary/state.js";

const STATES: readonly CreatureState[] = ["survivor", "killed", "in-the-dark", "ghost"];
const SEED = "oath-4.3-threshold-before-coupon";
const MUTANT = {
  file: "src/cart.ts",
  location: { start: { line: 12 } },
  original: ">=",
  replacement: ">",
};
const TOKENS = ["#0C0E12", "#E9E2D0", "#F2B544", "#4CC38A", "#7A8699", "#E5484D"];
const LIT = "#F2B544";
const EYES_PER_SPECIES: Readonly<Record<string, number>> = {
  Borderling: 2,
  Miscount: 1,
  "Two-Face": 2,
  Hollow: 2,
  Impostor: 1,
  Oathbreaker: 2,
  Unclassified: 1,
};

const open = (species: (typeof SPECIES_LIST)[number]): string =>
  creature(species, SEED, "survivor", MUTANT);
const closed = (species: (typeof SPECIES_LIST)[number]): string =>
  creature(species, SEED, "survivor", MUTANT, undefined, { closedEyeSurvivor: true });
const bodyCurves = (svg: string): string[] => svg.match(/<path data-kind="curve"[^>]*>/g) ?? [];
const num = (s: string): number => Number(s);

describe("closed-eye survivor", () => {
  it("4.1 absent or false option is byte-identical to the five-argument call", () => {
    for (const species of SPECIES_LIST) {
      for (const state of STATES) {
        const base = creature(species, SEED, state, MUTANT, 96);
        expect(creature(species, SEED, state, MUTANT, 96, undefined)).toBe(base);
        expect(creature(species, SEED, state, MUTANT, 96, {})).toBe(base);
        expect(creature(species, SEED, state, MUTANT, 96, { closedEyeSurvivor: false })).toBe(base);
      }
    }
  });

  it("4.2 closed eyes keep the body stroke and fill, the eye count and the eye positions, use no lit-eye colour and no colour outside the tokens", () => {
    for (const species of SPECIES_LIST) {
      const o = open(species);
      const c = closed(species);
      expect(bodyCurves(c)).toEqual(bodyCurves(o));
      expect(bodyCurves(c)[0]).toContain('fill="#0C0E12" stroke="#E9E2D0"');
      const openEyes = [...o.matchAll(/<circle data-kind="eye"[^>]*cx="([^"]+)" cy="([^"]+)"/g)];
      const closedEyes = [...c.matchAll(/<path data-kind="eye"[^>]*d="M ([-\d.]+) ([-\d.]+) /g)];
      expect(openEyes).toHaveLength(EYES_PER_SPECIES[species] as number);
      expect(closedEyes).toHaveLength(openEyes.length);
      closedEyes.forEach((m, i) => {
        const [, cx, cy] = openEyes[i] as RegExpMatchArray;
        expect(Math.abs(num(m[1] as string) + 4 - num(cx as string))).toBeLessThan(0.11);
        expect(m[2]).toBe(cy);
      });
      expect(c).toMatch(/<path data-kind="eye" fill="none" stroke="#E9E2D0"/);
      expect(c).not.toContain("<circle");
      expect(c.toUpperCase()).not.toContain(LIT);
      const colours = c.match(/#[0-9A-Fa-f]{6}/g) ?? [];
      for (const colour of colours) expect(TOKENS).toContain(colour.toUpperCase());
    }
  });

  it("4.5 the option is ignored for every state except survivor", () => {
    for (const species of SPECIES_LIST) {
      for (const state of STATES.filter((s) => s !== "survivor")) {
        expect(creature(species, SEED, state, MUTANT, 96, { closedEyeSurvivor: true })).toBe(
          creature(species, SEED, state, MUTANT, 96),
        );
      }
    }
  });

  it("4.6 the closed-eye survivor differs from the open-eyed survivor", () => {
    for (const species of SPECIES_LIST) {
      expect(closed(species)).not.toBe(open(species));
    }
  });
});
