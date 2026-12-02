import { describe, expect, it } from "vitest";
import type { Layer, Level } from "../../src/bestiary/layers.js";
import { SPECIES_DRAWINGS } from "../../src/bestiary/species-drawings.js";

const drawing = SPECIES_DRAWINGS["Two-Face"];
if (drawing === undefined) throw new Error("Two-Face has no entry in SPECIES_DRAWINGS");

const LEVELS: readonly Level[] = ["L", "M", "S"];
const roles = (layers: readonly Layer<string>[]): string[] => layers.map((l) => l.role);

const allLayers = (): Layer<string>[] =>
  LEVELS.flatMap((level) => [...drawing.live[level], ...drawing.bones[level]]);
const allPaths = (): string[] => allLayers().flatMap((layer) => ("d" in layer ? [layer.d] : []));

/** Numbers of a path, and its points (the last two numbers of an arc, none for Z). */
function parsePath(d: string): { numbers: number[]; points: Array<[number, number]> } {
  const numbers: number[] = [];
  const points: Array<[number, number]> = [];
  const arity: Record<string, number> = { M: 2, L: 2, C: 6, Q: 4, A: 7, Z: 0 };
  for (const [, command, args] of d.matchAll(/([A-Za-z])([^A-Za-z]*)/g)) {
    const values = (args ?? "").match(/-?\d+(?:\.\d+)?/g)?.map(Number) ?? [];
    numbers.push(...values);
    const size = arity[command ?? ""] ?? 0;
    for (let i = 0; size > 0 && i + size <= values.length; i += size) {
      const chunk = values.slice(i, i + size);
      const pointValues = command === "A" ? chunk.slice(5) : chunk;
      for (let j = 0; j + 1 < pointValues.length; j += 2) {
        points.push([pointValues[j] as number, pointValues[j + 1] as number]);
      }
    }
  }
  return { numbers, points };
}

describe("Two-Face drawing data", () => {
  it("37.2 the living role lists at L, M and S equal the table The Drawing data of each Species", () => {
    expect(roles(drawing.live.L)).toEqual(["limb", "solid", "body", "hatch", "eyes"]);
    expect(roles(drawing.live.M)).toEqual(["limb", "solid", "body", "hatch", "eyes"]);
    expect(roles(drawing.live.S)).toEqual(["limb", "solid", "body", "eyes"]);
  });

  it("37.2 the skeleton role lists at L, M and S equal the table", () => {
    expect(roles(drawing.bones.L)).toEqual(["bone", "bone", "socket", "bone", "bone", "bone"]);
    expect(roles(drawing.bones.M)).toEqual(["bone", "bone", "socket", "bone"]);
    expect(roles(drawing.bones.S)).toEqual(["bone", "bone", "bone"]);
  });

  it("37.2 the eyes at L and M are (70, 80, 10) and (130, 92, 10) and at S (70, 80, 9) and (130, 92, 9)", () => {
    const eyesOf = (layers: readonly Layer<string>[]) =>
      layers.flatMap((layer) => ("eyes" in layer ? [layer.eyes] : []));
    expect(eyesOf(drawing.live.L)).toEqual([
      [
        [70, 80, 10],
        [130, 92, 10],
      ],
    ]);
    expect(eyesOf(drawing.live.M)).toEqual(eyesOf(drawing.live.L));
    expect(eyesOf(drawing.live.S)).toEqual([
      [
        [70, 80, 9],
        [130, 92, 9],
      ],
    ]);
    for (const level of LEVELS) expect(eyesOf(drawing.bones[level])).toEqual([]);
  });

  it("40.4 the glyph place is 126, 120", () => {
    expect(drawing.glyph).toEqual([126, 120]);
  });

  it("40.1 every d holds only absolute commands", () => {
    const paths = allPaths();
    expect(paths.length).toBeGreaterThan(0);
    for (const d of paths) {
      expect(d).toMatch(/^[MLCQAZ0-9 .-]+$/);
    }
  });

  it("40.2 every number of a d is from -16 to 216 and every point from 0 to 200", () => {
    for (const d of allPaths()) {
      const { numbers, points } = parsePath(d);
      expect(numbers.length).toBeGreaterThan(0);
      for (const n of numbers) {
        expect(n).toBeGreaterThanOrEqual(-16);
        expect(n).toBeLessThanOrEqual(216);
      }
      for (const [x, y] of points) {
        expect(x).toBeGreaterThanOrEqual(0);
        expect(x).toBeLessThanOrEqual(200);
        expect(y).toBeGreaterThanOrEqual(0);
        expect(y).toBeLessThanOrEqual(200);
      }
    }
  });

  it("37.9 the data holds no colour value, no http:// or https:// and no text", () => {
    const json = JSON.stringify(drawing);
    expect(json).not.toMatch(/#[0-9a-fA-F]{3,8}/);
    expect(json).not.toMatch(/https?:\/\//);
    expect(json).not.toMatch(/rgb|hsl|url\(|<|>/);
    for (const layer of allLayers()) {
      expect(layer.role).toMatch(/^[a-zA-Z]+$/);
      if ("d" in layer) expect(layer.d).toMatch(/^[MLCQAZ0-9 .-]+$/);
    }
  });
});
