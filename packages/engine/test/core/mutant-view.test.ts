import { describe, expect, it } from "vitest";
import {
  claimsOf,
  mutantChange,
  outcomeDifferences,
  witnessCall,
} from "../../src/core/mutant-view.js";
import type { MutationTestingReport } from "../../src/core/report.js";
import {
  ID_7_4,
  ID_MECH,
  PROPERTY_TEST,
  report74,
  specMutant74,
  verdict74,
  WITNESS_7_4,
} from "../helpers/run-files-7-4.js";

describe("mutantChange", () => {
  it("12.3 a spec mutant: the fields of its file and the line of the Mutation_Report", () => {
    expect(mutantChange(report74, ID_7_4, specMutant74)).toEqual({
      file: "src/price.ts",
      line: 24,
      original: "return Math.max(0, Math.min(raw, subtotal));",
      mutated: "return Math.min(raw, subtotal);",
    });
  });

  it("12.9 a mechanical mutant: the source at its location across one line, and its replacement", () => {
    expect(mutantChange(report74, ID_MECH)).toEqual({
      file: "src/price.ts",
      line: 10,
      original: "1 + 2",
      mutated: "1 - 2",
    });
  });

  it("12.9 a location across two lines takes the end of the first line and the start of the second", () => {
    const report: MutationTestingReport = {
      ...report74,
      files: {
        "src/m.ts": {
          language: "typescript",
          source: "if (a) {\n  b();\n}\n",
          mutants: [
            {
              id: "m1",
              mutatorName: "BlockStatement",
              location: { start: { line: 1, column: 8 }, end: { line: 2, column: 7 } },
              status: "Survived",
              replacement: "{}",
            },
          ],
        },
      },
    };
    expect(mutantChange(report, "m1")).toEqual({
      file: "src/m.ts",
      line: 1,
      original: "{\n  b();",
      mutated: "{}",
    });
  });

  it("12.3 each text is cut to 300 characters with …", () => {
    const change = mutantChange(report74, ID_7_4, {
      ...specMutant74,
      original: "o".repeat(400),
      mutated: "m".repeat(301),
    });
    expect(change?.original).toBe(`${"o".repeat(299)}…`);
    expect(change?.mutated).toBe(`${"m".repeat(299)}…`);
  });

  it("12.3 an id that is neither a spec mutant nor in the report gives undefined", () => {
    expect(mutantChange(report74, "missing")).toBeUndefined();
  });
});

describe("witnessCall", () => {
  it("12.4 the export and the args of the 7.4 witness as compact JSON", () => {
    expect(witnessCall(WITNESS_7_4)).toBe(
      'priceCart({"lines":[{"quantity":1,"unitPriceCents":1000}],"coupon":{"kind":"fixed","amountCents":-100,"minSubtotalCents":0},"shipping":"standard","taxBps":0})',
    );
  });

  it("12.4 several args are separated by commas, and the call is cut to 200 characters", () => {
    expect(witnessCall({ from: "a.ts", export: "f", args: [1, "x"], expected: 0 })).toBe(
      'f(1,"x")',
    );
    const long = witnessCall({ from: "a.ts", export: "f", args: ["y".repeat(300)], expected: 0 });
    expect(long).toHaveLength(200);
    expect(long.endsWith("…")).toBe(true);
  });
});

describe("outcomeDifferences", () => {
  it("12.4 the 7.4 witness: discountCents 0 against -100 and totalCents 1799 against 1899", () => {
    const outcome = verdict74.witnesses[ID_7_4]?.mutatedOutcome;
    if (outcome === undefined) throw new Error("fixture has no mutated outcome");
    expect(outcomeDifferences({ expected: WITNESS_7_4.expected }, outcome)).toEqual([
      { path: "discountCents", spec: 0, bug: -100 },
      { path: "totalCents", spec: 1799, bug: 1899 },
    ]);
  });

  it("12.4 nested keys and indexes form the path, and a missing side is (missing)", () => {
    expect(
      outcomeDifferences(
        { expected: { a: { b: [1, 2] }, c: 1 } },
        { kind: "value", value: { a: { b: [1, 3, 4] }, d: 2 } },
      ),
    ).toEqual([
      { path: "a.b[1]", spec: 2, bug: 3 },
      { path: "a.b[2]", spec: "(missing)", bug: 4 },
      { path: "c", spec: 1, bug: "(missing)" },
      { path: "d", spec: "(missing)", bug: 2 },
    ]);
  });

  it("12.4 an expected value against an error, a timeout and no outcome differs at the empty path", () => {
    expect(outcomeDifferences({ expected: 3 }, { kind: "error", className: "RangeError" })).toEqual(
      [{ path: "", spec: 3, bug: "throws RangeError" }],
    );
    expect(outcomeDifferences({ expected: 3 }, { kind: "timeout", message: "t" })).toEqual([
      { path: "", spec: 3, bug: "timeout" },
    ]);
    expect(outcomeDifferences({ expected: 3 }, { kind: "no-outcome", message: "n" })).toEqual([
      { path: "", spec: 3, bug: "no outcome" },
    ]);
  });

  it("12.4 an expected error against a value or another class differs; the same class does not", () => {
    expect(
      outcomeDifferences({ expectedError: "RangeError" }, { kind: "value", value: 1 }),
    ).toEqual([{ path: "", spec: "throws RangeError", bug: 1 }]);
    expect(
      outcomeDifferences(
        { expectedError: "RangeError" },
        { kind: "error", className: "TypeError" },
      ),
    ).toEqual([{ path: "", spec: "throws RangeError", bug: "throws TypeError" }]);
    expect(
      outcomeDifferences(
        { expectedError: "RangeError" },
        { kind: "error", className: "RangeError" },
      ),
    ).toEqual([]);
  });

  it("12.4 equal values give no difference, and a string value is cut to 80 characters", () => {
    expect(
      outcomeDifferences({ expected: { a: [1] } }, { kind: "value", value: { a: [1] } }),
    ).toEqual([]);
    const [entry] = outcomeDifferences(
      { expected: "s".repeat(100) },
      { kind: "value", value: "t" },
    );
    expect(entry?.spec).toBe(`${"s".repeat(79)}…`);
  });
});

describe("claimsOf", () => {
  it("12.6 the tests that hold a Claim for 7.4, with their kind and the outcome of the Claim", () => {
    expect(claimsOf(verdict74.baselineTests ?? [], "7.4")).toEqual([
      { test: PROPERTY_TEST, kind: "property", outcome: "not-held" },
    ]);
    expect(claimsOf(verdict74.baselineTests ?? [], "9.9")).toEqual([]);
  });
});
