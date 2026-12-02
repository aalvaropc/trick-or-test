import type { MutantCounts } from "trick-or-test/report";
import { describe, expect, it } from "vitest";
import { buildChecks } from "../../../src/screens/verdict/checks.js";

function counts(spec: Partial<MutantCounts["spec"]>): MutantCounts {
  return {
    spec: {
      Killed: 0,
      Survived: 0,
      Timeout: 0,
      Ghost: 0,
      InvalidWitness: 0,
      CompileError: 0,
      NotApplicable: 0,
      ...spec,
    },
    twinsMerged: 0,
  };
}

describe("16.1 the block", () => {
  it("16.1 the block is absent without mutantCounts or when A is 0", () => {
    expect(buildChecks(undefined)).toBeUndefined();
    expect(buildChecks(counts({}))).toBeUndefined();
  });
});

describe("16.2 the heading", () => {
  it("16.2 all A planted bugs passed, P of A passed, and The planted bug passed every check. for A equal to 1", () => {
    expect(buildChecks(counts({ Killed: 20, Survived: 5 }))?.heading).toBe(
      "All 25 planted bugs passed every check.",
    );
    expect(buildChecks(counts({ Killed: 20, Survived: 3, Ghost: 2 }))?.heading).toBe(
      "23 of 25 planted bugs passed every check.",
    );
    expect(buildChecks(counts({ Killed: 1 }))?.heading).toBe("The planted bug passed every check.");
    expect(buildChecks(counts({ Ghost: 1 }))?.heading).toBe(
      "0 of 1 planted bug passed every check.",
    );
  });
});

describe("16.4 the band", () => {
  it("16.4 the four numbers and their captions", () => {
    const band = buildChecks(counts({ Killed: 10, NotApplicable: 1, InvalidWitness: 1, Ghost: 1 }));
    expect(band?.numbers).toEqual([
      { value: 13, caption: "written from the spec" },
      { value: 12, caption: "apply to the code and compile" },
      { value: 11, caption: "have a proof that holds on the original code" },
      { value: 10, caption: "change the answer when planted" },
    ]);
  });

  it("16.4 each number is the one before minus the statuses named", () => {
    const band = buildChecks(
      counts({ Killed: 4, CompileError: 3, NotApplicable: 2, InvalidWitness: 5, Ghost: 7 }),
    );
    expect(band?.numbers.map((n) => n.value)).toEqual([21, 16, 11, 4]);
  });
});
