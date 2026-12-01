import { describe, expect, it } from "vitest";
import type { SealEntry } from "../../../src/bestiary/coverage.js";
import {
  groupPromises,
  promiseHeading,
  promiseLegend,
  statusWord,
} from "../../../src/screens/verdict/promise-groups.js";
import { mutant } from "./model-fixtures.js";

const guarded = (criterion: string): SealEntry => ({ criterion, status: "guarded" });
const unguarded = (criterion: string): SealEntry => ({
  criterion,
  status: "unguarded",
  survivors: [mutant(`s-${criterion}`, { requirement: criterion })],
});
const skipped = (criterion: string): SealEntry => ({ criterion, status: "skipped", reason: "r" });
const unattacked = (criterion: string): SealEntry => ({ criterion, status: "unattacked" });
const unrecognised = (criterion: string): SealEntry => ({
  criterion,
  status: "unrecognised",
  rawStatus: "odd",
});

describe("16.8 groups", () => {
  it("16.8 groups follow the first appearance of the number in the coverage list", () => {
    const groups = groupPromises(
      [guarded("3.1"), guarded("1.1"), guarded("3.2"), guarded("2.1")],
      undefined,
    );
    expect(groups.map((g) => g.number)).toEqual(["3", "1", "2"]);
    expect(groups[0]?.rows.map((r) => r.criterion)).toEqual(["3.1", "3.2"]);
  });

  it("16.8 the key is the part before the first dot, or the whole id with no dot", () => {
    const groups = groupPromises([guarded("12.4.1"), guarded("x")], undefined);
    expect(groups.map((g) => g.number)).toEqual(["12", "x"]);
  });

  it("16.8 the title comes from the requirements and is omitted with none", () => {
    const entries = [guarded("2.1"), guarded("5.1")];
    const groups = groupPromises(entries, [{ requirement: 2, title: "Tax" }]);
    expect(groups.map((g) => g.title)).toEqual(["Tax", undefined]);
    expect(groupPromises(entries, undefined).map((g) => g.title)).toEqual([undefined, undefined]);
  });

  it("16.8 counts are ordered guarded, unguarded, set aside, no bug planted, unrecognised status and omit zero", () => {
    const [group] = groupPromises(
      [
        unrecognised("1.1"),
        unattacked("1.2"),
        skipped("1.3"),
        unguarded("1.4"),
        guarded("1.5"),
        guarded("1.6"),
      ],
      undefined,
    );
    expect(group?.counts).toEqual([
      { word: "guarded", count: 2 },
      { word: "unguarded", count: 1 },
      { word: "set aside", count: 1 },
      { word: "no bug planted", count: 1 },
      { word: "unrecognised status", count: 1 },
    ]);
    const [only] = groupPromises([guarded("1.1")], undefined);
    expect(only?.counts).toEqual([{ word: "guarded", count: 1 }]);
  });

  it("16.9 only a group with an unguarded promise opens by itself", () => {
    const groups = groupPromises([guarded("1.1"), guarded("2.1"), unguarded("2.2")], undefined);
    expect(groups.map((g) => g.open)).toEqual([false, true]);
  });
});

describe("16.11 status words", () => {
  it("16.11 the status words are guarded, unguarded, set aside, no bug planted and unrecognised status", () => {
    expect(
      [guarded("1"), unguarded("1"), skipped("1"), unattacked("1"), unrecognised("1")].map(
        statusWord,
      ),
    ).toEqual(["guarded", "unguarded", "set aside", "no bug planted", "unrecognised status"]);
  });
});

describe("16.7 legend", () => {
  it("16.7 the legend has one entry per status present, with its text", () => {
    expect(
      promiseLegend([guarded("1.1"), guarded("1.2"), unattacked("1.3"), unguarded("1.4")]),
    ).toEqual([
      { status: "guarded", count: 2, text: "guarded: the planted bug was caught" },
      { status: "unguarded", count: 1, text: "unguarded: it got through" },
      { status: "unattacked", count: 1, text: "no bug planted" },
    ]);
    expect(promiseLegend([skipped("1.1"), unrecognised("1.2")])).toEqual([
      { status: "skipped", count: 1, text: "set aside: no bug can show it" },
      { status: "unrecognised", count: 1, text: "unrecognised status" },
    ]);
    expect(promiseLegend([])).toEqual([]);
  });
});

describe("16.6 heading", () => {
  it("16.6 the heading reads The 1 promise of the spec for P equal to 1", () => {
    expect(promiseHeading(1)).toBe("The 1 promise of the spec");
    expect(promiseHeading(2)).toBe("All 2 promises of the spec");
    expect(promiseHeading(47)).toBe("All 47 promises of the spec");
  });
});
