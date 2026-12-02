import { describe, expect, it } from "vitest";
import type { LeadInput } from "../../../src/screens/verdict/lead.js";
import { leadSentences } from "../../../src/screens/verdict/lead.js";

const planted = (total: number) => ({
  total,
  caught: total,
  gotThrough: 0,
  inTheDark: 0,
  survivors: 0,
});

const base: LeadInput = {
  tests: 47,
  stryker: { detected: 21, undetected: 1, total: 22 },
  planted: planted(25),
  unguarded: 3,
  coverage: 30,
};

describe("leadSentences", () => {
  it("14.7 S1 S2 and S3 in order", () => {
    expect(leadSentences(base)).toEqual([
      "All 47 tests pass.",
      "StrykerJS scores them 21 of 22.",
      "3 promises were broken and no test failed.",
    ]);
  });

  it("14.7 the only test passes and StrykerJS scores it", () => {
    expect(leadSentences({ ...base, tests: 1 }).slice(0, 2)).toEqual([
      "The only test passes.",
      "StrykerJS scores it 21 of 22.",
    ]);
  });

  it("14.7 without S1 StrykerJS scores the tests", () => {
    expect(leadSentences({ ...base, tests: undefined })[0]).toBe(
      "StrykerJS scores the tests 21 of 22.",
    );
    expect(leadSentences({ ...base, tests: 0 })[0]).toBe("StrykerJS scores the tests 21 of 22.");
  });

  it("14.7 S3 for U equal to 1, U greater than 1 and U equal to 0", () => {
    const last = (unguarded: number) => leadSentences({ ...base, unguarded }).at(-1);
    expect(last(1)).toBe("One promise was broken and no test failed.");
    expect(last(2)).toBe("2 promises were broken and no test failed.");
    expect(last(0)).toBe("Every broken promise made a test fail.");
  });

  it("14.7 S3 is absent when T is 0 or the coverage list is empty", () => {
    expect(leadSentences({ ...base, planted: planted(0) })).toHaveLength(2);
    expect(leadSentences({ ...base, coverage: 0 })).toHaveLength(2);
  });

  it("14.8 no sentence gives no Lead", () => {
    expect(
      leadSentences({
        tests: undefined,
        stryker: undefined,
        planted: planted(0),
        unguarded: 0,
        coverage: 0,
      }),
    ).toEqual([]);
  });
});
