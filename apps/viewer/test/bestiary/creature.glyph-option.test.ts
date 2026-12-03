import { cleanup, render } from "@testing-library/react";
import { createElement } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { Creature } from "../../src/bestiary/Creature.js";
import { STATE_LABEL, StateShape } from "../../src/bestiary/CreatureLink.js";
import { creature } from "../../src/bestiary/creature.js";
import { STATE_WORDS } from "../../src/screens/verdict/state-words.js";

const MUTANT = {
  file: "src/price.ts",
  location: { start: { line: 24 } },
  original: "return Math.max(0, Math.min(raw, subtotal));",
  replacement: "return Math.min(raw, subtotal);",
  requirement: "7.4",
};

afterEach(cleanup);

describe("the option glyph of the creature", () => {
  it("62.4 glyph false draws no glyph text on a plate", () => {
    const svg = creature("Oathbreaker", "s", "survivor", MUTANT, 320, { glyph: false });
    expect(svg).not.toContain("data-glyph");
    expect(svg).not.toContain(">7.4<");
    expect(svg.startsWith("<svg")).toBe(true);
  });

  it("62.4 glyph absent or true gives the drawing of today, with its glyph", () => {
    const today = creature("Oathbreaker", "s", "survivor", MUTANT, 320);
    expect(today).toContain('data-glyph="true"');
    expect(today).toContain(">7.4<");
    expect(creature("Oathbreaker", "s", "survivor", MUTANT, 320, { glyph: true })).toBe(today);
    expect(creature("Oathbreaker", "s", "survivor", MUTANT, 320, {})).toBe(today);
  });

  it("62.4 glyph false changes nothing under the plate size, where no glyph is drawn", () => {
    const small = creature("Miscount", "s", "killed", MUTANT, 48);
    expect(creature("Miscount", "s", "killed", MUTANT, 48, { glyph: false })).toBe(small);
  });

  it("62.4 the Creature component passes the prop glyph to the generator", () => {
    const draw = (glyph: boolean | undefined) =>
      render(
        createElement(Creature, {
          species: "Two-Face",
          seed: "s",
          state: "survivor",
          mutant: { original: "a && b", replacement: "a || b" },
          place: "specimenPlate",
          glyph,
        }),
      ).container;
    expect(draw(undefined).querySelector("[data-glyph]")?.textContent).toBe("||");
    cleanup();
    expect(draw(true).querySelector("[data-glyph]")?.textContent).toBe("||");
    cleanup();
    expect(draw(false).querySelector("[data-glyph]")).toBeNull();
  });
});

describe("the shared exports", () => {
  it("62.4 STATE_LABEL holds the words that the Verdict copies in STATE_WORDS", () => {
    expect(STATE_LABEL).toEqual(STATE_WORDS);
  });

  it("62.4 StateShape draws one 14 px shape per state, hidden from assistive technology", () => {
    for (const state of ["survivor", "killed", "in-the-dark", "ghost"] as const) {
      const { container } = render(createElement(StateShape, { state }));
      const svg = container.querySelector("svg.creature-link__shape");
      expect(svg?.getAttribute("data-state-shape")).toBe(state);
      expect(svg?.getAttribute("width")).toBe("14");
      expect(svg?.getAttribute("aria-hidden")).toBe("true");
      cleanup();
    }
  });
});
