import { describe, expect, it } from "vitest";
import { creature } from "../../src/bestiary/creature.js";

const INK = "#0C0E12";
const BONE = "#E9E2D0";
const MIST = "#7A8699";
const mutant = {
  file: "src/a.ts",
  location: { start: { line: 3 } },
  original: "a >= b",
  replacement: "a > b",
};

const kinds = (svg: string): string[] =>
  [...svg.matchAll(/data-kind="([^"]+)"/g)].map((m) => m[1] as string);

describe("Borderling states", () => {
  it("38.1 the survivor of Borderling at L, M and S", () => {
    expect(kinds(creature("Borderling", "s", "survivor", mutant, 320))).toEqual([
      "ctx",
      "limb",
      "limb",
      "limb",
      "body",
      "body",
      "body",
      "hatch",
      "fine",
      "eye",
      "eye",
    ]);
    expect(kinds(creature("Borderling", "s", "survivor", mutant, 96))).toEqual([
      "ctx",
      "limb",
      "limb",
      "limb",
      "body",
      "body",
      "body",
      "hatch",
      "eye",
      "eye",
    ]);
    expect(kinds(creature("Borderling", "s", "survivor", mutant, 48))).toEqual([
      "ctx",
      "limb",
      "limb",
      "body",
      "eye",
      "eye",
    ]);
    expect(creature("Borderling", "s", "survivor", mutant, 320)).toMatch(
      new RegExp(
        `<path data-kind="body" d="M34 130 C34 76 166 76 166 130[^"]*" fill="${INK}" stroke="${BONE}" stroke-width="3"`,
      ),
    );
  });

  it("38.2 the killed Borderling is its skeleton with no eye and no hatch, and the line stays", () => {
    const large = creature("Borderling", "s", "killed", mutant, 320);
    expect(kinds(large)).toEqual(["ctx", "bone", "bone", "bone", "socket", "bone", "bone", "bone"]);
    expect(kinds(creature("Borderling", "s", "killed", mutant, 96))).toEqual([
      "ctx",
      "bone",
      "bone",
      "bone",
      "socket",
      "bone",
    ]);
    expect(kinds(creature("Borderling", "s", "killed", mutant, 48))).toEqual([
      "ctx",
      "bone",
      "bone",
      "bone",
    ]);
    expect(large).not.toContain("<pattern");
    expect(large).not.toContain("<circle");
  });

  it("38.3 the in-the-dark Borderling is a mist silhouette with no eye and no hatch", () => {
    for (const size of [320, 96]) {
      const svg = creature("Borderling", "s", "in-the-dark", mutant, size);
      expect(kinds(svg)).toEqual(["ctx", "limb", "limb", "limb", "body", "body", "body"]);
      expect(svg).not.toContain("<pattern");
      expect(svg).not.toContain("<circle");
      expect(svg).toMatch(
        new RegExp(`<path data-kind="body" d="[^"]*" fill="${MIST}" stroke="${INK}"`),
      );
    }
    expect(kinds(creature("Borderling", "s", "in-the-dark", mutant, 48))).toEqual([
      "ctx",
      "limb",
      "limb",
      "body",
    ]);
  });

  it("38.4 the ghost Borderling is dotted mist with no fill and no opacity", () => {
    for (const size of [320, 96, 48]) {
      const svg = creature("Borderling", "s", "ghost", mutant, size);
      expect(svg).not.toContain("opacity");
      expect(svg).not.toContain("<pattern");
      expect(svg).not.toContain('data-kind="eye"');
      expect(svg).toMatch(
        new RegExp(
          `<path data-kind="body" d="[^"]*" fill="none" stroke="${MIST}" stroke-width="\\d[\\d.]*" stroke-dasharray="0.1 [\\d.]+"`,
        ),
      );
    }
  });
});

describe("Miscount states", () => {
  it("38.1 the survivor of Miscount at L, M and S", () => {
    expect(kinds(creature("Miscount", "s", "survivor", mutant, 320))).toEqual([
      "limb",
      "limb",
      "body",
      "hatch",
      "fine",
      "eye",
      "eye",
    ]);
    expect(kinds(creature("Miscount", "s", "survivor", mutant, 96))).toEqual([
      "limb",
      "limb",
      "body",
      "hatch",
      "eye",
      "eye",
    ]);
    expect(kinds(creature("Miscount", "s", "survivor", mutant, 48))).toEqual([
      "limb",
      "body",
      "eye",
      "eye",
    ]);
    expect(creature("Miscount", "s", "survivor", mutant, 320)).toMatch(
      new RegExp(
        `<path data-kind="body" d="M22 156 A12 12 0 1 0 46 156[^"]*" fill="${INK}" stroke="${BONE}" stroke-width="3"`,
      ),
    );
  });

  it("38.2 the killed Miscount is its skeleton with no eye and no hatch", () => {
    const large = creature("Miscount", "s", "killed", mutant, 320);
    expect(kinds(large)).toEqual([
      "bone",
      "bone",
      "bone",
      "bone",
      "boneI",
      "socket",
      "bone",
      "bone",
    ]);
    expect(kinds(creature("Miscount", "s", "killed", mutant, 96))).toEqual([
      "bone",
      "bone",
      "bone",
      "boneI",
      "socket",
    ]);
    expect(kinds(creature("Miscount", "s", "killed", mutant, 48))).toEqual([
      "bone",
      "bone",
      "bone",
    ]);
    expect(large).not.toContain("<pattern");
    expect(large).not.toContain("<circle");
  });

  it("38.3 the in-the-dark Miscount is a mist silhouette with no eye and no hatch", () => {
    for (const size of [320, 96]) {
      const svg = creature("Miscount", "s", "in-the-dark", mutant, size);
      expect(kinds(svg)).toEqual(["limb", "limb", "body"]);
      expect(svg).not.toContain("<pattern");
      expect(svg).not.toContain("<circle");
      expect(svg).toMatch(
        new RegExp(`<path data-kind="body" d="[^"]*" fill="${MIST}" stroke="${INK}"`),
      );
    }
    expect(kinds(creature("Miscount", "s", "in-the-dark", mutant, 48))).toEqual(["limb", "body"]);
  });

  it("38.4 the ghost Miscount is dotted mist with no fill and no opacity", () => {
    for (const size of [320, 96, 48]) {
      const svg = creature("Miscount", "s", "ghost", mutant, size);
      expect(svg).not.toContain("opacity");
      expect(svg).not.toContain("<pattern");
      expect(svg).not.toContain('data-kind="eye"');
      expect(svg).toMatch(
        new RegExp(
          `<path data-kind="body" d="[^"]*" fill="none" stroke="${MIST}" stroke-width="\\d[\\d.]*" stroke-dasharray="0.1 [\\d.]+"`,
        ),
      );
    }
  });
});
