import { describe, expect, it } from "vitest";
import { creature } from "../../src/bestiary/creature.js";

const BONE = "#E9E2D0";
const INK = "#0C0E12";
const MIST = "#7A8699";
const mutant = {
  file: "src/a.ts",
  location: { start: { line: 3 } },
  original: "a && b",
  replacement: "a || b",
};

const kinds = (svg: string): string[] =>
  [...svg.matchAll(/data-kind="([^"]+)"/g)].map((m) => m[1] as string);

describe("Two-Face states", () => {
  it("38.1 the survivor of Two-Face at L, M and S", () => {
    expect(kinds(creature("Two-Face", "s", "survivor", mutant, 320))).toEqual([
      "limb",
      "solid",
      "body",
      "hatch",
      "eye",
      "eye",
    ]);
    expect(kinds(creature("Two-Face", "s", "survivor", mutant, 96))).toEqual([
      "limb",
      "solid",
      "body",
      "hatch",
      "eye",
      "eye",
    ]);
    expect(kinds(creature("Two-Face", "s", "survivor", mutant, 48))).toEqual([
      "limb",
      "solid",
      "body",
      "eye",
      "eye",
    ]);
    const large = creature("Two-Face", "s", "survivor", mutant, 320);
    expect(large).toContain(`data-kind="solid"`);
    expect(large).toMatch(
      /<path data-kind="solid" d="[^"]*" fill="#E9E2D0" stroke="#E9E2D0" stroke-width="3"/,
    );
    expect(large).toMatch(
      /<path data-kind="body" d="[^"]*" fill="#0C0E12" stroke="#E9E2D0" stroke-width="3"/,
    );
    expect(creature("Two-Face", "s", "survivor", mutant, 48)).toMatch(
      /<path data-kind="body" d="[^"]*" fill="#0C0E12" stroke="#E9E2D0" stroke-width="8.4"/,
    );
  });

  it("38.2 the killed Two-Face is its skeleton with no eye and no hatch", () => {
    const large = creature("Two-Face", "s", "killed", mutant, 320);
    expect(kinds(large)).toEqual(["bone", "bone", "socket", "bone", "bone", "bone"]);
    expect(kinds(creature("Two-Face", "s", "killed", mutant, 96))).toEqual([
      "bone",
      "bone",
      "socket",
      "bone",
    ]);
    expect(kinds(creature("Two-Face", "s", "killed", mutant, 48))).toEqual([
      "bone",
      "bone",
      "bone",
    ]);
    expect(large).not.toContain("<pattern");
    expect(large).not.toContain("<circle");
    expect(large).toMatch(
      /<path data-kind="bone" d="[^"]*" fill="none" stroke="#E9E2D0" stroke-width="1.8"/,
    );
  });

  it("38.3 the in-the-dark Two-Face is a mist silhouette with no eye and no hatch", () => {
    for (const size of [320, 96, 48]) {
      const svg = creature("Two-Face", "s", "in-the-dark", mutant, size);
      expect(kinds(svg)).toEqual(["limb", "solid", "body"]);
      expect(svg).not.toContain("<pattern");
      expect(svg).not.toContain("<circle");
      expect(svg).toMatch(
        new RegExp(`<path data-kind="body" d="[^"]*" fill="${MIST}" stroke="${INK}"`),
      );
    }
  });

  it("38.4 the ghost Two-Face is dotted mist with no fill and no opacity", () => {
    for (const size of [320, 96, 48]) {
      const svg = creature("Two-Face", "s", "ghost", mutant, size);
      expect(kinds(svg)).toEqual(["limb", "solid", "body"]);
      expect(svg).not.toContain("opacity");
      expect(svg).not.toContain("<pattern");
      expect(svg).toMatch(
        new RegExp(
          `<path data-kind="body" d="[^"]*" fill="none" stroke="${MIST}" stroke-width="\\d[\\d.]*" stroke-dasharray="0.1 [\\d.]+"`,
        ),
      );
      expect(svg).not.toContain(BONE.toLowerCase());
    }
  });

  it("38.8 the Plate at 320 is L for survivor and killed and M for in the dark and ghost", () => {
    expect(creature("Two-Face", "s", "survivor", mutant, 320)).toContain('stroke-width="3"');
    expect(creature("Two-Face", "s", "killed", mutant, 320)).toContain('stroke-width="1.8"');
    const dark = creature("Two-Face", "s", "in-the-dark", mutant, 320);
    expect(dark).toContain(
      '<path data-kind="limb" d="M80 150 L76 178 L62 180 M120 162 L124 186 L138 188" fill="none" stroke="#7A8699" stroke-width="4.2"',
    );
    expect(dark).toContain('<path data-kind="body" d="M100 54');
    expect(dark).toContain('stroke="#0C0E12" stroke-width="3"');
    expect(creature("Two-Face", "s", "ghost", mutant, 320)).toContain('stroke-dasharray="0.1 9.5"');
  });
});

