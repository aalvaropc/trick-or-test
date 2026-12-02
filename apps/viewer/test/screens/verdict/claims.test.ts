import type { ClaimCounts } from "trick-or-test/report";
import { describe, expect, it } from "vitest";
import {
  buildClaimRows,
  claimsHeading,
  claimsLegend,
  claimsSentence,
  hasClaimBlock,
  OUTCOME_LEGEND,
  OUTCOME_TEXT,
} from "../../../src/screens/verdict/claims.js";
import { baselineTest, runModel } from "./model-fixtures.js";

function counts(over: Partial<ClaimCounts>): ClaimCounts {
  return {
    total: 0,
    held: 0,
    notHeld: 0,
    unchecked: 0,
    unknownCriterion: 0,
    notHeldOthersKilledAll: 0,
    notHeldOthersDidNot: 0,
    ...over,
  };
}

describe("16.15 heading", () => {
  it("16.15 the block needs claimCounts and at least one claim", () => {
    const withClaim = [baselineTest("a.ts::t", "example", [{ criterion: "1.1", outcome: "held" }])];
    const plain = [baselineTest("a.ts::t")];
    expect(hasClaimBlock(runModel({ baselineTests: withClaim }))).toBe(false);
    expect(hasClaimBlock(runModel({ baselineTests: plain, claimCounts: counts({}) }))).toBe(false);
    expect(hasClaimBlock(runModel({ claimCounts: counts({}) }))).toBe(false);
    expect(hasClaimBlock(runModel({ baselineTests: withClaim, claimCounts: counts({}) }))).toBe(
      true,
    );
  });

  it("16.15 C is held plus notHeld and never total", () => {
    expect(claimsHeading(counts({ total: 99, held: 5, notHeld: 2, unchecked: 90 }))).toBe(
      "7 claims checked. 5 held.",
    );
  });

  it("16.15 C equal to 0 reads No claim was checked.", () => {
    expect(claimsHeading(counts({ total: 4, unchecked: 4 }))).toBe("No claim was checked.");
  });

  it("16.15 C equal to 1 reads 1 claim checked.", () => {
    expect(claimsHeading(counts({ held: 1 }))).toBe("1 claim checked. 1 held.");
    expect(claimsHeading(counts({ notHeld: 1 }))).toBe("1 claim checked. 0 held.");
  });
});

describe("16.16 sentence", () => {
  it("16.16 each branch of the sentence in the order F equal to 0, X plus Y not equal to F, Y equal to 0, X equal to 0, otherwise", () => {
    expect(claimsSentence(counts({ held: 3 }))).toBe("Every checked claim held.");
    expect(
      claimsSentence(
        counts({ held: 1, notHeld: 5, notHeldOthersKilledAll: 3, notHeldOthersDidNot: 2 }),
      ),
    ).toBe("5 did not hold: another test caught 3 of the bugs, and no test caught 2.");
    expect(claimsSentence(counts({ notHeld: 4, notHeldOthersKilledAll: 4 }))).toBe(
      "4 did not hold, and another test caught the bug each time.",
    );
    expect(claimsSentence(counts({ notHeld: 4, notHeldOthersDidNot: 4 }))).toBe(
      "4 did not hold, and no test caught any of the bugs.",
    );
    expect(claimsSentence(counts({ notHeld: 4, notHeldOthersKilledAll: 1 }))).toBe(
      "4 did not hold.",
    );
  });

  it("16.16 the singular forms for F equal to 1", () => {
    expect(claimsSentence(counts({ notHeld: 1, notHeldOthersKilledAll: 1 }))).toBe(
      "1 did not hold, and another test caught the bug.",
    );
    expect(claimsSentence(counts({ notHeld: 1, notHeldOthersDidNot: 1 }))).toBe(
      "1 did not hold, and no test caught the bug.",
    );
  });

  it("16.16 no sentence when C is 0", () => {
    expect(claimsSentence(counts({ unchecked: 2 }))).toBeUndefined();
  });
});

describe("16.17 rows", () => {
  it("16.17 one row per test with a claim, the file and the name split at the first ::", () => {
    const rows = buildClaimRows([
      baselineTest("a.test.ts::no claim"),
      baselineTest("src/a.test.ts::suite::name", "example", [
        { criterion: "2.1", outcome: "held" },
        { criterion: "9.9", outcome: "unknown-criterion" },
      ]),
    ]);
    expect(rows).toEqual([
      {
        file: "src/a.test.ts",
        name: "suite::name",
        claims: [
          { criterion: "2.1", outcome: "held" },
          { criterion: "9.9", outcome: "unknown" },
        ],
      },
    ]);
  });

  it("16.17 an id with no :: has no file", () => {
    const [row] = buildClaimRows([
      baselineTest("plain name", "example", [{ criterion: "1.1", outcome: "unchecked" }]),
    ]);
    expect(row?.file).toBeUndefined();
    expect(row?.name).toBe("plain name");
  });
});

describe("16.18 outcomes", () => {
  it("16.18 the outcome mapping of each claim", () => {
    const [row] = buildClaimRows([
      baselineTest("f::n", "example", [
        { criterion: "1", outcome: "held" },
        { criterion: "2", outcome: "not-held", otherTestsKilledAll: true },
        { criterion: "3", outcome: "not-held", otherTestsKilledAll: false },
        { criterion: "4", outcome: "not-held" },
        { criterion: "5", outcome: "unchecked" },
        { criterion: "6", outcome: "unknown-criterion" },
      ]),
    ]);
    expect(row?.claims.map((c) => c.outcome)).toEqual([
      "held",
      "not-held-others",
      "not-held-none",
      "not-held-none",
      "unchecked",
      "unknown",
    ]);
  });

  it("16.18 the texts of a row and of the legend", () => {
    expect(OUTCOME_TEXT).toEqual({
      held: "held",
      "not-held-others": "did not hold, another test caught the bug",
      "not-held-none": "did not hold, no test caught the bug",
      unchecked: "not checked, no bug was planted",
      unknown: "not in the spec",
    });
    expect(OUTCOME_LEGEND).toEqual({
      held: "held",
      "not-held-others": "did not hold, another test caught the bug",
      "not-held-none": "did not hold, no test caught it",
      unchecked: "not checked: no bug was planted",
      unknown: "not in the spec",
    });
  });
});

describe("16.19 legend", () => {
  it("16.19 the legend names only the outcomes present", () => {
    const rows = buildClaimRows([
      baselineTest("f::a", "example", [
        { criterion: "1", outcome: "unknown-criterion" },
        { criterion: "2", outcome: "held" },
      ]),
    ]);
    expect(claimsLegend(rows)).toEqual([
      { outcome: "held", text: "held" },
      { outcome: "unknown", text: "not in the spec" },
    ]);
    expect(claimsLegend([])).toEqual([]);
  });
});
