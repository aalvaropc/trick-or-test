import { expect, test } from "@playwright/test";
import type { Species } from "trick-or-test/report";
import { measureSmallDrawings } from "./helpers/small-drawings.js";

const SPECIES: readonly Species[] = [
  "Borderling",
  "Miscount",
  "Two-Face",
  "Hollow",
  "Impostor",
  "Oathbreaker",
  "Unclassified",
];

test("41.5 the 28 small drawings (seven Species by four states) at 48 px are none empty, each with at least one shape of non-zero area", async ({
  page,
}) => {
  let count = 0;
  for (const species of SPECIES) {
    const measures = await measureSmallDrawings(page, species, 48);
    expect(measures).toHaveLength(4);
    for (const measure of measures) {
      count += 1;
      expect(measure.drawn, `${species} ${measure.state} at 48`).toBeGreaterThan(0);
    }
  }
  expect(count).toBe(28);
});

test("41.5 none of the 28 overflows, the box of every shape inside the box of its svg", async ({
  page,
}) => {
  for (const species of SPECIES) {
    const measures = await measureSmallDrawings(page, species, 48);
    for (const measure of measures) {
      expect(measure.outside, `${species} ${measure.state} at 48`).toEqual([]);
    }
  }
});
