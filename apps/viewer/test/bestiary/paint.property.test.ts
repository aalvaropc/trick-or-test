// Feature: bestiary-story, Property 42: The paint uses only tokens, none or the hatch pattern
// Feature: bestiary-story, Property 46: The pupil stays inside its ring at the largest shift
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { COLOR_TOKENS } from "../../src/bestiary/creature.config.js";
import { type Eye, eyeGeometry, layerPaint, type PaintRole } from "../../src/bestiary/paint.js";

const roles = fc.constantFrom<PaintRole>(
  "body",
  "solid",
  "limb",
  "hatch",
  "fine",
  "mid",
  "prop",
  "curl",
  "lines",
  "ember",
  "ctx",
  "ctxfine",
  "bone",
  "boneI",
  "socket",
  "twin",
  "twinfine",
);
const states = fc.constantFrom("survivor", "killed", "in-the-dark", "ghost" as const);
const levels = fc.constantFrom("L", "M", "S" as const);
const WIDTHS_ALLOWED = new Set([1.8, 2, 2.2, 2.6, 2.8, 3, 3.2, 3.4, 3.6, 4, 4.2, 5, 6.3, 7, 8.4]);
const DASHES_ALLOWED = new Set([
  "7 6",
  "9 8",
  "13 11",
  "4 4",
  "7 6",
  "11 9",
  "0.1 7",
  "0.1 9.5",
  "0.1 15",
]);

describe("Property 42", () => {
  it("38.7 layerPaint returns only token colours, none or the hatch url, never amber", () => {
    const id = "shade-abc-L";
    const allowed = new Set<string>([
      COLOR_TOKENS.ink,
      COLOR_TOKENS.bone,
      COLOR_TOKENS.mist,
      COLOR_TOKENS.ember,
      COLOR_TOKENS.verdigris,
      "none",
      `url(#${id})`,
    ]);
    fc.assert(
      fc.property(roles, states, levels, fc.boolean(), (role, state, level, closed) => {
        const paint = layerPaint(role, state, level, id, closed);
        if (paint === undefined) return;
        expect(allowed.has(paint.fill)).toBe(true);
        expect(allowed.has(paint.stroke)).toBe(true);
        expect(paint.fill).not.toBe(COLOR_TOKENS.amber);
        expect(paint.stroke).not.toBe(COLOR_TOKENS.amber);
      }),
    );
  });

  it("38.9 the widths and dashes of layerPaint are those of the table", () => {
    fc.assert(
      fc.property(roles, states, levels, (role, state, level) => {
        const paint = layerPaint(role, state, level, "shade-abc-L");
        if (paint === undefined) return;
        if (paint.strokeWidth !== undefined)
          expect(WIDTHS_ALLOWED.has(paint.strokeWidth)).toBe(true);
        if (paint.dash !== undefined) expect(DASHES_ALLOWED.has(paint.dash)).toBe(true);
      }),
    );
  });
});

describe("Property 46", () => {
  const eyes = fc.array(
    fc.tuple(
      fc.integer({ min: 0, max: 200 }),
      fc.integer({ min: 0, max: 200 }),
      fc.double({ min: 5, max: 12, noNaN: true }),
    ),
    { minLength: 1, maxLength: 4 },
  );

  it("39.3 the pupil of a large eye at L plus the largest shift of 3 is at most the ring radius plus half the edge width", () => {
    fc.assert(
      fc.property(eyes, (list) => {
        for (const [i, g] of eyeGeometry(list as Eye[], "L").entries()) {
          expect(g.ring).toBeDefined();
          const ring = g.ring;
          if (ring === undefined) continue;
          expect(g.pupil.r + 3).toBeLessThanOrEqual(ring.r + ring.strokeWidth / 2);
          expect(ring.r).toBe(list[i]?.[2]);
        }
      }),
    );
  });

  it("39.2 eyeGeometry gives one pupil with data-kind for each eye", () => {
    fc.assert(
      fc.property(eyes, levels, (list, level) => {
        const geometry = eyeGeometry(list as Eye[], level);
        expect(geometry).toHaveLength(list.length);
        for (const g of geometry) expect(g.pupil.dataKind).toBe("eye");
      }),
    );
  });
});
