import type { BaselineTest } from "trick-or-test/report";
import { describe, expect, it } from "vitest";
import { groupBaselineTests, newTestGroups } from "../../../src/screens/landing-marks.js";
import { test } from "./select-star-fixtures.js";

const claiming = (id: string, criterion: string, kind: "property" | "example" = "example") =>
  ({
    id,
    kind,
    claims: [{ criterion, outcome: "held" }],
  }) as unknown as BaselineTest;

describe("groupBaselineTests", () => {
  it("3.7 groups follow first appearance and the file label drops the directory and the .test.ts suffix", () => {
    const groups = groupBaselineTests(
      [
        test("test/b/beta.test.ts::one"),
        test("alpha.test.ts::two"),
        test("test/b/beta.test.ts::three"),
      ],
      "7.4",
    );
    expect(groups.map((g) => g.label)).toEqual(["beta", "alpha"]);
    expect(groups[0]?.marks.map((m) => m.testId)).toEqual([
      "test/b/beta.test.ts::one",
      "test/b/beta.test.ts::three",
    ]);
  });

  it("3.8 a mark is ringed when its test claims the Star criterion", () => {
    const groups = groupBaselineTests(
      [claiming("a.test.ts::x", "7.4"), claiming("a.test.ts::y", "7.5"), test("a.test.ts::z")],
      "7.4",
    );
    expect(groups[0]?.marks.map((m) => m.ringed)).toEqual([true, false, false]);
  });

  it("3.8 kind property gives a diamond and kind example a square", () => {
    const groups = groupBaselineTests(
      [test("a.test.ts::x", "property"), test("a.test.ts::y", "example")],
      "7.4",
    );
    expect(groups[0]?.marks.map((m) => m.kind)).toEqual(["property", "example"]);
  });
});

describe("newTestGroups", () => {
  const before = [test("a.test.ts::one")];
  const after = [test("a.test.ts::one"), test("b.test.ts::two"), test("b.test.ts::three")];

  it("3.9 New tests are the after tests whose id is absent from before", () => {
    const groups = newTestGroups(before, after, "7.4", []);
    expect(groups.map((g) => g.label)).toEqual(["b"]);
    expect(groups[0]?.marks.map((m) => m.testId)).toEqual(["b.test.ts::two", "b.test.ts::three"]);
  });

  it("3.9 only a New test among killingTests is crossed", () => {
    const groups = newTestGroups(before, after, "7.4", ["b.test.ts::three", "a.test.ts::one"]);
    expect(groups[0]?.marks.map((m) => m.crossed === true)).toEqual([false, true]);
  });
});
