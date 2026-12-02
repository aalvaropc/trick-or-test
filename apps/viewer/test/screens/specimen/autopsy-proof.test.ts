import type { VerdictWitness } from "trick-or-test/report";
import { describe, expect, it } from "vitest";
import { witnessCall } from "../../../src/screens/landing-witness.js";
import { buildProofView } from "../../../src/screens/specimen/autopsy-proof.js";

const w = (extra: Record<string, unknown>): VerdictWitness =>
  ({
    from: "src/a.ts",
    export: "price",
    args: [{ qty: 2 }],
    ...extra,
  }) as unknown as VerdictWitness;

describe("buildProofView", () => {
  it("25.1 no witness gives no view", () => {
    expect(buildProofView(undefined)).toBeUndefined();
  });

  it("25.2 the call and the table columns are those of the Landing", () => {
    const view = buildProofView(
      w({ expected: { total: 5 }, mutatedOutcome: { kind: "value", value: { total: 6 } } }),
    );
    expect(view?.input.call).toBe('price(\n  {\n    "qty": 2\n  }\n)');
    expect(view?.input.call).toBe(witnessCall(w({ expected: 1 }), "price"));
    expect(view?.kind).toBe("table");
    expect(buildProofView(w({ args: [], expected: 1 }))?.input.call).toBe("price()");
  });

  it("25.3 one row per key of the expected value in key order, with the not-equal mark only on a differing row", () => {
    const view = buildProofView(
      w({
        expected: { b: 1, a: 2, c: 3 },
        mutatedOutcome: { kind: "value", value: { a: 2, b: 9, c: 3, extra: 0 } },
      }),
    );
    if (view?.kind !== "table") throw new Error("expected a table");
    expect(view.rows.map((r) => r.field)).toEqual(["b", "a", "c"]);
    expect(view.rows.map((r) => r.differs)).toEqual([true, false, false]);
    expect(view.rows[0]).toEqual({ field: "b", spec: "1", bug: "9", differs: true });
  });

  it("25.4 a non-object side gives two labelled lines", () => {
    expect(
      buildProofView(w({ expected: 5, mutatedOutcome: { kind: "value", value: 6 } })),
    ).toMatchObject({ kind: "text", spec: "5", bug: "6" });
    expect(
      buildProofView(w({ expected: { a: 1 }, mutatedOutcome: { kind: "value", value: 7 } })),
    ).toMatchObject({ kind: "text", spec: '{"a":1}', bug: "7" });
    expect(
      buildProofView(w({ expected: 5, mutatedOutcome: { kind: "value", value: { a: 1 } } })),
    ).toMatchObject({ kind: "text", spec: "5", bug: '{"a":1}' });
  });

  it("25.4 an expected error reads throws: <class name>, and a timeout and a missing outcome read timed out: <message> and no outcome: <message>", () => {
    expect(
      buildProofView(
        w({
          expectedError: "RangeError",
          mutatedOutcome: { kind: "error", className: "TypeError" },
        }),
      ),
    ).toMatchObject({ kind: "text", spec: "throws: RangeError", bug: "throws: TypeError" });
    expect(
      buildProofView(w({ expected: 1, mutatedOutcome: { kind: "timeout", message: "after 5s" } })),
    ).toMatchObject({ bug: "timed out: after 5s" });
    expect(
      buildProofView(
        w({ expected: 1, mutatedOutcome: { kind: "no-outcome", message: "not run" } }),
      ),
    ).toMatchObject({ bug: "no outcome: not run" });
    expect(
      buildProofView(
        w({ expected: { a: 1 }, mutatedOutcome: { kind: "error", className: "Boom" } }),
      ),
    ).toMatchObject({ kind: "text", spec: '{"a":1}', bug: "throws: Boom" });
  });

  it("25.5 a witness with no mutatedOutcome keeps the input and Spec says and has no Bug gives", () => {
    const view = buildProofView(w({ expected: { a: 1 } }));
    expect(view).toEqual({
      kind: "text",
      input: { call: witnessCall(w({}), "price") },
      spec: '{"a":1}',
      bug: undefined,
    });
  });
});
