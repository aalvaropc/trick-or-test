import { expect, test } from "@playwright/test";
import type { Species } from "trick-or-test/report";
import { creature } from "../src/bestiary/creature.js";
import { SPECIES_DRAWINGS } from "../src/bestiary/species-drawings.js";
import { withSize } from "../src/bestiary/with-size.js";

const MUTANT = {
  file: "src/cart.ts",
  location: { start: { line: 12 } },
  original: "a && b",
  replacement: "a || b",
} as const;

test("41.5 the Closed-eye survivor of each Species with data at 320 px has one lid for each eye, none empty and none outside the box", async ({
  page,
}) => {
  const species = Object.keys(SPECIES_DRAWINGS) as Species[];
  expect(species.length).toBeGreaterThanOrEqual(3);
  for (const name of species) {
    const layer = SPECIES_DRAWINGS[name]?.live.L.find((l) => l.role === "eyes");
    const eyes = layer !== undefined && "eyes" in layer ? layer.eyes.length : 0;
    expect(eyes, name).toBeGreaterThan(0);
    const svg = withSize(
      creature(name, "seed", "survivor", MUTANT, 320, { closedEyeSurvivor: true }),
      320,
    );
    await page.setContent(`<!doctype html><html><body style="margin:0">${svg}</body></html>`);
    const boxes = await page.evaluate(() =>
      Array.from(document.querySelectorAll('path[data-kind="eye"]')).map((el) => {
        const b = (el as unknown as SVGGraphicsElement).getBBox();
        return { x: b.x, y: b.y, width: b.width, height: b.height };
      }),
    );
    expect(boxes, name).toHaveLength(eyes);
    for (const b of boxes) {
      expect(b.width > 0 || b.height > 0, `${name} empty lid`).toBe(true);
      expect(b.x, name).toBeGreaterThanOrEqual(0);
      expect(b.y, name).toBeGreaterThanOrEqual(0);
      expect(b.x + b.width, name).toBeLessThanOrEqual(200);
      expect(b.y + b.height, name).toBeLessThanOrEqual(200);
    }
  }
});
