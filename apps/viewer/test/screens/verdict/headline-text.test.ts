import { describe, expect, it } from "vitest";
import { verdictHeadline } from "../../../src/screens/verdict/headline-text.js";

const counts = (caught: number, gotThrough: number) => ({
  total: caught + gotThrough,
  caught,
  gotThrough,
  inTheDark: 0,
  survivors: gotThrough,
});

describe("verdictHeadline", () => {
  it("14.1 24 of 25 reads One got through", () => {
    expect(verdictHeadline(counts(24, 1))).toBe("24 of 25 planted bugs caught. One got through.");
  });

  it("14.1 25 of 25 reads None got through", () => {
    expect(verdictHeadline(counts(25, 0))).toBe("25 of 25 planted bugs caught. None got through.");
  });

  it("14.1 N greater than 1 reads N got through", () => {
    expect(verdictHeadline(counts(20, 5))).toBe("20 of 25 planted bugs caught. 5 got through.");
    expect(verdictHeadline(counts(0, 2))).toBe("0 of 2 planted bugs caught. 2 got through.");
  });

  it("14.1 T equal to 1 reads planted bug in the singular", () => {
    expect(verdictHeadline(counts(1, 0))).toBe("1 of 1 planted bug caught. None got through.");
    expect(verdictHeadline(counts(0, 1))).toBe("0 of 1 planted bug caught. One got through.");
  });

  it("14.2 T equal to 0 reads No planted bug was counted. with no second sentence", () => {
    expect(verdictHeadline(counts(0, 0))).toBe("No planted bug was counted.");
  });

  it("14.4 the result is one string", () => {
    expect(typeof verdictHeadline(counts(3, 4))).toBe("string");
  });
});
