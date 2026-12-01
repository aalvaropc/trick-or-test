import type { VerdictWitness } from "trick-or-test/report";
import { describe, expect, it } from "vitest";
import { witnessCall, witnessView } from "../../../src/screens/landing-witness.js";

const witness = (expected: unknown, mutated?: unknown, args: unknown[] = []): VerdictWitness =>
  ({
    from: "src/a.ts",
    export: "f",
    args,
    expected,
    ...(mutated === undefined ? {} : { mutatedOutcome: { kind: "value", value: mutated } }),
  }) as unknown as VerdictWitness;

describe("witnessCall", () => {
  it("5.1 the call prints the export name and args indented 2 spaces, and the export name with empty parentheses for empty args", () => {
    expect(witnessCall(witness(1, 2, [{ a: 1 }, 5]), "price")).toBe(
      'price(\n  {\n    "a": 1\n  },\n  5\n)',
    );
    expect(witnessCall(witness(1, 2, []), "price")).toBe("price()");
  });
});

describe("witnessView", () => {
  it("5.2 witness rows follow the key order of the expected value", () => {
    const view = witnessView(witness({ b: 1, a: 2 }, { a: 2, b: 1 }));
    expect(view.kind === "table" && view.rows.map((r) => r.field)).toEqual(["b", "a"]);
  });

  it("5.2 a differing key gets the not-equal mark and an equal key gets none", () => {
    const view = witnessView(witness({ a: 1, b: [1, 2] }, { a: 9, b: [1, 2] }));
    expect(view).toEqual({
      kind: "table",
      rows: [
        { field: "a", spec: "1", bug: "9", differs: true },
        { field: "b", spec: "[1,2]", bug: "[1,2]", differs: false },
      ],
    });
  });

  it("5.3 a non-object side gives two text lines unchanged", () => {
    expect(witnessView(witness(100, 90))).toEqual({ kind: "text", spec: "100", bug: "90" });
    expect(witnessView(witness({ a: 1 }, "x"))).toEqual({
      kind: "text",
      spec: '{"a":1}',
      bug: '"x"',
    });
  });

  it("5.9 an expected object with no keys gives no rows", () => {
    expect(witnessView(witness({}, { a: 1 }))).toEqual({ kind: "table", rows: [] });
  });

  it("5.10 a key missing from the mutated outcome gives an empty cell and the mark", () => {
    expect(witnessView(witness({ a: 1 }, {}))).toEqual({
      kind: "table",
      rows: [{ field: "a", spec: "1", bug: "", differs: true }],
    });
  });

  it("5.10 a key only in the mutated outcome gets no row", () => {
    const view = witnessView(witness({ a: 1 }, { a: 1, z: 2 }));
    expect(view).toEqual({
      kind: "table",
      rows: [{ field: "a", spec: "1", bug: "1", differs: false }],
    });
  });
});
