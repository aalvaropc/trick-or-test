import { describe, expect, it } from "vitest";
import { isPlate, levelFor, sizeLevel } from "../../src/bestiary/levels.js";

describe("sizeLevel", () => {
  it("37.3 the level is S at 79, M at 80, M at 199 and L at 200", () => {
    expect(sizeLevel(79)).toBe("S");
    expect(sizeLevel(80)).toBe("M");
    expect(sizeLevel(199)).toBe("M");
    expect(sizeLevel(200)).toBe("L");
  });

  it("37.3 no render size, NaN and the infinities read as absent and give L", () => {
    expect(sizeLevel(undefined)).toBe("L");
    expect(sizeLevel(Number.NaN)).toBe("L");
    expect(sizeLevel(Number.POSITIVE_INFINITY)).toBe("L");
    expect(sizeLevel(Number.NEGATIVE_INFINITY)).toBe("L");
  });

  it("37.3 0 and negative sizes give S", () => {
    expect(sizeLevel(0)).toBe("S");
    expect(sizeLevel(-1)).toBe("S");
    expect(sizeLevel(-500)).toBe("S");
  });
});

describe("levelFor", () => {
  it("37.4 levelFor turns L into M for in-the-dark and ghost and leaves M and S", () => {
    for (const state of ["in-the-dark", "ghost"] as const) {
      expect(levelFor(200, state)).toBe("M");
      expect(levelFor(undefined, state)).toBe("M");
      expect(levelFor(199, state)).toBe("M");
      expect(levelFor(80, state)).toBe("M");
      expect(levelFor(79, state)).toBe("S");
    }
  });

  it("37.4 levelFor leaves L for survivor and killed", () => {
    for (const state of ["survivor", "killed"] as const) {
      expect(levelFor(200, state)).toBe("L");
      expect(levelFor(undefined, state)).toBe("L");
      expect(levelFor(199, state)).toBe("M");
      expect(levelFor(79, state)).toBe("S");
    }
  });
});

describe("isPlate", () => {
  it("41.4 isPlate is false at 199 and true at 200 and with no render size", () => {
    expect(isPlate(199)).toBe(false);
    expect(isPlate(200)).toBe(true);
    expect(isPlate(201)).toBe(true);
    expect(isPlate(undefined)).toBe(true);
  });

  it("41.4 isPlate is false for 0, negative sizes and 79", () => {
    expect(isPlate(0)).toBe(false);
    expect(isPlate(-1)).toBe(false);
    expect(isPlate(79)).toBe(false);
  });
});
