import { describe, expect, it } from "vitest";
import { COLOR_TOKENS } from "../../src/bestiary/creature.config.js";
import type { Level } from "../../src/bestiary/levels.js";
import {
  type Eye,
  eyeGeometry,
  layerPaint,
  lidPath,
  type PaintRole,
} from "../../src/bestiary/paint.js";
import type { CreatureState } from "../../src/bestiary/state.js";

const { ink, bone, mist, ember } = COLOR_TOKENS;
const ID = "shade-1a47e90b-L";
const paintOf = (role: PaintRole, state: CreatureState, level: Level, closed = false) =>
  layerPaint(role, state, level, ID, closed);

describe("layerPaint widths and dashes", () => {
  it("38.9 the stroke width of every role at L, M and S equals the table Paint of the creatures", () => {
    const table: Array<
      [PaintRole, CreatureState, number | undefined, number | undefined, number | undefined]
    > = [
      ["body", "survivor", 3, 4.2, 8.4],
      ["prop", "survivor", 2.6, 3.6, 7],
      ["limb", "survivor", 3, 4.2, 8.4],
      ["mid", "survivor", 2.6, 3.4, 6.3],
      ["fine", "survivor", 1.8, 2.6, 6.3],
      ["ctxfine", "survivor", 1.8, 2.6, 6.3],
      ["ember", "survivor", 3, 4, 7],
      ["ctx", "survivor", 2, 3, 6.3],
      ["curl", "survivor", 2.2, undefined, undefined],
      ["lines", "survivor", 3.2, undefined, undefined],
      ["bone", "killed", 1.8, 3.4, 6.3],
      ["boneI", "killed", 1.8, 3.4, 6.3],
      ["twin", "killed", 1.8, 3.4, 6.3],
      ["twinfine", "killed", 1.8, 3.4, 6.3],
      ["socket", "killed", 1.8, 2.8, undefined],
    ];
    for (const [role, state, l, m, s] of table) {
      expect(paintOf(role, state, "L")?.strokeWidth, `${role} L`).toBe(l);
      expect(paintOf(role, state, "M")?.strokeWidth, `${role} M`).toBe(m);
      expect(paintOf(role, state, "S")?.strokeWidth, `${role} S`).toBe(s);
    }
    expect(paintOf("body", "in-the-dark", "L")?.strokeWidth).toBe(2);
    expect(paintOf("body", "in-the-dark", "M")?.strokeWidth).toBe(3);
    expect(paintOf("body", "in-the-dark", "S")?.strokeWidth).toBe(5);
  });

  it("38.9 the dashes of ctx, twin and the ghost dots at each level equal the table", () => {
    expect([
      paintOf("ctx", "survivor", "L")?.dash,
      paintOf("ctx", "survivor", "M")?.dash,
      paintOf("ctx", "survivor", "S")?.dash,
    ]).toEqual(["7 6", "9 8", "13 11"]);
    expect([
      paintOf("twin", "killed", "L")?.dash,
      paintOf("twin", "killed", "M")?.dash,
      paintOf("twin", "killed", "S")?.dash,
    ]).toEqual(["4 4", "7 6", "11 9"]);
    expect([
      paintOf("body", "ghost", "L")?.dash,
      paintOf("body", "ghost", "M")?.dash,
      paintOf("body", "ghost", "S")?.dash,
    ]).toEqual(["0.1 7", "0.1 9.5", "0.1 15"]);
    expect([
      paintOf("body", "ghost", "L")?.strokeWidth,
      paintOf("body", "ghost", "M")?.strokeWidth,
      paintOf("body", "ghost", "S")?.strokeWidth,
    ]).toEqual([2.6, 3.6, 7]);
  });
});

