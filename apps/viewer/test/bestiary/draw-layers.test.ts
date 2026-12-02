import { describe, expect, it } from "vitest";
import { drawLayers } from "../../src/bestiary/draw-layers.js";
import type { Layer, LivingRole } from "../../src/bestiary/layers.js";

const INK = "#0C0E12";
const BONE = "#E9E2D0";
const EMBER = "#E5484D";

const BODY_D = "M20 100 C20 40 180 40 180 100 L150 180 Q100 150 50 180 Z";
const LIMB_D = "M30 120 L10 190";
const HATCH_D = "M40 100 L160 100 L100 160 Z";
const EMBER_D = "M90 80 A5 5 0 1 0 100 80 A5 5 0 1 0 90 80 Z";

const LIST: readonly Layer<LivingRole>[] = [
  { role: "limb", d: LIMB_D },
  { role: "body", d: BODY_D },
  { role: "hatch", d: HATCH_D },
  {
    role: "eyes",
    eyes: [
      [82, 70, 10],
      [118, 70, 10],
    ],
  },
  { role: "ember", d: EMBER_D },
];

const NO_HATCH: readonly Layer<LivingRole>[] = [
  { role: "body", d: BODY_D },
  { role: "eyes", eyes: [[82, 70, 10]] },
];

const ID = "shade-1-L";

describe("drawLayers", () => {
  it("37.6 the layers are drawn in the order of the list", () => {
    const out = drawLayers(LIST, "survivor", "L", ID, false);
    const kinds = [...out.matchAll(/<(?:path|circle) data-kind="([a-z]+)"/g)].map((m) => m[1]);
    expect(kinds).toEqual(["limb", "body", "hatch", "eye", "eye", "ember"]);
    expect(out.indexOf(LIMB_D)).toBeLessThan(out.indexOf(BODY_D));
    expect(out.indexOf(BODY_D)).toBeLessThan(out.indexOf(HATCH_D));
    expect(out.indexOf(HATCH_D)).toBeLessThan(out.indexOf(EMBER_D));
  });

  it("37.7 each drawn path has data-kind equal to its role", () => {
    const out = drawLayers(LIST, "survivor", "L", ID, false);
    expect(out).toContain(`<path data-kind="limb" d="${LIMB_D}"`);
    expect(out).toContain(`<path data-kind="body" d="${BODY_D}" fill="${INK}" stroke="${BONE}"`);
    expect(out).toContain(`<path data-kind="hatch" d="${HATCH_D}" fill="url(#${ID})"`);
    expect(out).toContain(`<path data-kind="ember" d="${EMBER_D}"`);
  });

  it("37.6 a layer for which layerPaint returns undefined is skipped", () => {
    const out = drawLayers(LIST, "ghost", "M", ID, false);
    expect(out).not.toContain('data-kind="hatch"');
    expect(out).not.toContain('data-kind="ember"');
    expect(out).not.toContain('data-kind="eye"');
    expect(out).toContain(`d="${LIMB_D}"`);
    expect(out).toContain(`d="${BODY_D}"`);
  });

  it("37.6 defs is drawn only when a drawn layer is a hatch layer", () => {
    const withHatch = drawLayers(LIST, "survivor", "L", ID, false);
    expect(withHatch.startsWith(`<defs><pattern id="${ID}"`)).toBe(true);
    expect(withHatch.match(/<defs>/g)).toHaveLength(1);
    expect(drawLayers(NO_HATCH, "survivor", "L", ID, false)).not.toContain("<defs>");
    expect(drawLayers(LIST, "killed", "L", ID, false)).not.toContain("<defs>");
    expect(drawLayers(LIST, "in-the-dark", "M", ID, false)).not.toContain("<defs>");
  });

  it("37.6 no defs at level S, and a hatch layer at S draws nothing", () => {
    const out = drawLayers(LIST, "survivor", "S", "shade-1-S", false);
    expect(out).not.toContain("<defs>");
    expect(out).not.toContain("<pattern");
    expect(out).not.toContain('data-kind="hatch"');
    expect(out).not.toContain(HATCH_D);
  });

  it("39.2 a large eye is a ring with no data-kind followed by a pupil with data-kind eye as its first attribute and fill after it", () => {
    const out = drawLayers(NO_HATCH, "survivor", "L", ID, false);
    const ring = `<circle cx="82" cy="70" r="10" fill="${INK}" stroke="${EMBER}" stroke-width="2"/>`;
    const pupil = `<circle data-kind="eye" fill="${EMBER}" cx="82" cy="70" r="4.5"/>`;
    expect(out).toContain(ring + pupil);
    expect(out.match(/<circle data-kind="eye"[^>]*fill="#E5484D"/g)).toHaveLength(1);
  });

  it("39.2 a small eye is a halo with no data-kind followed by a pupil", () => {
    const out = drawLayers(
      [{ role: "eyes", eyes: [[70, 100, 9]] }],
      "survivor",
      "S",
      "shade-1-S",
      false,
    );
    const halo = `<circle cx="70" cy="100" r="12.5" fill="${INK}"/>`;
    const pupil = `<circle data-kind="eye" fill="${EMBER}" cx="70" cy="100" r="9"/>`;
    expect(out).toBe(halo + pupil);
  });

  it("39.4 with the Closed-eye option each eye is one path with data-kind eye and no circle, ring or halo", () => {
    const out = drawLayers(LIST, "survivor", "L", ID, true);
    expect(out).not.toContain("<circle");
    const lids = out.match(/<path data-kind="eye"[^>]*>/g) ?? [];
    expect(lids).toHaveLength(2);
    expect(lids[0]).toBe(
      `<path data-kind="eye" d="M73 70 Q82 78 91 70" fill="none" stroke="${BONE}" stroke-width="2.6" stroke-linecap="round"/>`,
    );
    expect(lids[1]).toContain('d="M109 70 Q118 78 127 70"');
  });

  it("39.5 with the Closed-eye option the ember layer is drawn with the bone stroke", () => {
    const out = drawLayers(LIST, "survivor", "L", ID, true);
    expect(out).toContain(`<path data-kind="ember" d="${EMBER_D}" fill="none" stroke="${BONE}"`);
    expect(out).not.toContain(EMBER);
  });

  it("39.6 the option has no effect in a state other than survivor", () => {
    for (const state of ["killed", "in-the-dark", "ghost"] as const) {
      expect(drawLayers(LIST, state, "M", ID, true)).toBe(drawLayers(LIST, state, "M", ID, false));
    }
  });

  it("39.7 no element with data-kind eye outside survivor", () => {
    for (const state of ["killed", "in-the-dark", "ghost"] as const) {
      for (const closed of [false, true]) {
        expect(drawLayers(LIST, state, "M", ID, closed)).not.toContain('data-kind="eye"');
      }
    }
  });

  it("40.1 every d holds only the commands M, L, C, Q, A and Z", () => {
    const outputs = [
      drawLayers(LIST, "survivor", "L", ID, false),
      drawLayers(LIST, "survivor", "L", ID, true),
      drawLayers(LIST, "ghost", "M", ID, false),
    ];
    for (const out of outputs) {
      const ds = [...out.matchAll(/ d="([^"]*)"/g)].map((m) => m[1] ?? "");
      expect(ds.length).toBeGreaterThan(0);
      for (const d of ds) {
        const letters = d.match(/[A-Za-z]/g) ?? [];
        expect(letters.every((c) => "MLCQAZ".includes(c))).toBe(true);
      }
    }
  });
});
