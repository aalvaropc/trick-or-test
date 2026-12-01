import { describe, expect, it } from "vitest";
import type { Numbers } from "../../../src/screens/landing-select-star.js";
import {
  headline,
  stepHeading,
  stepLine,
  underCreature,
} from "../../../src/screens/landing-text.js";

const nums = (over: Partial<Numbers> = {}): Numbers => ({
  baseline: 47,
  newTests: 8,
  killed: 3,
  guardedBefore: 5,
  guardedAfter: 6,
  ...over,
});

describe("landing step text", () => {
  it("2.1 the headline prints N as a plain integer on its second line", () => {
    expect(headline(nums({ baseline: 12345 }))).toEqual([
      "We planted a bug.",
      "All 12345 tests still pass.",
    ]);
  });

  it("3.2 the heading and line of each Step", () => {
    const story = { brokenHeading: "We removed one guard." };
    expect(stepHeading("broken", nums(), story)).toBe("We removed one guard.");
    expect(stepLine("broken", nums())).toBe("The 47 tests have not run against it yet.");
    expect(stepHeading("unnoticed", nums(), story)).toBe(
      "47 of 47 tests pass with the bug in place. Nobody noticed.",
    );
    expect(stepLine("unnoticed", nums())).toBe("The bug is still in the code. It is a survivor.");
    expect(stepHeading("caught", nums(), story)).toBe(
      "3 of 8 new tests catch the bug: they fail while it is in place.",
    );
    expect(stepLine("caught", nums())).toBe("Promises guarded 5 → 6.");
  });

  it("3.2 the Broken heading reads We planted one bug. when the story entry is absent", () => {
    expect(stepHeading("broken", nums(), undefined)).toBe("We planted one bug.");
    expect(stepLine("broken", nums())).toBe("The 47 tests have not run against it yet.");
  });

  it("3.3 K equal to 0 reads all pass while it is in place", () => {
    expect(stepHeading("caught", nums({ killed: 0, newTests: 8 }), undefined)).toBe(
      "0 of 8 new tests catch the bug: all pass while it is in place.",
    );
  });

  it("3.3 M equal to 1 reads 1 of 1 new test catches the bug", () => {
    expect(stepHeading("caught", nums({ killed: 1, newTests: 1 }), undefined)).toBe(
      "1 of 1 new test catches the bug: it fails while it is in place.",
    );
  });

  it("3.3 K equal to 1 and M greater than 1 reads catches", () => {
    expect(stepHeading("caught", nums({ killed: 1, newTests: 8 }), undefined)).toBe(
      "1 of 8 new tests catches the bug: it fails while it is in place.",
    );
  });

  it("3.3 the default heading for K=3 and M=8", () => {
    expect(stepHeading("caught", nums({ killed: 3, newTests: 8 }), undefined)).toBe(
      "3 of 8 new tests catch the bug: they fail while it is in place.",
    );
  });

  it("3.4 survived 1 test and survived N tests", () => {
    expect(underCreature("unnoticed", "7.4", nums({ baseline: 1 }))).toEqual({
      label: "7.4 unguarded",
      sub: "survived 1 test",
    });
    expect(underCreature("unnoticed", "7.4", nums({ baseline: 47 }))).toEqual({
      label: "7.4 unguarded",
      sub: "survived 47 tests",
    });
  });

  it("3.4 killed by 1 new test and killed by K new tests", () => {
    expect(underCreature("caught", "7.4", nums({ killed: 1 }))).toEqual({
      label: "7.4 guarded",
      sub: "killed by 1 new test",
    });
    expect(underCreature("caught", "7.4", nums({ killed: 3 }))).toEqual({
      label: "7.4 guarded",
      sub: "killed by 3 new tests",
    });
  });

  it("3.4 the Broken caption under the creature", () => {
    expect(underCreature("broken", "7.4", nums())).toEqual({
      label: "bug planted",
      sub: "no test has run yet",
    });
  });
});