describe("layerPaint by state", () => {
  it("38.1 the survivor paint of every role equals the table (fill, stroke, width, dash, cap and join)", () => {
    expect(paintOf("ctx", "survivor", "L")).toEqual({
      fill: "none",
      stroke: mist,
      strokeWidth: 2,
      dash: "7 6",
      linecap: "round",
    });
    expect(paintOf("ctxfine", "survivor", "L")).toEqual({
      fill: "none",
      stroke: mist,
      strokeWidth: 1.8,
      linecap: "round",
    });
    expect(paintOf("body", "survivor", "L")).toEqual({
      fill: ink,
      stroke: bone,
      strokeWidth: 3,
      linejoin: "round",
    });
    expect(paintOf("solid", "survivor", "L")).toEqual({
      fill: bone,
      stroke: bone,
      strokeWidth: 3,
      linejoin: "round",
    });
    expect(paintOf("limb", "survivor", "L")).toEqual({
      fill: "none",
      stroke: bone,
      strokeWidth: 3,
      linecap: "round",
      linejoin: "round",
    });
    expect(paintOf("fine", "survivor", "L")).toEqual({
      fill: "none",
      stroke: bone,
      strokeWidth: 1.8,
      linecap: "round",
      linejoin: "round",
    });
    expect(paintOf("mid", "survivor", "L")).toEqual({
      fill: "none",
      stroke: bone,
      strokeWidth: 2.6,
      linecap: "round",
      linejoin: "round",
    });
    expect(paintOf("prop", "survivor", "L")).toEqual({
      fill: ink,
      stroke: bone,
      strokeWidth: 2.6,
      linejoin: "round",
    });
    expect(paintOf("curl", "survivor", "L")).toEqual({
      fill: ink,
      stroke: bone,
      strokeWidth: 2.2,
      linejoin: "round",
    });
    expect(paintOf("lines", "survivor", "L")).toEqual({
      fill: "none",
      stroke: bone,
      strokeWidth: 3.2,
      linecap: "round",
    });
    expect(paintOf("ember", "survivor", "L")).toEqual({
      fill: "none",
      stroke: ember,
      strokeWidth: 3,
      linecap: "round",
      linejoin: "round",
    });
    expect(paintOf("hatch", "survivor", "L")).toEqual({ fill: `url(#${ID})`, stroke: "none" });
    expect(paintOf("hatch", "survivor", "M")).toEqual({ fill: `url(#${ID})`, stroke: "none" });
    expect(paintOf("hatch", "survivor", "S")).toBeUndefined();
  });

  it("38.2 the killed paint of bone, boneI, socket, twin, twinfine and ctx equals the table", () => {
    expect(paintOf("bone", "killed", "M")).toEqual({
      fill: "none",
      stroke: bone,
      strokeWidth: 3.4,
      linecap: "round",
      linejoin: "round",
    });
    expect(paintOf("boneI", "killed", "M")).toEqual({
      fill: ink,
      stroke: bone,
      strokeWidth: 3.4,
      linecap: "round",
      linejoin: "round",
    });
    expect(paintOf("socket", "killed", "M")).toEqual({ fill: ink, stroke: bone, strokeWidth: 2.8 });
    expect(paintOf("twin", "killed", "M")).toEqual({
      fill: "none",
      stroke: mist,
      strokeWidth: 3.4,
      dash: "7 6",
      linecap: "round",
      linejoin: "round",
    });
    expect(paintOf("twinfine", "killed", "M")).toEqual({
      fill: "none",
      stroke: mist,
      strokeWidth: 3.4,
    });
    expect(paintOf("ctx", "killed", "M")).toEqual({
      fill: "none",
      stroke: mist,
      strokeWidth: 3,
      dash: "9 8",
      linecap: "round",
    });
  });

  it("38.3 the in-the-dark paint of body, solid and prop is mist fill and ink edge, and of limb and mid is a mist stroke at the survivor width", () => {
    for (const role of ["body", "solid", "prop"] as const) {
      expect(paintOf(role, "in-the-dark", "M")).toEqual({
        fill: mist,
        stroke: ink,
        strokeWidth: 3,
        linejoin: "round",
      });
    }
    expect(paintOf("limb", "in-the-dark", "M")).toEqual({
      fill: "none",
      stroke: mist,
      strokeWidth: 4.2,
      linecap: "round",
      linejoin: "round",
    });
    expect(paintOf("mid", "in-the-dark", "S")).toEqual({
      fill: "none",
      stroke: mist,
      strokeWidth: 6.3,
      linecap: "round",
      linejoin: "round",
    });
  });

  it("38.4 the ghost paint is a mist dotted stroke with no fill", () => {
    for (const role of ["body", "solid", "prop", "limb", "mid"] as const) {
      expect(paintOf(role, "ghost", "M")).toEqual({
        fill: "none",
        stroke: mist,
        strokeWidth: 3.6,
        dash: "0.1 9.5",
        linecap: "round",
      });
    }
  });

  it("38.5 ctx keeps its dashed mist stroke in the four states", () => {
    for (const state of ["survivor", "killed", "in-the-dark", "ghost"] as const) {
      expect(paintOf("ctx", state, "M")).toEqual({
        fill: "none",
        stroke: mist,
        strokeWidth: 3,
        dash: "9 8",
        linecap: "round",
      });
    }
  });

  it("38.3 layerPaint returns undefined for ember, hatch, fine, ctxfine, curl and lines in in-the-dark and ghost", () => {
    for (const state of ["in-the-dark", "ghost"] as const) {
      for (const role of ["ember", "hatch", "fine", "ctxfine", "curl", "lines"] as const) {
        expect(paintOf(role, state, "M"), `${role} ${state}`).toBeUndefined();
      }
    }
  });

  it("38.2 layerPaint returns undefined for a living role in killed and for a skeleton role in survivor", () => {
    for (const role of [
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
      "ctxfine",
    ] as const) {
      expect(paintOf(role, "killed", "L"), `${role} killed`).toBeUndefined();
    }
    for (const role of ["bone", "boneI", "socket", "twin", "twinfine"] as const) {
      expect(paintOf(role, "survivor", "L"), `${role} survivor`).toBeUndefined();
    }
  });

  it("39.5 the ember layer of the Closed-eye survivor is stroked in bone", () => {
    expect(paintOf("ember", "survivor", "L", true)?.stroke).toBe(bone);
  });

  it("38.7 every colour layerPaint returns is a COLOR_TOKENS value other than amber, or none, or the hatch url", () => {
    const allowed = new Set<string>([
      ink,
      bone,
      mist,
      ember,
      COLOR_TOKENS.verdigris,
      "none",
      `url(#${ID})`,
    ]);
    const roles = [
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
    ] as const;
    for (const state of ["survivor", "killed", "in-the-dark", "ghost"] as const) {
      for (const level of ["L", "M", "S"] as const) {
        for (const role of roles) {
          const paint = paintOf(role, state, level);
          if (paint === undefined) continue;
          expect(allowed.has(paint.fill)).toBe(true);
          expect(allowed.has(paint.stroke)).toBe(true);
          expect(paint.fill).not.toBe(COLOR_TOKENS.amber);
          expect(paint.stroke).not.toBe(COLOR_TOKENS.amber);
        }
      }
    }
  });
});

