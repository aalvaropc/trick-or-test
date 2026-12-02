import { describe, expect, it } from "vitest";
import type { AutopsySubject } from "../../../src/screens/specimen/autopsy-headline.js";
import { autopsyHeadline, BUG_NOT_FOUND } from "../../../src/screens/specimen/autopsy-headline.js";

const planted: AutopsySubject = { kind: "planted", criterionId: "4.3" };
const other: AutopsySubject = { kind: "other", file: "src/cart.ts", line: 12 };

describe("autopsyHeadline", () => {
  it("22.5 a planted bug reads Promise <id> was broken. and an other bug reads Line <n> of <file> was changed.", () => {
    expect(autopsyHeadline(planted, "survivor", 0, false)).toMatch(/^Promise 4\.3 was broken\. /);
    expect(autopsyHeadline(other, "survivor", 0, false)).toMatch(
      /^Line 12 of src\/cart\.ts was changed\. /,
    );
  });

  it("22.6 survivor reads No test failed.", () => {
    expect(autopsyHeadline(planted, "survivor", 0, false)).toBe(
      "Promise 4.3 was broken. No test failed.",
    );
  });

  it("22.6 killed with K equal to 1 reads 1 test failed.", () => {
    expect(autopsyHeadline(planted, "killed", 1, false)).toBe(
      "Promise 4.3 was broken. 1 test failed.",
    );
  });

  it("22.6 killed with K at least 2 reads K tests failed. with no separator", () => {
    expect(autopsyHeadline(planted, "killed", 2, false)).toMatch(/ 2 tests failed\.$/);
    expect(autopsyHeadline(planted, "killed", 12345, false)).toMatch(/ 12345 tests failed\.$/);
  });

  it("22.6 killed with K equal to 0 and a Timeout reads The suite timed out.", () => {
    expect(autopsyHeadline(planted, "killed", 0, true)).toMatch(/ The suite timed out\.$/);
  });

  it("22.6 killed with K equal to 0 and any other status reads Tests failed, but no name was recorded.", () => {
    expect(autopsyHeadline(planted, "killed", 0, false)).toMatch(
      / Tests failed, but no name was recorded\.$/,
    );
  });

  it("22.6 in the dark reads No test runs this code.", () => {
    expect(autopsyHeadline(other, "in-the-dark", 0, false)).toMatch(/ No test runs this code\.$/);
  });

  it("22.6 ghost and not counted read It is not counted.", () => {
    expect(autopsyHeadline(planted, "ghost", 0, false)).toMatch(/ It is not counted\.$/);
    expect(autopsyHeadline(planted, "not-counted", 0, false)).toMatch(/ It is not counted\.$/);
  });

  it("22.5 the result is one string with one space between the two sentences", () => {
    const text = autopsyHeadline(other, "killed", 3, false);
    expect(text).toBe("Line 12 of src/cart.ts was changed. 3 tests failed.");
    expect(text).not.toMatch(/ {2}/);
  });

  it("22.7 the constant for an unknown id is Bug not found.", () => {
    expect(BUG_NOT_FOUND).toBe("Bug not found.");
  });
});
