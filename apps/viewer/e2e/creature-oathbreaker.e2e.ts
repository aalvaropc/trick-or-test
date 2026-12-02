import { expect, test } from "@playwright/test";
import { measureSmallDrawings } from "./helpers/small-drawings.js";

test("41.5 the four states of the Oathbreaker at 48 px and at 96 px are not empty and inside the box", async ({
  page,
}) => {
  for (const size of [48, 96]) {
    const measures = await measureSmallDrawings(page, "Oathbreaker", size);
    expect(measures).toHaveLength(4);
    for (const measure of measures) {
      expect(measure.drawn, `${measure.state} at ${size}`).toBeGreaterThan(0);
      expect(measure.outside, `${measure.state} at ${size}`).toEqual([]);
    }
  }
});

test("38.8 the plate at 320 px in the four states is not empty and inside the box", async ({
  page,
}) => {
  const measures = await measureSmallDrawings(page, "Oathbreaker", 320);
  expect(measures).toHaveLength(4);
  for (const measure of measures) {
    expect(measure.drawn, `${measure.state} at 320`).toBeGreaterThan(0);
    expect(measure.outside, `${measure.state} at 320`).toEqual([]);
  }
});
