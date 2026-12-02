import type { Species } from "trick-or-test/report";
import { describe, expect, it } from "vitest";
import type { Mutant } from "../../../src/loader/run-model.js";
import { orderKilledList } from "../../../src/screens/hunt/killed-order.js";
import { mutant, runModel } from "../verdict/model-fixtures.js";

const planted = (id: string, requirement: string): Mutant => mutant(id, { requirement });
const stray = (id: string, species: Species): Mutant => ({ ...mutant(id), species });
const coverage = (...ids: string[]) => ids.map((criterion) => ({ criterion, status: "guarded" }));

describe("orderKilledList", () => {
  it("31.9 planted bugs come first, in the order of their Criteria in the coverage list", () => {
    const run = runModel({
      coverage: coverage("2.1", "1.1", "3.1"),
      mutants: [
        planted("a", "1.1"),
        planted("b", "3.1"),
        planted("c", "2.1"),
        stray("s", "Hollow"),
      ],
    });
    expect(orderKilledList(["s", "a", "b", "c"], run)).toEqual(["c", "a", "b", "s"]);
  });

  it("31.9 strays come next, in Species table order with Unclassified last", () => {
    const run = runModel({
      mutants: [
        stray("u", "Unclassified"),
        stray("i", "Impostor"),
        stray("h", "Hollow"),
        stray("t", "Two-Face"),
        stray("m", "Miscount"),
        stray("b", "Borderling"),
      ],
    });
    expect(orderKilledList(["u", "i", "h", "t", "m", "b"], run)).toEqual([
      "b",
      "m",
      "t",
      "h",
      "i",
      "u",
    ]);
  });

  it("31.9 ids the Run does not hold come last", () => {
    const run = runModel({
      coverage: coverage("1.1"),
      mutants: [planted("p", "1.1"), stray("s", "Hollow")],
    });
    expect(orderKilledList(["ghost-1", "s", "ghost-2", "p"], run)).toEqual([
      "p",
      "s",
      "ghost-1",
      "ghost-2",
    ]);
  });

  it("31.9 ids of the same group keep the order of newlyKilledIds", () => {
    const run = runModel({
      coverage: coverage("1.1", "1.2"),
      mutants: [
        planted("p1", "1.1"),
        planted("p2", "1.1"),
        planted("p3", "1.2"),
        stray("s1", "Hollow"),
        stray("s2", "Hollow"),
      ],
    });
    expect(orderKilledList(["p2", "s2", "p1", "x2", "s1", "x1", "p3"], run)).toEqual([
      "p2",
      "p1",
      "p3",
      "s2",
      "s1",
      "x2",
      "x1",
    ]);
  });

  it("31.9 a list of 1, of 12 and of 13 ids is reordered the same way", () => {
    const mutants = [
      ...Array.from({ length: 13 }, (_, i) => stray(`s${i}`, "Hollow")),
      planted("p", "1.1"),
    ];
    const run = runModel({ coverage: coverage("1.1"), mutants });
    for (const length of [1, 12, 13]) {
      const ids = Array.from({ length }, (_, i) => `s${i}`);
      ids[length - 1] = "p";
      expect(orderKilledList(ids, run)).toEqual(["p", ...ids.slice(0, length - 1)]);
    }
  });

  it("31.9 the result is a permutation of the input", () => {
    const run = runModel({
      coverage: coverage("1.1"),
      mutants: [planted("p", "1.1"), stray("s", "Miscount")],
    });
    const input = ["x", "s", "p", "s", "x"];
    const result = orderKilledList(input, run);
    expect([...result].sort()).toEqual([...input].sort());
    expect(result).toEqual(["p", "s", "s", "x", "x"]);
    expect(input).toEqual(["x", "s", "p", "s", "x"]);
  });

  it("31.9 a Run with no coverage list puts every known id in the stray group", () => {
    const withoutVerdict = runModel({
      verdict: false,
      mutants: [planted("p", "1.1"), stray("s", "Borderling")],
    });
    expect(orderKilledList(["p", "s"], withoutVerdict)).toEqual(["s", "p"]);
    const emptyCoverage = runModel({
      coverage: [],
      mutants: [stray("h", "Hollow"), planted("p", "1.1"), stray("b", "Borderling")],
    });
    expect(orderKilledList(["h", "p", "b", "z"], emptyCoverage)).toEqual(["b", "h", "p", "z"]);
  });
});
