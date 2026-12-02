import { describe, expect, it } from "vitest";
import { creature } from "../../src/bestiary/creature.js";

const EMBER = "#E5484D";
const INK = "#0C0E12";
const mutant = {
  file: "src/a.ts",
  location: { start: { line: 3 } },
  original: "a && b",
  replacement: "a || b",
};

describe("Two-Face eyes", () => {
  it("39.1 the pupils are the ember token", () => {
    for (const size of [320, 96, 48]) {
      const svg = creature("Two-Face", "s", "survivor", mutant, size);
      expect(svg.match(/<circle data-kind="eye" fill="#E5484D"/g)).toHaveLength(2);
    }
  });

  it("39.2 ring and pupil at L", () => {
    const svg = creature("Two-Face", "s", "survivor", mutant, 320);
    expect(svg).toContain(
      `<circle cx="70" cy="80" r="10" fill="${INK}" stroke="${EMBER}" stroke-width="2"/><circle data-kind="eye" fill="${EMBER}" cx="70" cy="80" r="4.5"/>`,
    );
    expect(svg).toContain(
      `<circle cx="130" cy="92" r="10" fill="${INK}" stroke="${EMBER}" stroke-width="2"/><circle data-kind="eye" fill="${EMBER}" cx="130" cy="92" r="4.5"/>`,
    );
  });

  it("39.2 the threshold of 8 at M", () => {
    // The eyes of Two-Face are 10 at M: large, with a ring of edge width 3 and a pupil of 5.
    const svg = creature("Two-Face", "s", "survivor", mutant, 96);
    expect(svg).toContain(
      `<circle cx="70" cy="80" r="10" fill="${INK}" stroke="${EMBER}" stroke-width="3"/><circle data-kind="eye" fill="${EMBER}" cx="70" cy="80" r="5"/>`,
    );
  });

  it("39.2 a small eye has a halo", () => {
    const svg = creature("Two-Face", "s", "survivor", mutant, 48);
    expect(svg).toContain(
      `<circle cx="70" cy="80" r="12.5" fill="${INK}"/><circle data-kind="eye" fill="${EMBER}" cx="70" cy="80" r="9"/>`,
    );
    expect(svg).not.toContain('stroke="#E5484D"');
  });

  it("39.7 no data-kind eye outside survivor", () => {
    for (const state of ["killed", "in-the-dark", "ghost"] as const) {
      for (const size of [320, 96, 48]) {
        for (const closed of [false, true]) {
          const svg = creature("Two-Face", "s", state, mutant, size, { closedEyeSurvivor: closed });
          expect(svg).not.toContain('data-kind="eye"');
        }
      }
    }
  });
});

describe("Oathbreaker eyes", () => {
  const oath = { ...mutant, requirement: "7.4" };

  it("39.2 the Oathbreaker has a ring and a pupil at L, a ring and a pupil at M, and a halo and a pupil at S", () => {
    expect(creature("Oathbreaker", "s", "survivor", oath, 320)).toContain(
      `<circle cx="82" cy="70" r="10" fill="${INK}" stroke="${EMBER}" stroke-width="2"/><circle data-kind="eye" fill="${EMBER}" cx="82" cy="70" r="4.5"/>`,
    );
    expect(creature("Oathbreaker", "s", "survivor", oath, 320)).toContain(
      `<circle cx="118" cy="70" r="10" fill="${INK}" stroke="${EMBER}" stroke-width="2"/><circle data-kind="eye" fill="${EMBER}" cx="118" cy="70" r="4.5"/>`,
    );
    expect(creature("Oathbreaker", "s", "survivor", oath, 96)).toContain(
      `<circle cx="82" cy="70" r="10" fill="${INK}" stroke="${EMBER}" stroke-width="3"/><circle data-kind="eye" fill="${EMBER}" cx="82" cy="70" r="5"/>`,
    );
    expect(creature("Oathbreaker", "s", "survivor", oath, 48)).toContain(
      `<circle cx="82" cy="68" r="13.5" fill="${INK}"/><circle data-kind="eye" fill="${EMBER}" cx="82" cy="68" r="10"/>`,
    );
  });
});
