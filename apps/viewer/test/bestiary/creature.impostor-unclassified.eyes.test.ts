import { describe, expect, it } from "vitest";
import { creature } from "../../src/bestiary/creature.js";

const EMBER = "#E5484D";
const INK = "#0C0E12";
const mutant = {
  file: "src/a.ts",
  location: { start: { line: 3 } },
  original: "Math.min(a, b)",
  replacement: "Math.max(a, b)",
};

describe("Impostor eyes", () => {
  it("39.2 Impostor has a ring of 9 and a pupil of 4 at L", () => {
    const svg = creature("Impostor", "s", "survivor", mutant, 320);
    expect(svg).toContain(
      `<circle cx="70" cy="90" r="9" fill="${INK}" stroke="${EMBER}" stroke-width="2"/><circle data-kind="eye" fill="${EMBER}" cx="70" cy="90" r="4"/>`,
    );
    expect(svg).toContain(
      `<circle cx="102" cy="90" r="9" fill="${INK}" stroke="${EMBER}" stroke-width="2"/><circle data-kind="eye" fill="${EMBER}" cx="102" cy="90" r="4"/>`,
    );
  });

  it("39.2 Impostor has a ring and a pupil of 4.5 at M", () => {
    expect(creature("Impostor", "s", "survivor", mutant, 96)).toContain(
      `<circle cx="70" cy="90" r="9" fill="${INK}" stroke="${EMBER}" stroke-width="3"/><circle data-kind="eye" fill="${EMBER}" cx="70" cy="90" r="4.5"/>`,
    );
  });

  it("39.2 Impostor has a halo of 13.5 and a pupil of 10 at S, the eyes being 10 lower", () => {
    const svg = creature("Impostor", "s", "survivor", mutant, 48);
    expect(svg).toContain(
      `<circle cx="70" cy="100" r="13.5" fill="${INK}"/><circle data-kind="eye" fill="${EMBER}" cx="70" cy="100" r="10"/>`,
    );
    expect(svg).toContain(`cx="102" cy="100" r="10"`);
  });
});

describe("Unclassified eyes", () => {
  it("39.2 Unclassified has a ring of 10 and a pupil of 4.5 at L", () => {
    const svg = creature("Unclassified", "s", "survivor", mutant, 320);
    expect(svg).toContain(
      `<circle cx="78" cy="129" r="10" fill="${INK}" stroke="${EMBER}" stroke-width="2"/><circle data-kind="eye" fill="${EMBER}" cx="78" cy="129" r="4.5"/>`,
    );
    expect(svg).toContain(`<circle cx="122" cy="129" r="10" fill="${INK}"`);
  });

  it("39.2 Unclassified has a ring and a pupil of 5 at M", () => {
    expect(creature("Unclassified", "s", "survivor", mutant, 96)).toContain(
      `<circle cx="78" cy="129" r="10" fill="${INK}" stroke="${EMBER}" stroke-width="3"/><circle data-kind="eye" fill="${EMBER}" cx="78" cy="129" r="5"/>`,
    );
  });

  it("39.2 Unclassified has halos of 12.5 and pupils of 9 at S, the eyes moved out and down", () => {
    const svg = creature("Unclassified", "s", "survivor", mutant, 48);
    expect(svg).toContain(
      `<circle cx="76" cy="131" r="12.5" fill="${INK}"/><circle data-kind="eye" fill="${EMBER}" cx="76" cy="131" r="9"/>`,
    );
    expect(svg).toContain(
      `<circle cx="124" cy="131" r="12.5" fill="${INK}"/><circle data-kind="eye" fill="${EMBER}" cx="124" cy="131" r="9"/>`,
    );
  });
});
