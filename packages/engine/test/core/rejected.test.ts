import { describe, expect, it } from "vitest";
import { REJECTED_FIX, rejectedReason } from "../../src/core/rejected.js";

describe("rejectedReason", () => {
  it("6.4 NotApplicable: the message inside the description of the form <why> (<message>)", () => {
    expect(
      rejectedReason({
        status: "NotApplicable",
        why: "boundary moved",
        description: "boundary moved (original text appears 0 times in src/price.ts, expected 1)",
      }),
    ).toBe("original text appears 0 times in src/price.ts, expected 1");
  });

  it("6.4 CompileError: the first compiler error line inside the description", () => {
    expect(
      rejectedReason({
        status: "CompileError",
        why: "w (with parentheses)",
        description: "w (with parentheses) (src/a.ts(3,1): error TS2322: Type 'string')",
      }),
    ).toBe("src/a.ts(3,1): error TS2322: Type 'string'");
  });

  it("6.4 a description without the form <why> (<message>) is given whole", () => {
    expect(
      rejectedReason({ status: "NotApplicable", why: "other", description: "something else" }),
    ).toBe("something else");
  });

  it("6.4 no description gives a fixed text", () => {
    expect(rejectedReason({ status: "CompileError" })).toBe("the engine recorded no reason");
  });

  it("6.4 InvalidWitness with a record: what the original code gave and what the witness expects", () => {
    expect(
      rejectedReason({
        status: "InvalidWitness",
        invalidWitness: {
          expected: { expected: { total: 10 } },
          originalOutcome: { kind: "value", value: { total: 9 } },
        },
      }),
    ).toBe('on the original code the witness gave {"total":9}, but it expects {"total":10}');
    expect(
      rejectedReason({
        status: "InvalidWitness",
        invalidWitness: {
          expected: { expectedError: "RangeError" },
          originalOutcome: { kind: "error", className: "TypeError" },
        },
      }),
    ).toBe(
      "on the original code the witness gave throws TypeError, but it expects throws RangeError",
    );
    expect(
      rejectedReason({
        status: "InvalidWitness",
        invalidWitness: {
          expected: { expected: 1 },
          originalOutcome: { kind: "timeout", message: "x" },
        },
      }),
    ).toBe("on the original code the witness gave timeout, but it expects 1");
  });

  it("6.4 InvalidWitness without a record: the message of the description", () => {
    expect(
      rejectedReason({
        status: "InvalidWitness",
        why: "w",
        description: "w (witness produced no outcome)",
      }),
    ).toBe("witness produced no outcome");
  });

  it("6.4 Ghost: a fixed text", () => {
    expect(rejectedReason({ status: "Ghost", why: "w", description: "w" })).toBe(
      "the witness gives the same outcome on the original and on the mutated code",
    );
  });

  it("6.4 a reason longer than 160 characters is cut to 160 with …", () => {
    const reason = rejectedReason({
      status: "NotApplicable",
      why: "w",
      description: `w (${"m".repeat(300)})`,
    });
    expect(reason).toBe(`${"m".repeat(159)}…`);
  });

  it("6.4 the four fixed fix texts", () => {
    expect(REJECTED_FIX).toEqual({
      NotApplicable:
        "Copy original from the current source, character for character, so that it occurs exactly once in file.",
      CompileError: "Change mutated so that the project still type-checks.",
      InvalidWitness:
        "Fix the witness: on the original code, export(...args) must give expected or throw expectedError.",
      Ghost: "Choose witness args for which the mutated code gives a different outcome.",
    });
  });
});
