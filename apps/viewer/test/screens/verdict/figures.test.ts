import { describe, expect, it } from "vitest";
import type { FigureEntry } from "../../../src/screens/verdict/figures.js";
import { buildFigures, formatPercent } from "../../../src/screens/verdict/figures.js";
import type { RunOptions } from "./model-fixtures.js";
import { baselineTest, mutantsOf, runModel, strykerCounts } from "./model-fixtures.js";

const rich = (extra: RunOptions = {}) =>
  runModel({
    mutants: mutantsOf([
      { requirement: "1.1", state: "killed", killClass: "both" },
      { requirement: "1.2", state: "killed", killClass: "properties-only" },
      { requirement: "2.1", state: "survivor" },
      { requirement: "3.1", state: "in-the-dark" },
      { state: "killed", killClass: "examples-only" },
      { state: "killed" },
    ]),
    coverage: [
      { criterion: "1.1", status: "guarded" },
      { criterion: "2.1", status: "unguarded" },
      { criterion: "3.1", status: "unguarded" },
      { criterion: "4.1", status: "skipped", reason: "no export" },
    ],
    baselineTests: [baselineTest("a", "property"), baselineTest("b"), baselineTest("c")],
    strykerCounts: strykerCounts(21, 1, 22),
    ...extra,
  });

const entry = (entries: FigureEntry[], id: FigureEntry["id"]) => entries.find((e) => e.id === id);
const texts = (e: FigureEntry | undefined) => e?.values.map((v) => [v.text, v.caption]);

