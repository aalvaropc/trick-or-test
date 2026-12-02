import { describe, expect, it } from "vitest";
import { parseHashRoute } from "../../src/router/routes.js";

describe("parseHashRoute and #/history", () => {
  it("30.1 parseHashRoute of #/history equals parseHashRoute of #/hunt", () => {
    expect(parseHashRoute("#/history")).toEqual(parseHashRoute("#/hunt"));
  });

  it('30.1 the result is { kind: "hunt" }', () => {
    expect(parseHashRoute("#/history")).toEqual({ kind: "hunt" });
  });

  it("30.1 #/history with trailing text is not the hunt route", () => {
    expect(parseHashRoute("#/history/old")).toEqual({ kind: "landing" });
    expect(parseHashRoute("#/historyx")).toEqual({ kind: "landing" });
  });
});
