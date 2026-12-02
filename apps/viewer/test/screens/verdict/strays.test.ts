import type { Species } from "trick-or-test/report";
import { describe, expect, it } from "vitest";
import { computeSpeciesLegend } from "../../../src/bestiary/counts.js";
import type { Mutant } from "../../../src/loader/run-model.js";
import {
  buildStrayRows,
  LINK_LIMIT,
  SQUARE_LIMIT,
  straysHeading,
  twinsSentence,
} from "../../../src/screens/verdict/strays.js";
import { type MutantState, mutant, runModel } from "./model-fixtures.js";

function stray(
  id: string,
  species: Species,
  state: MutantState,
  file = "src/a.ts",
  line = 1,
): Mutant {
  return { ...mutant(id, { state, file, line }), species };
}

function many(prefix: string, species: Species, state: MutantState, count: number): Mutant[] {
  return Array.from({ length: count }, (_, i) =>
    stray(`${prefix}${i}`, species, state, "src/a.ts", i + 1),
  );
}

describe("strays", () => {
  it("16.20 the heading reads S strays, K caught and 1 stray, K caught", () => {
    expect(straysHeading(36, 34)).toBe("36 strays, 34 caught");
    expect(straysHeading(1, 0)).toBe("1 stray, 0 caught");
    expect(straysHeading(1, 1)).toBe("1 stray, 1 caught");
  });

  it("16.20 the block is absent when S is 0", () => {
    expect(buildStrayRows(runModel({ mutants: [] }))).toEqual([]);
    const specOnly = [mutant("s1", { requirement: "1.1" })];
    expect(buildStrayRows(runModel({ mutants: specOnly }))).toEqual([]);
  });

  it("16.20 a ghost is never a counted stray", () => {
    const mutants = [stray("g", "Borderling", "ghost"), stray("n", "Borderling", "not-counted")];
    expect(buildStrayRows(runModel({ mutants }))).toEqual([]);
    const rows = buildStrayRows(
      runModel({ mutants: [...mutants, stray("k", "Borderling", "killed")] }),
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]?.total).toBe(1);
  });

  it("16.21 the twins sentence only when twinsMerged is not 0 and strykerCounts.total equals S plus twinsMerged", () => {
    const counts = (twinsMerged: number) =>
      ({ spec: {}, twinsMerged }) as unknown as import("trick-or-test/report").MutantCounts;
    const stryker = (total: number) => ({ detected: 1, undetected: 0, total });
    const base = { mutants: many("a", "Borderling", "killed", 4) };
    expect(
      twinsSentence(runModel({ ...base, mutantCounts: counts(2), strykerCounts: stryker(6) }), 4),
    ).toBe("StrykerJS counts 6: it made 2 of these changes twice.");
    expect(
      twinsSentence(runModel({ ...base, mutantCounts: counts(0), strykerCounts: stryker(4) }), 4),
    ).toBeUndefined();
    expect(
      twinsSentence(runModel({ ...base, mutantCounts: counts(2), strykerCounts: stryker(7) }), 4),
    ).toBeUndefined();
    expect(twinsSentence(runModel({ ...base, mutantCounts: counts(2) }), 4)).toBeUndefined();
    expect(twinsSentence(runModel({ ...base, strykerCounts: stryker(6) }), 4)).toBeUndefined();
    expect(twinsSentence(runModel({ ...base, verdict: false }), 4)).toBeUndefined();
  });

  it("16.22 rows go by count from high to low, then in Species table order, Unclassified last", () => {
    const mutants = [
      ...many("u", "Unclassified", "killed", 2),
      ...many("h", "Hollow", "killed", 2),
      ...many("b", "Borderling", "killed", 2),
      ...many("m", "Miscount", "killed", 3),
    ];
    const rows = buildStrayRows(runModel({ mutants }));
    expect(rows.map((r) => r.species)).toEqual([
      "Miscount",
      "Borderling",
      "Hollow",
      "Unclassified",
    ]);
  });

  it("16.22 the kind of change is the mutationType text of computeSpeciesLegend", () => {
    const model = runModel({
      mutants: [...many("h", "Hollow", "killed", 1), ...many("b", "Borderling", "survivor", 1)],
    });
    const legend = computeSpeciesLegend(model);
    for (const row of buildStrayRows(model)) {
      expect(row.kind).toBe(legend.find((e) => e.species === row.species)?.mutationType);
    }
  });

  it("16.22 G got through only when G is at least 1", () => {
    const rows = buildStrayRows(
      runModel({
        mutants: [
          ...many("k", "Borderling", "killed", 2),
          stray("d", "Hollow", "in-the-dark"),
          stray("s", "Hollow", "survivor"),
          stray("hk", "Hollow", "killed"),
        ],
      }),
    );
    const border = rows.find((r) => r.species === "Borderling");
    const hollow = rows.find((r) => r.species === "Hollow");
    expect(border).toMatchObject({ total: 2, caught: 2, gotThrough: 0 });
    expect(hollow).toMatchObject({ total: 3, caught: 1, gotThrough: 2 });
  });

  it("16.23 at most 60 squares, the caught ones first and those that got through last", () => {
    const rows = buildStrayRows(
      runModel({
        mutants: [
          ...many("k", "Borderling", "killed", 5),
          ...many("s", "Borderling", "survivor", 2),
        ],
      }),
    );
    expect(rows[0]?.squares).toEqual({ caught: 5, through: 2 });
    expect(rows[0]?.moreSquares).toBe(0);
    const full = buildStrayRows(runModel({ mutants: many("k", "Borderling", "killed", 60) }));
    expect(full[0]?.squares).toEqual({ caught: 60, through: 0 });
    expect(full[0]?.moreSquares).toBe(0);
    expect(SQUARE_LIMIT).toBe(60);
  });

  it("16.23 with more than 60 strays every square of a stray that got through is kept, up to 60, and the rest are caught squares", () => {
    const a = buildStrayRows(
      runModel({
        mutants: [
          ...many("k", "Borderling", "killed", 70),
          ...many("s", "Borderling", "survivor", 5),
        ],
      }),
    )[0];
    expect(a?.squares).toEqual({ caught: 55, through: 5 });
    expect(a?.moreSquares).toBe(15);
    const b = buildStrayRows(
      runModel({
        mutants: [
          ...many("k", "Borderling", "killed", 3),
          ...many("s", "Borderling", "survivor", 64),
        ],
      }),
    )[0];
    expect(b?.squares).toEqual({ caught: 0, through: 60 });
    expect(b?.moreSquares).toBe(7);
  });

  it("16.23 R more strays in the plain view when a Species has more than 60", () => {
    const rows = buildStrayRows(runModel({ mutants: many("k", "Borderling", "killed", 61) }));
    expect(rows[0]?.moreSquares).toBe(1);
  });

  it("16.23 the accessible name of the group of squares reads Species: K' of N' caught, G got through", () => {
    const rows = buildStrayRows(
      runModel({
        mutants: [...many("k", "Hollow", "killed", 3), ...many("s", "Hollow", "survivor", 1)],
      }),
    );
    expect(rows[0]?.label).toBe("Hollow: 3 of 4 caught, 1 got through");
  });

  it("16.24 at most 6 links, by file then line, named Species, state: file:line", () => {
    const mutants = [
      stray("c", "Hollow", "survivor", "src/b.ts", 2),
      stray("a2", "Hollow", "in-the-dark", "src/a.ts", 10),
      stray("a1", "Hollow", "survivor", "src/a.ts", 3),
      stray("k", "Hollow", "killed", "src/a.ts", 1),
    ];
    const row = buildStrayRows(runModel({ mutants }))[0];
    expect(row?.links.map((l) => l.id)).toEqual(["a1", "a2", "c"]);
    expect(row?.links.map((l) => l.name)).toEqual([
      "Hollow, survived: src/a.ts:3",
      "Hollow, no test runs this code: src/a.ts:10",
      "Hollow, survived: src/b.ts:2",
    ]);
    expect(row?.links.map((l) => l.text)).toEqual(["src/a.ts:3", "src/a.ts:10", "src/b.ts:2"]);
    expect(row?.moreLinks).toBe(0);
    expect(LINK_LIMIT).toBe(6);
  });

  it("16.24 R more that got through, in the plain view when more than 6 got through", () => {
    const row = buildStrayRows(runModel({ mutants: many("s", "Hollow", "survivor", 9) }))[0];
    expect(row?.links).toHaveLength(6);
    expect(row?.moreLinks).toBe(3);
  });
});
