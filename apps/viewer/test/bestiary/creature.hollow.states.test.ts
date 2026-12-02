import { describe, expect, it } from "vitest";
import { creature } from "../../src/bestiary/creature.js";

const INK = "#0C0E12";
const MIST = "#7A8699";
const mutant = {
  file: "src/a.ts",
  location: { start: { line: 3 } },
  original: "{ return 1; }",
  replacement: "{}",
};

const kinds = (svg: string): string[] =>
  [...svg.matchAll(/data-kind="([^"]+)"/g)].map((m) => m[1] as string);

describe("Hollow states", () => {
  it("38.1 the survivor of Hollow at L, M and S", () => {
    expect(kinds(creature("Hollow", "s", "survivor", mutant, 320))).toEqual([
      "body",
      "hatch",
      "mid",
      "eye",
      "eye",
    ]);
    expect(kinds(creature("Hollow", "s", "survivor", mutant, 96))).toEqual([
      "body",
      "hatch",
      "mid",
      "eye",
      "eye",
    ]);
    expect(kinds(creature("Hollow", "s", "survivor", mutant, 48))).toEqual(["body", "eye", "eye"]);
    expect(creature("Hollow", "s", "survivor", mutant, 320)).toMatch(
      /<path data-kind="body" d="M46 184[^"]*" fill="#0C0E12" stroke="#E9E2D0" stroke-width="3"/,
    );
  });

  it("38.2 the killed Hollow is its skeleton with no eye and no hatch", () => {
    const large = creature("Hollow", "s", "killed", mutant, 320);
    expect(kinds(large)).toEqual(["bone", "bone", "bone", "boneI", "socket", "bone"]);
    expect(kinds(creature("Hollow", "s", "killed", mutant, 96))).toEqual([
      "bone",
      "bone",
      "boneI",
      "socket",
    ]);
    expect(kinds(creature("Hollow", "s", "killed", mutant, 48))).toEqual(["bone", "bone", "bone"]);
    expect(large).not.toContain("<pattern");
    expect(large).not.toContain("<circle");
  });

  it("38.3 the in-the-dark Hollow is a mist silhouette with no eye and no hatch", () => {
    for (const size of [320, 96]) {
      const svg = creature("Hollow", "s", "in-the-dark", mutant, size);
      expect(kinds(svg)).toEqual(["body", "mid"]);
      expect(svg).not.toContain("<pattern");
      expect(svg).not.toContain("<circle");
      expect(svg).toMatch(
        new RegExp(`<path data-kind="body" d="[^"]*" fill="${MIST}" stroke="${INK}"`),
      );
    }
    expect(kinds(creature("Hollow", "s", "in-the-dark", mutant, 48))).toEqual(["body"]);
  });

  it("38.4 the ghost Hollow is dotted mist with no fill and no opacity", () => {
    for (const size of [320, 96, 48]) {
      const svg = creature("Hollow", "s", "ghost", mutant, size);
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
