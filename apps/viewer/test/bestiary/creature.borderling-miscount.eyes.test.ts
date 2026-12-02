import { describe, expect, it } from "vitest";
import { creature } from "../../src/bestiary/creature.js";

const EMBER = "#E5484D";
const INK = "#0C0E12";
const mutant = {
  file: "src/a.ts",
  location: { start: { line: 3 } },
  original: "a >= b",
  replacement: "a > b",
};

describe("Borderling eyes", () => {
  it("39.2 Borderling has a ring and a pupil of 4 at L", () => {
    const svg = creature("Borderling", "s", "survivor", mutant, 320);
    expect(svg).toContain(
      `<circle cx="78" cy="56" r="9" fill="${INK}" stroke="${EMBER}" stroke-width="2"/><circle data-kind="eye" fill="${EMBER}" cx="78" cy="56" r="4"/>`,
    );
    expect(svg).toContain(`<circle cx="122" cy="56" r="9" fill="${INK}"`);
  });

  it("39.2 Borderling has a ring and a pupil of 4.5 at M", () => {
    expect(creature("Borderling", "s", "survivor", mutant, 96)).toContain(
      `<circle cx="78" cy="56" r="9" fill="${INK}" stroke="${EMBER}" stroke-width="3"/><circle data-kind="eye" fill="${EMBER}" cx="78" cy="56" r="4.5"/>`,
    );
  });

  it("39.2 Borderling has a halo of 13.5 and a pupil of 10 at S, the eyes being 2 higher", () => {
    const svg = creature("Borderling", "s", "survivor", mutant, 48);
    expect(svg).toContain(
      `<circle cx="78" cy="54" r="13.5" fill="${INK}"/><circle data-kind="eye" fill="${EMBER}" cx="78" cy="54" r="10"/>`,
    );
    expect(svg).toContain(`cx="122" cy="54" r="10"`);
  });
});

describe("Miscount eyes", () => {
  it("39.2 Miscount has a ring of 9 with a pupil of 4 and a ring of 5.5 with a pupil of 2.5 at L", () => {
    const svg = creature("Miscount", "s", "survivor", mutant, 320);
    expect(svg).toContain(
      `<circle cx="139" cy="71" r="9" fill="${INK}" stroke="${EMBER}" stroke-width="2"/><circle data-kind="eye" fill="${EMBER}" cx="139" cy="71" r="4"/>`,
    );
    expect(svg).toContain(
      `<circle cx="159" cy="67" r="5.5" fill="${INK}" stroke="${EMBER}" stroke-width="2"/><circle data-kind="eye" fill="${EMBER}" cx="159" cy="67" r="2.5"/>`,
    );
  });

  it("39.2 Miscount has a ring and a pupil of 4.5 for the large eye and a halo of 7.5 for the small eye at M", () => {
    const svg = creature("Miscount", "s", "survivor", mutant, 96);
    expect(svg).toContain(
      `<circle cx="139" cy="71" r="9" fill="${INK}" stroke="${EMBER}" stroke-width="3"/><circle data-kind="eye" fill="${EMBER}" cx="139" cy="71" r="4.5"/>`,
    );
    expect(svg).toContain(
      `<circle cx="159" cy="67" r="7.5" fill="${INK}"/><circle data-kind="eye" fill="${EMBER}" cx="159" cy="67" r="5.5"/>`,
    );
  });

  it("39.2 Miscount has halos of 12.5 and 8.5 with pupils of 9 and 5 at S", () => {
    const svg = creature("Miscount", "s", "survivor", mutant, 48);
    expect(svg).toContain(
      `<circle cx="139" cy="72" r="12.5" fill="${INK}"/><circle data-kind="eye" fill="${EMBER}" cx="139" cy="72" r="9"/>`,
    );
    expect(svg).toContain(
      `<circle cx="160" cy="67" r="8.5" fill="${INK}"/><circle data-kind="eye" fill="${EMBER}" cx="160" cy="67" r="5"/>`,
    );
  });
});
