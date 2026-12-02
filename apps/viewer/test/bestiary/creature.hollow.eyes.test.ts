import { describe, expect, it } from "vitest";
import { creature } from "../../src/bestiary/creature.js";

const EMBER = "#E5484D";
const INK = "#0C0E12";
const mutant = {
  file: "src/a.ts",
  location: { start: { line: 3 } },
  original: "{ return 1; }",
  replacement: "{}",
};

describe("Hollow eyes", () => {
  it("39.2 Hollow has a ring and a pupil of 4 at L", () => {
    const svg = creature("Hollow", "s", "survivor", mutant, 320);
    expect(svg).toContain(
      `<circle cx="86" cy="90" r="9" fill="${INK}" stroke="${EMBER}" stroke-width="2"/><circle data-kind="eye" fill="${EMBER}" cx="86" cy="90" r="4"/>`,
    );
    expect(svg).toContain(`<circle cx="114" cy="90" r="9" fill="${INK}"`);
  });

  it("39.2 Hollow has a ring and a pupil of 4.5 at M, the radius 9 being over the threshold of 8", () => {
    expect(creature("Hollow", "s", "survivor", mutant, 96)).toContain(
      `<circle cx="86" cy="90" r="9" fill="${INK}" stroke="${EMBER}" stroke-width="3"/><circle data-kind="eye" fill="${EMBER}" cx="86" cy="90" r="4.5"/>`,
    );
  });

  it("39.2 Hollow has a halo of 12.5 and a pupil of 9 at S, the eyes being 4 lower", () => {
    const svg = creature("Hollow", "s", "survivor", mutant, 48);
    expect(svg).toContain(
      `<circle cx="86" cy="94" r="12.5" fill="${INK}"/><circle data-kind="eye" fill="${EMBER}" cx="86" cy="94" r="9"/>`,
    );
    expect(svg).toContain(`cx="114" cy="94" r="9"`);
  });
});