describe("eyeGeometry and lidPath", () => {
  it("39.2 the geometry of a large eye at L and M: ring with edge stroke and pupil radius round(0.45 r * 2) / 2 at L and 0.5 r at M", () => {
    expect(eyeGeometry([[82, 70, 10]], "L")).toEqual([
      {
        ring: { cx: 82, cy: 70, r: 10, strokeWidth: 2 },
        pupil: { dataKind: "eye", cx: 82, cy: 70, r: 4.5 },
      },
    ]);
    expect(eyeGeometry([[86, 90, 9]], "L")[0]?.pupil.r).toBe(4);
    expect(eyeGeometry([[159, 67, 5.5]], "L")[0]?.pupil.r).toBe(2.5);
    expect(eyeGeometry([[82, 70, 10]], "M")).toEqual([
      {
        ring: { cx: 82, cy: 70, r: 10, strokeWidth: 3 },
        pupil: { dataKind: "eye", cx: 82, cy: 70, r: 5 },
      },
    ]);
    expect(eyeGeometry([[86, 90, 9]], "M")[0]?.pupil.r).toBe(4.5);
  });

  it("39.2 a small eye at M under 8 and at S has a halo of r + 2 at M and r + 3.5 at S and a pupil of r", () => {
    expect(eyeGeometry([[159, 67, 5.5]], "M")).toEqual([
      { halo: { cx: 159, cy: 67, r: 7.5 }, pupil: { dataKind: "eye", cx: 159, cy: 67, r: 5.5 } },
    ]);
    expect(eyeGeometry([[82, 68, 10]], "S")).toEqual([
      { halo: { cx: 82, cy: 68, r: 13.5 }, pupil: { dataKind: "eye", cx: 82, cy: 68, r: 10 } },
    ]);
  });

  it("39.2 the threshold of a ring at M is r equal to 8", () => {
    expect(eyeGeometry([[50, 50, 7.5]], "M")[0]?.ring).toBeUndefined();
    expect(eyeGeometry([[50, 50, 8]], "M")[0]?.ring).toBeDefined();
    expect(eyeGeometry([[50, 50, 8.5]], "M")[0]?.ring).toBeDefined();
  });

  it("39.4 lidPath of the eye (82, 70, 10) is M73 70 Q82 78 91 70, with numbers rounded to 0.1", () => {
    const eye: Eye = [82, 70, 10];
    expect(lidPath(eye)).toBe("M73 70 Q82 78 91 70");
    expect(lidPath([159, 67, 5.5])).toBe("M154.1 67 Q159 71.4 164 67");
  });
});
