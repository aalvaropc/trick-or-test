import { describe, expect, it } from "vitest";
import { caughtByText } from "../../src/plain-view/caught-by.js";

describe("caughtByText", () => {
  it("33.6 both reads both kinds of test", () => {
    expect(caughtByText("both")).toBe("both kinds of test");
  });

  it("33.6 properties-only reads property tests only", () => {
    expect(caughtByText("properties-only")).toBe("property tests only");
  });

  it("33.6 examples-only reads example tests only", () => {
    expect(caughtByText("examples-only")).toBe("example tests only");
  });

  it("33.6 unattributed and an absent class read nothing", () => {
    expect(caughtByText("unattributed")).toBe("");
    expect(caughtByText(undefined)).toBe("");
  });
});