describe("buildFigures", () => {
  it("14.9 the five entries and their conditions", () => {
    const entries = buildFigures(rich());
    expect(entries.map((e) => e.id)).toEqual(["planted", "promises", "stryker", "tests", "killed"]);
    expect(entries.map((e) => e.label)).toEqual([
      "Planted bugs",
      "Promises",
      "StrykerJS score",
      "Tests",
      "4 caught in all, planted bugs and strays",
    ]);
    expect(texts(entry(entries, "planted"))).toEqual([
      ["2", "caught"],
      ["2", "got through"],
      ["1", "in code no test runs"],
    ]);
    expect(texts(entry(entries, "promises"))).toEqual([
      ["1", "guarded"],
      ["2", "unguarded"],
      ["1", "set aside"],
    ]);
    expect(texts(entry(entries, "tests"))).toEqual([
      ["3", undefined],
      ["1 property, 2 example", undefined],
    ]);
    expect(entries.map((e) => e.wide)).toEqual([false, false, false, false, true]);
  });

  it("14.9 a Run with no Verdict_File has no Figures", () => {
    expect(buildFigures(rich({ verdict: false }))).toEqual([]);
  });

  it("14.9 in code no test runs only when D is not 0", () => {
    const model = runModel({
      mutants: mutantsOf([
        { requirement: "1.1", state: "killed" },
        { requirement: "2.1", state: "survivor" },
      ]),
    });
    expect(texts(entry(buildFigures(model), "planted"))).toEqual([
      ["1", "caught"],
      ["1", "got through"],
    ]);
  });

  it("14.9 no bug planted and unrecognised status only when not 0", () => {
    const withBoth = runModel({
      coverage: [
        { criterion: "1.1", status: "unattacked" },
        { criterion: "2.1", status: "unattacked" },
        { criterion: "3.1", status: "weird" },
      ],
    });
    expect(texts(entry(buildFigures(withBoth), "promises"))).toEqual([
      ["0", "guarded"],
      ["0", "unguarded"],
      ["0", "set aside"],
      ["2", "no bug planted"],
      ["1", "unrecognised status"],
    ]);
    const without = runModel({ coverage: [{ criterion: "1.1", status: "guarded" }] });
    expect(entry(buildFigures(without), "promises")?.values).toHaveLength(3);
  });

  it("14.9 StrykerJS score is absent when total is 0", () => {
    expect(
      entry(buildFigures(rich({ strykerCounts: strykerCounts(0, 0, 0) })), "stryker"),
    ).toBeUndefined();
    expect(
      entry(buildFigures(rich({ strykerCounts: strykerCounts(1, 0, 1) })), "stryker"),
    ).toBeDefined();
  });

  it("14.9 percent prints one decimal, half up", () => {
    expect(formatPercent(21, 22)).toBe("95.5");
    expect(formatPercent(0, 5)).toBe("0.0");
    expect(formatPercent(5, 5)).toBe("100.0");
    expect(formatPercent(1, 3)).toBe("33.3");
    expect(formatPercent(1, 16)).toBe("6.3");
    expect(formatPercent(1, 32)).toBe("3.1");
    expect(texts(entry(buildFigures(rich()), "stryker"))).toEqual([
      ["21 of 22", undefined],
      ["95.5 %", "of its own changes caught"],
    ]);
  });

  it("14.9 the killed entry has four parts and with no test named only when not 0", () => {
    const parts = texts(entry(buildFigures(rich()), "killed"));
    expect(parts).toEqual([
      ["1", "by both kinds of test"],
      ["1", "by property tests only"],
      ["1", "by example tests only"],
      ["1", "with no test named"],
    ]);
    const named = runModel({
      mutants: mutantsOf([{ requirement: "1.1", state: "killed", killClass: "both" }]),
    });
    expect(entry(buildFigures(named), "killed")?.values).toHaveLength(3);
  });

  it("14.9 the entry Killed is absent when K is 0", () => {
    const model = runModel({ mutants: mutantsOf([{ requirement: "1.1", state: "survivor" }]) });
    expect(entry(buildFigures(model), "killed")).toBeUndefined();
  });

  it("14.9 the killed count reads the Mutants and not mutantCounts", () => {
    const zeros = {
      Killed: 99,
      Survived: 0,
      Timeout: 0,
      Ghost: 0,
      InvalidWitness: 0,
      CompileError: 0,
      NotApplicable: 0,
    };
    const model = rich({ mutantCounts: { spec: zeros, twinsMerged: 0 } });
    expect(entry(buildFigures(model), "killed")?.label).toBe(
      "4 caught in all, planted bugs and strays",
    );
  });

  it("14.10 each part is its own value", () => {
    for (const e of buildFigures(rich())) {
      for (const v of e.values) expect(typeof v.text).toBe("string");
    }
    expect(entry(buildFigures(rich()), "killed")?.values).toHaveLength(4);
  });

  it("18.10 tone is good for caught and guarded, bad for got through and unguarded when not 0, plain otherwise", () => {
    const entries = buildFigures(rich());
    expect(entry(entries, "planted")?.values.map((v) => v.tone)).toEqual(["good", "bad", "plain"]);
    expect(entry(entries, "promises")?.values.map((v) => v.tone)).toEqual(["good", "bad", "plain"]);
    const clean = runModel({
      mutants: mutantsOf([{ requirement: "1.1", state: "killed" }]),
      coverage: [{ criterion: "1.1", status: "guarded" }],
    });
    const cleanEntries = buildFigures(clean);
    expect(entry(cleanEntries, "planted")?.values.map((v) => v.tone)).toEqual(["good", "plain"]);
    expect(entry(cleanEntries, "promises")?.values.map((v) => v.tone)).toEqual([
      "good",
      "plain",
      "plain",
    ]);
    expect(entry(entries, "stryker")?.values.map((v) => v.tone)).toEqual(["plain", "plain"]);
    expect(entry(entries, "killed")?.values.map((v) => v.tone)).toEqual([
      "plain",
      "plain",
      "plain",
      "plain",
    ]);
  });

  it("14.12 the caught number has the test id headline-killed and the got through number headline-surviving, both digits only", () => {
    const planted = entry(buildFigures(rich()), "planted");
    expect(planted?.values.map((v) => v.testId)).toEqual([
      "headline-killed",
      "headline-surviving",
      undefined,
    ]);
    expect(planted?.values[0]?.text).toMatch(/^\d+$/);
    expect(planted?.values[1]?.text).toMatch(/^\d+$/);
    const others = buildFigures(rich()).filter((e) => e.id !== "planted");
    expect(others.flatMap((e) => e.values).every((v) => v.testId === undefined)).toBe(true);
  });
});
