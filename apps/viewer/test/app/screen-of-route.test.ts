import { describe, expect, it } from "vitest";
import { screenOfRoute } from "../../src/app/screen-of-route.js";
import { parseHashRoute } from "../../src/router/routes.js";

describe("screenOfRoute", () => {
  it("50.5 the landing route is the landing screen", () => {
    expect(screenOfRoute({ kind: "landing" })).toBe("landing");
  });

  it("50.5 the demo address draws the landing screen, before and after", () => {
    expect(screenOfRoute({ kind: "demo", which: "before" })).toBe("landing");
    expect(screenOfRoute({ kind: "demo", which: "after" })).toBe("landing");
  });

  it("50.5 a specimen route is the specimen screen", () => {
    expect(screenOfRoute({ kind: "specimen", mutantId: "m1" })).toBe("specimen");
  });

  it("50.5 another Autopsy id gives the same screen", () => {
    expect(screenOfRoute({ kind: "specimen", mutantId: "m2" })).toBe(
      screenOfRoute({ kind: "specimen", mutantId: "m1" }),
    );
  });

  it("50.5 the verdict, hunt and plain routes are their own screens", () => {
    expect(screenOfRoute({ kind: "verdict" })).toBe("verdict");
    expect(screenOfRoute({ kind: "hunt" })).toBe("hunt");
    expect(screenOfRoute({ kind: "plain" })).toBe("plain");
  });

  it("50.5 #/hunt and #/history give one screen", () => {
    expect(screenOfRoute(parseHashRoute("#/hunt"))).toBe("hunt");
    expect(screenOfRoute(parseHashRoute("#/history"))).toBe("hunt");
  });
});