describe("Oathbreaker states", () => {
  const oath = { ...mutant, requirement: "7.4" };

  it("38.1 the survivor of the Oathbreaker at L, M and S", () => {
    expect(kinds(creature("Oathbreaker", "s", "survivor", oath, 320))).toEqual([
      "limb",
      "body",
      "hatch",
      "eye",
      "eye",
      "prop",
      "ember",
      "prop",
      "curl",
      "lines",
    ]);
    expect(kinds(creature("Oathbreaker", "s", "survivor", oath, 96))).toEqual([
      "limb",
      "body",
      "hatch",
      "eye",
      "eye",
      "prop",
      "ember",
      "prop",
    ]);
    expect(kinds(creature("Oathbreaker", "s", "survivor", oath, 48))).toEqual([
      "limb",
      "body",
      "eye",
      "eye",
      "prop",
    ]);
    expect(creature("Oathbreaker", "s", "survivor", oath, 320)).toMatch(
      /<path data-kind="body" d="M52 178[^"]*" fill="#0C0E12" stroke="#E9E2D0" stroke-width="3"/,
    );
    expect(creature("Oathbreaker", "s", "survivor", oath, 320)).toMatch(
      /<path data-kind="curl" d="[^"]*" fill="#0C0E12" stroke="#E9E2D0" stroke-width="2.2"/,
    );
  });

  it("38.2 the killed Oathbreaker is its skeleton with no eye and no hatch", () => {
    const large = creature("Oathbreaker", "s", "killed", oath, 320);
    expect(kinds(large)).toEqual([
      "bone",
      "bone",
      "bone",
      "bone",
      "bone",
      "boneI",
      "boneI",
      "bone",
    ]);
    expect(kinds(creature("Oathbreaker", "s", "killed", oath, 96))).toEqual([
      "bone",
      "bone",
      "socket",
      "bone",
      "boneI",
      "boneI",
    ]);
    expect(kinds(creature("Oathbreaker", "s", "killed", oath, 48))).toEqual([
      "bone",
      "bone",
      "bone",
      "boneI",
    ]);
    expect(large).not.toContain("<pattern");
    expect(large).not.toContain("<circle");
    expect(large).not.toContain("#E5484D");
  });

  it("38.3 the in-the-dark Oathbreaker is a mist silhouette with no eye, no tear and no hatch", () => {
    for (const size of [320, 96]) {
      const svg = creature("Oathbreaker", "s", "in-the-dark", oath, size);
      expect(kinds(svg)).toEqual(["limb", "body", "prop", "prop"]);
      expect(svg).not.toContain("<pattern");
      expect(svg).not.toContain("<circle");
      expect(svg).toMatch(
        new RegExp(`<path data-kind="body" d="[^"]*" fill="${MIST}" stroke="${INK}"`),
      );
    }
    expect(kinds(creature("Oathbreaker", "s", "in-the-dark", oath, 48))).toEqual([
      "limb",
      "body",
      "prop",
    ]);
  });

  it("38.4 the ghost Oathbreaker is dotted mist with no fill and no opacity", () => {
    for (const size of [320, 96, 48]) {
      const svg = creature("Oathbreaker", "s", "ghost", oath, size);
      expect(svg).not.toContain("opacity");
      expect(svg).not.toContain("<pattern");
      expect(svg).not.toContain('data-kind="eye"');
      expect(svg).toMatch(
        new RegExp(
          `<path data-kind="body" d="[^"]*" fill="none" stroke="${MIST}" stroke-width="\\d[\\d.]*" stroke-dasharray="0.1 [\\d.]+"`,
        ),
      );
    }
    expect(kinds(creature("Oathbreaker", "s", "ghost", oath, 320))).toEqual([
      "limb",
      "body",
      "prop",
      "prop",
    ]);
  });

  it("38.8 the Plate of the Oathbreaker at 320 is L for survivor and killed and M for in the dark and ghost", () => {
    expect(creature("Oathbreaker", "s", "survivor", oath, 320)).toContain('stroke-width="3"');
    expect(creature("Oathbreaker", "s", "killed", oath, 320)).toContain('stroke-width="1.8"');
    expect(creature("Oathbreaker", "s", "in-the-dark", oath, 320)).toContain(
      '<path data-kind="limb" d="M70 54 C62 40 54 30 42 24 M130 54 C138 40 146 30 158 24" fill="none" stroke="#7A8699" stroke-width="4.2"',
    );
    expect(creature("Oathbreaker", "s", "ghost", oath, 320)).toContain(
      'stroke-dasharray="0.1 9.5"',
    );
  });
});
