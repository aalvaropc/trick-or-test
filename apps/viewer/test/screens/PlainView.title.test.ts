import { describe, expect, it } from "vitest";
import { screenTitle } from "../../src/app/screen-title.js";

describe("Plain view screen title", () => {
  it("bestiary-viewer 13.6 the Plain_View title is 'Plain view'", () => {
    expect(screenTitle("plain", {})).toBe("Plain view");
  });
});
