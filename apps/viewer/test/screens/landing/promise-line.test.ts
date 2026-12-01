import { describe, expect, it } from "vitest";
import { promiseLineParts } from "../../../src/screens/landing-diff.js";

describe("promiseLineParts", () => {
  it('3.5 the committed Star gives five parts: kept "  return", removed " Math.max(0,", kept " Math.min(raw, subtotal)", removed ")", kept ";", and no part is added', () => {
    expect(
      promiseLineParts(
        "  return Math.max(0, Math.min(raw, subtotal));",
        "Math.max(0, Math.min(raw, subtotal))",
        "Math.min(raw, subtotal)",
      ),
    ).toEqual([
      { kind: "kept", text: "  return" },
      { kind: "removed", text: " Math.max(0," },
      { kind: "kept", text: " Math.min(raw, subtotal)" },
      { kind: "removed", text: ")" },
      { kind: "kept", text: ";" },
    ]);
  });

  it('3.6 an insertion gives kept "f(a", added ", b", kept ");"', () => {
    expect(promiseLineParts("f(a);", "f(a)", "f(a, b)")).toEqual([
      { kind: "kept", text: "f(a" },
      { kind: "added", text: ", b" },
      { kind: "kept", text: ");" },
    ]);
  });

  it("3.5 equal original and replacement give one kept part and no removed or added part", () => {
    expect(promiseLineParts("  x = a + b;", "a + b", "a + b")).toEqual([
      { kind: "kept", text: "  x = a + b;" },
    ]);
  });

  it("3.5 texts with no shared run give the original as removed and the replacement as added, with the line around them kept", () => {
    expect(promiseLineParts("[X]", "X", "Y")).toEqual([
      { kind: "kept", text: "[" },
      { kind: "removed", text: "X" },
      { kind: "added", text: "Y" },
      { kind: "kept", text: "]" },
    ]);
  });
});
