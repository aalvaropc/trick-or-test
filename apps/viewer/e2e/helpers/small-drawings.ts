import type { Page } from "@playwright/test";
import type { Species } from "trick-or-test/report";
import { creature } from "../../src/bestiary/creature.js";
import type { CreatureState } from "../../src/bestiary/state.js";
import { withSize } from "../../src/bestiary/with-size.js";

export const STATES: readonly CreatureState[] = ["survivor", "killed", "in-the-dark", "ghost"];

const MUTANT = {
  file: "src/cart.ts",
  location: { start: { line: 12 } },
  original: "a && b",
  replacement: "a || b",
} as const;

export interface Measure {
  readonly state: CreatureState;
  readonly size: number;
  /** Shapes (path, circle) whose `getBBox` has a width or a height above zero. */
  readonly drawn: number;
  /** Boxes of every `path` and `circle` that lie outside 0 to 200. */
  readonly outside: readonly string[];
}

interface Measured {
  drawn: number;
  outside: string[];
}

/** Draws the four states of a Species at one size in a page and measures each `svg`. */
export async function measureSmallDrawings(
  page: Page,
  species: Species,
  size: number,
): Promise<readonly Measure[]> {
  const markup = STATES.map(
    (state) =>
      `<div data-state="${state}">${withSize(creature(species, `seed-${state}`, state, MUTANT, size), size)}</div>`,
  ).join("");
  await page.setContent(`<!doctype html><html><body style="margin:0">${markup}</body></html>`);
  const results: Measured[] = await page.evaluate(() =>
    Array.from(document.querySelectorAll("div[data-state]")).map((div) => {
      let drawn = 0;
      const outside: string[] = [];
      for (const el of Array.from(div.querySelectorAll("path, circle"))) {
        const box = (el as unknown as SVGGraphicsElement).getBBox();
        if (box.width > 0 || box.height > 0) drawn += 1;
        if (box.x < 0 || box.y < 0 || box.x + box.width > 200 || box.y + box.height > 200) {
          outside.push(`${el.localName} ${box.x} ${box.y} ${box.width} ${box.height}`);
        }
      }
      return { drawn, outside };
    }),
  );
  return STATES.map((state, i) => ({
    state,
    size,
    drawn: results[i]?.drawn ?? 0,
    outside: results[i]?.outside ?? [],
  }));
}
