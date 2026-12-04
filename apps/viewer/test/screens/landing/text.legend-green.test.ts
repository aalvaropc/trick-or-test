// Successor of text.test.ts, retired in a deletion-only commit because it pinned the legend
// without the meaning of green (bestiary-story 3.9, edited on 4 December 2026). Every test is kept
// word for word except "3.9 the legend names the cross only on Caught", whose base now holds the
// sentence "Green: passes even with the bug in place." after "Square: example test.".
import { describe, expect, it } from "vitest";
import type { RunModel } from "../../../src/loader/run-model.js";
import type { Numbers, Star } from "../../../src/screens/landing-select-star.js";
import {
  footer,
  legend,
  marksCaption,
  newTestsLabel,
  plateCaption,
  promiseLabel,
  testsLabel,
  whyNobodyNoticed,
} from "../../../src/screens/landing-text.js";

const nums = (over: Partial<Numbers> = {}): Numbers => ({
  baseline: 47,
  newTests: 8,
  killed: 3,
  guardedBefore: 5,
  guardedAfter: 6,
  ...over,
});

const group = (label: string, count: number) => ({
  label,
  marks: Array.from({ length: count }, (_, i) => ({
    testId: `${label}#${i}`,
    kind: "example" as const,
    ringed: false,
  })),
});

const runWith = (metadata: Record<string, unknown>): RunModel =>
  ({ verdict: { metadata } }) as unknown as RunModel;

describe("landing label, caption and footer text", () => {
  it("3.5 the promise label names the requirement number and title", () => {
    const star = { requirement: { requirement: 7, title: "Tax and Total" } } as unknown as Star;
    expect(promiseLabel(star)).toBe("The promise · Requirement 7, Tax and Total");
  });

  it("3.16 the plate caption names the species and the criterion id and is the same on every Step", () => {
    expect(plateCaption("Oathbreaker", "7.4")).toBe("Oathbreaker · planted for promise 7.4");
  });

  it("3.15 the tests label reads N tests and 1 test, and carries no story part by itself", () => {
    expect(testsLabel(nums({ baseline: 47 }))).toBe("47 tests");
    expect(testsLabel(nums({ baseline: 1 }))).toBe("1 test");
  });

  it("3.9 the marks caption of each Step", () => {
    expect(marksCaption("broken", "7.4", nums())).toBe("Not run yet.");
    expect(marksCaption("unnoticed", "7.4", nums())).toBe(
      "The ringed test is annotated for 7.4. It passed too.",
    );
    expect(marksCaption("caught", "7.4", nums())).toBe("");
  });

  it("3.9 one test file gives the whole file name in the New tests label", () => {
    expect(newTestsLabel([group("guard-7.4", 8)], nums({ newTests: 8 }))).toBe(
      "guard-7.4.test.ts · 8 new tests",
    );
    expect(newTestsLabel([group("guard-7.4", 1)], nums({ newTests: 1 }))).toBe(
      "guard-7.4.test.ts · 1 new test",
    );
  });

  it("3.9 several files give M new tests and one labelled group each", () => {
    const groups = [group("a", 2), group("b", 1)];
    expect(newTestsLabel(groups, nums({ newTests: 3 }))).toBe("3 new tests");
    expect(newTestsLabel([group("a", 1), group("b", 1)], nums({ newTests: 1 }))).toBe("1 new test");
  });

  it("3.9 the legend says what green means and names the cross only on Caught", () => {
    const base =
      "Diamond: property test. Square: example test. Green: passes even with the bug in place. Ring: annotated for 7.4.";
    expect(legend("broken", "7.4")).toBe(base);
    expect(legend("unnoticed", "7.4")).toBe(base);
    expect(legend("caught", "7.4")).toBe(`${base} Cross: fails with the bug in place.`);
  });

  it("3.10 the footer holds the spec name and the first 7 characters of the commit", () => {
    const run = runWith({
      specName: "cart-pricing",
      gitCommit: "51dfc4dbdaa604a607a1530bcfb582e00bd6eccf",
    });
    expect(footer(run)).toBe("Replay of two recorded runs · cart-pricing · commit 51dfc4d");
  });

  it("3.10 a commit shorter than 7 characters is printed whole", () => {
    const run = runWith({ specName: "cart-pricing", gitCommit: "abc12" });
    expect(footer(run)).toBe("Replay of two recorded runs · cart-pricing · commit abc12");
  });

  it("5.4 one claiming test gives its sentence with the ids in claims order", () => {
    expect(whyNobodyNoticed([{ testId: "t1", ids: ["7.4", "7.1", "2.3"] }])).toEqual([
      "1 test is annotated “Validates: Requirements 7.4, 7.1, 2.3”. It passed with the bug in place.",
    ]);
  });

  it("5.5 no claiming test gives no sentence", () => {
    expect(whyNobodyNoticed([])).toEqual([]);
  });

  it("5.6 two claiming tests give one sentence each", () => {
    expect(
      whyNobodyNoticed([
        { testId: "t1", ids: ["7.4"] },
        { testId: "t2", ids: ["7.2", "7.3"] },
      ]),
    ).toEqual([
      "1 test is annotated “Validates: Requirements 7.4”. It passed with the bug in place.",
      "1 test is annotated “Validates: Requirements 7.2, 7.3”. It passed with the bug in place.",
    ]);
  });
});
