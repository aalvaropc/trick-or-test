import { describe, expect, it } from "vitest";
import { creature } from "../../src/bestiary/creature.js";

const INK = "#0C0E12";
const BONE = "#E9E2D0";
const MIST = "#7A8699";
const mutant = {
  file: "src/a.ts",
  location: { start: { line: 3 } },
  original: "Math.min(a, b)",
  replacement: "Math.max(a, b)",
};

const kinds = (svg: string): string[] =>
  [...svg.matchAll(/data-kind="([^"]+)"/g)].map((m) => m[1] as string);

describe("Impostor states", () => {
  it("38.1 the survivor of Impostor at L, M and S", () => {
    expect(kinds(creature("Impostor", "s", "survivor", mutant, 320))).toEqual([
      "ctx",
      "ctxfine",
      "limb",
      "body",
      "hatch",
      "eye",
      "eye",
    ]);
    expect(kinds(creature("Impostor", "s", "survivor", mutant, 96))).toEqual([
      "ctx",
      "limb",
      "body",
      "hatch",
      "eye",
      "eye",
    ]);
    expect(kinds(creature("Impostor", "s", "survivor", mutant, 48))).toEqual([
      "ctx",
      "limb",
      "body",
      "eye",
      "eye",
    ]);
    expect(creature("Impostor", "s", "survivor", mutant, 320)).toMatch(
      new RegExp(
        `<path data-kind="body" d="M40 114 A46 46 0 1 0 132 114[^"]*" fill="${INK}" stroke="${BONE}" stroke-width="3"`,
      ),
    );
  });

  it("38.2 the killed Impostor is its skeleton and its dashed twin, with no eye and no hatch", () => {
    const large = creature("Impostor", "s", "killed", mutant, 320);
    expect(kinds(large)).toEqual(["twin", "twinfine", "boneI", "socket", "bone", "bone", "bone"]);
    expect(kinds(creature("Impostor", "s", "killed", mutant, 96))).toEqual([
      "twin",
      "boneI",
      "socket",
      "bone",
      "bone",
    ]);
    expect(kinds(creature("Impostor", "s", "killed", mutant, 48))).toEqual([
      "twin",
      "boneI",
      "bone",
    ]);
    expect(large).not.toContain("<pattern");
    expect(large).not.toContain("<circle");
  });

  it("38.3 the in-the-dark Impostor is a mist silhouette with no eye and no hatch", () => {
    for (const size of [320, 96, 48]) {
      const svg = creature("Impostor", "s", "in-the-dark", mutant, size);
      expect(kinds(svg)).toEqual(["ctx", "limb", "body"]);
      expect(svg).not.toContain("<pattern");
      expect(svg).not.toContain("<circle");
      expect(svg).toMatch(
        new RegExp(`<path data-kind="body" d="[^"]*" fill="${MIST}" stroke="${INK}"`),
      );
    }
  });

  it("38.4 the ghost Impostor is dotted mist with no fill and no opacity", () => {
    for (const size of [320, 96, 48]) {
      const svg = creature("Impostor", "s", "ghost", mutant, size);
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

describe("Unclassified states", () => {
  it("38.1 the survivor of Unclassified at L, M and S", () => {
    expect(kinds(creature("Unclassified", "s", "survivor", mutant, 320))).toEqual([
      "body",
      "fine",
      "eye",
      "eye",
      "body",
      "hatch",
    ]);
    expect(kinds(creature("Unclassified", "s", "survivor", mutant, 96))).toEqual([
      "body",
      "eye",
      "eye",
      "body",
      "hatch",
    ]);
    expect(kinds(creature("Unclassified", "s", "survivor", mutant, 48))).toEqual([
      "body",
      "body",
      "eye",
      "eye",
    ]);
    expect(creature("Unclassified", "s", "survivor", mutant, 320)).toMatch(
      new RegExp(
        `<path data-kind="body" d="M48 112 C52 76 72 32 100 32[^"]*" fill="${INK}" stroke="${BONE}" stroke-width="3"`,
      ),
    );
  });

  it("38.2 the killed Unclassified is a broken shell around a skull, with no eye and no hatch", () => {
    const large = creature("Unclassified", "s", "killed", mutant, 320);
    expect(kinds(large)).toEqual(["bone", "boneI", "socket", "boneI", "bone"]);
    expect(kinds(creature("Unclassified", "s", "killed", mutant, 96))).toEqual([
      "bone",
      "boneI",
      "boneI",
    ]);
    expect(kinds(creature("Unclassified", "s", "killed", mutant, 48))).toEqual([
      "bone",
      "bone",
      "boneI",
    ]);
    expect(large).not.toContain("<pattern");
    expect(large).not.toContain("<circle");
  });

  it("38.3 the in-the-dark Unclassified is a mist silhouette with no eye and no hatch", () => {
    for (const size of [320, 96, 48]) {
      const svg = creature("Unclassified", "s", "in-the-dark", mutant, size);
      expect(kinds(svg)).toEqual(["body", "body"]);
      expect(svg).not.toContain("<pattern");
      expect(svg).not.toContain("<circle");
      expect(svg).toMatch(
        new RegExp(`<path data-kind="body" d="[^"]*" fill="${MIST}" stroke="${INK}"`),
      );
    }
  });

  it("38.4 the ghost Unclassified is dotted mist with no fill and no opacity", () => {
    for (const size of [320, 96, 48]) {
      const svg = creature("Unclassified", "s", "ghost", mutant, size);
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
