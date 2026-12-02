import type { BaselineTest } from "trick-or-test/report";
import { describe, expect, it } from "vitest";
import { buildCaughtBy } from "../../../src/screens/specimen/caught-by.js";

const base = (...ids: string[]): BaselineTest[] =>
  ids.map(
    (id, i) => ({ id, kind: i % 2 === 0 ? "example" : "property" }) as unknown as BaselineTest,
  );

const names = (r: ReturnType<typeof buildCaughtBy>) => {
  if (r.kind !== "names") throw new Error("expected names");
  return r;
};

describe("buildCaughtBy", () => {
  it("26.5 the sentence K of the N tests failed with the bug in place.", () => {
    const r = names(
      buildCaughtBy(
        ["a::1", "a::2"],
        base("a::1", "a::2", "b::3", "b::4", "b::5"),
        undefined,
        false,
      ),
    );
    expect(r.sentence).toBe("2 of the 5 tests failed with the bug in place.");
  });

  it("26.6 groups follow the first appearance of the file and read <file> · K of its M tests", () => {
    const r = names(
      buildCaughtBy(
        ["b::1", "a::1", "b::2"],
        base("a::1", "a::2", "b::1", "b::2", "b::3"),
        undefined,
        false,
      ),
    );
    expect(r.groups.map((g) => g.text)).toEqual(["b · 2 of its 3 tests", "a · 1 of its 2 tests"]);
    expect(r.groups[0]?.tests).toEqual([
      { name: "1", kind: "example" },
      { name: "2", kind: "property" },
    ]);
  });

  it("26.6 at most 50 names and R more tests are not shown. with 1 more test is not shown. for R equal to 1", () => {
    const ids = (n: number) => Array.from({ length: n }, (_, i) => `f::t${i}`);
    const at = names(buildCaughtBy(ids(50), base(...ids(50)), undefined, false));
    expect([at.shownCount, at.hidden, at.hiddenSentence]).toEqual([50, 0, undefined]);
    const one = names(buildCaughtBy(ids(51), base(...ids(51)), undefined, false));
    expect([one.shownCount, one.hidden, one.hiddenSentence]).toEqual([
      50,
      1,
      "1 more test is not shown.",
    ]);
    const many = names(buildCaughtBy(ids(53), base(...ids(53)), undefined, false));
    expect(many.hiddenSentence).toBe("3 more tests are not shown.");
  });

  it("26.6 an id with no :: forms its own group", () => {
    const r = names(
      buildCaughtBy(["loose", "f::a"], base("loose", "f::a", "f::b"), undefined, false),
    );
    expect(r.groups.map((g) => [g.file, g.text])).toEqual([
      [undefined, "1 of its 1 tests"],
      ["f", "f · 1 of its 2 tests"],
    ]);
  });

  it("26.7 the three kill class sentences and none for unattributed or absent", () => {
    const s = (k: Parameters<typeof buildCaughtBy>[2]) =>
      names(buildCaughtBy(["f::a"], base("f::a"), k, false)).killClassSentence;
    expect(s("both")).toBe("Caught by both kinds of test.");
    expect(s("properties-only")).toBe("Caught by property tests only.");
    expect(s("examples-only")).toBe("Caught by example tests only.");
    expect(s("unattributed")).toBeUndefined();
    expect(s(undefined)).toBeUndefined();
  });

  it("26.8 K equal to 0 reads The suite timed out with the bug in place. for a Timeout and No test names were recorded. otherwise", () => {
    expect(buildCaughtBy([], base("f::a"), undefined, true)).toMatchObject({
      kind: "no-names",
      text: "The suite timed out with the bug in place.",
    });
    expect(buildCaughtBy([], base("f::a"), undefined, false)).toMatchObject({
      kind: "no-names",
      text: "No test names were recorded.",
    });
  });

  it("26.12 no baselineTests drops the Test kind, the count suffix and the top sentence", () => {
    const r = names(buildCaughtBy(["f::a", "f::b"], undefined, undefined, false));
    expect(r.sentence).toBeUndefined();
    expect(r.groups.map((g) => g.text)).toEqual(["f"]);
    expect(r.groups[0]?.tests.map((x) => x.kind)).toEqual([undefined, undefined]);
  });
});
