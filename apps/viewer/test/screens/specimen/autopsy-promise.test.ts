import { describe, expect, it } from "vitest";
import type { SealEntry } from "../../../src/bestiary/coverage.js";
import { buildPromiseView } from "../../../src/screens/specimen/autopsy-promise.js";

const planted = { kind: "planted", criterionId: "4.3" } as const;
const entry: SealEntry = { criterion: "4.3", status: "guarded", text: "Shipping is free." };

describe("buildPromiseView", () => {
  it("23.6 the line reads <id> · Requirement <n>, <title>", () => {
    expect(buildPromiseView(planted, entry, "Shipping")).toEqual({
      id: "4.3",
      line: "4.3 · Requirement 4, Shipping",
      criterionText: "Shipping is free.",
    });
  });

  it("23.6 no title reads <id> · Requirement <n>", () => {
    expect(buildPromiseView(planted, entry, undefined)?.line).toBe("4.3 · Requirement 4");
  });

  it("23.6 no coverage entry, no text or an other bug gives no view", () => {
    expect(buildPromiseView(planted, undefined, "T")).toBeUndefined();
    expect(buildPromiseView(planted, { criterion: "4.3", status: "guarded" }, "T")).toBeUndefined();
    expect(
      buildPromiseView(planted, { criterion: "4.3", status: "guarded", text: "" }, "T"),
    ).toBeUndefined();
    expect(buildPromiseView({ kind: "other", file: "a.ts", line: 1 }, entry, "T")).toBeUndefined();
  });
});
