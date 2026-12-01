import type { BaselineTest } from "trick-or-test/report";
import { describe, expect, it } from "vitest";
import { claimingTests } from "../../../src/screens/landing-claims.js";

const t = (id: string, criteria: string[]): BaselineTest =>
  ({
    id,
    kind: "example",
    ...(criteria.length === 0
      ? {}
      : { claims: criteria.map((criterion) => ({ criterion, outcome: "held" })) }),
  }) as unknown as BaselineTest;

describe("claimingTests", () => {
  it("5.4 one claiming test gives its ids in claims order", () => {
    expect(claimingTests([t("a.test.ts::x", ["9.1", "4.3", "2.2"])], "4.3")).toEqual([
      { testId: "a.test.ts::x", ids: ["9.1", "4.3", "2.2"] },
    ]);
  });

  it("5.5 no claiming test gives no entry", () => {
    expect(claimingTests([t("a.test.ts::x", ["1.1"]), t("a.test.ts::y", [])], "4.3")).toEqual([]);
  });

  it("5.6 two claiming tests give one entry each in baseline order", () => {
    const tests = [
      t("b.test.ts::2", ["4.3"]),
      t("a.test.ts::1", ["1.1"]),
      t("a.test.ts::3", ["4.3", "1.1"]),
    ];
    expect(claimingTests(tests, "4.3")).toEqual([
      { testId: "b.test.ts::2", ids: ["4.3"] },
      { testId: "a.test.ts::3", ids: ["4.3", "1.1"] },
    ]);
  });
});
