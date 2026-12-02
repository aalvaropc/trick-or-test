import { describe, expect, it } from "vitest";
import { buildCoveredBy } from "../../../src/screens/specimen/covered-by.js";

const ids = (n: number) => Array.from({ length: n }, (_, i) => `f::t${i}`);

describe("buildCoveredBy", () => {
  it("26.9 a survivor with coveredBy entries lists them, at most 50, then the remainder sentence", () => {
    expect(buildCoveredBy(ids(2), "survivor")).toEqual({
      names: ["f::t0", "f::t1"],
      hidden: 0,
      hiddenSentence: undefined,
    });
    const fifty = buildCoveredBy(ids(50), "survivor");
    expect([fifty?.names.length, fifty?.hiddenSentence]).toEqual([50, undefined]);
    const one = buildCoveredBy(ids(51), "survivor");
    expect([one?.names.length, one?.hidden, one?.hiddenSentence]).toEqual([
      50,
      1,
      "1 more test is not shown.",
    ]);
    expect(buildCoveredBy(ids(55), "survivor")?.hiddenSentence).toBe("5 more tests are not shown.");
  });

  it("26.9 a non-survivor or an empty coveredBy gives no view", () => {
    expect(buildCoveredBy(ids(2), "killed")).toBeUndefined();
    expect(buildCoveredBy(ids(2), "in-the-dark")).toBeUndefined();
    expect(buildCoveredBy([], "survivor")).toBeUndefined();
    expect(buildCoveredBy(undefined, "survivor")).toBeUndefined();
  });
});
