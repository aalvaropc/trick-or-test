import { describe, expect, it } from "vitest";
import { screenTitle } from "../../src/app/screen-title.js";

describe("Hunt screen title", () => {
  it("bestiary-viewer 13.6 the Hunt title is 'The hunt'", () => {
    expect(screenTitle("hunt", {})).toBe("The hunt");
  });
});
