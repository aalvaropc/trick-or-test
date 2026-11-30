import { describe, expect, it } from "vitest";
import { diffReplacement } from "../../../src/screens/landing-diff.js";

describe("landing-diff", () => {
  it("3.5 the Star line strikes through the removed characters", () => {
    const original = "Math.max(0, Math.min(raw, subtotal))";
    const replacement = "Math.min(raw, subtotal)";
    const line = `  return ${original};`;
    expect(diffReplacement(line, original, replacement)).toEqual([
      { kind: "kept", text: "  return Math.m" },
      { kind: "removed", text: "ax(0, Math.min(raw, subtotal)" },
      { kind: "added", text: "in(raw, subtotal" },
      { kind: "kept", text: ");" },
    ]);
  });

  it("3.6 an insertion is marked added and not removed", () => {
    const parts = diffReplacement("f(a);", "f(a)", "f(a, b)");
    expect(parts).toEqual([
      { kind: "kept", text: "f(a" },
      { kind: "added", text: ", b" },
      { kind: "kept", text: ");" },
    ]);
    expect(parts.some((p) => p.kind === "removed")).toBe(false);
  });

  it("3.5 equal original and replacement give only kept parts", () => {
    const parts = diffReplacement("x = a >= b;", "a >= b", "a >= b");
    expect(parts).toEqual([{ kind: "kept", text: "x = a >= b;" }]);
  });
});
