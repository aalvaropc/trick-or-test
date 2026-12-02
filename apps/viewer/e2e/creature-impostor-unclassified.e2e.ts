import { expect, test } from "@playwright/test";
import { measureSmallDrawings } from "./helpers/small-drawings.js";

test("41.5 the four states of the two Species at 48 px and at 96 px are not empty and inside the box", async ({
  page,
}) => {
  for (const species of ["Impostor", "Unclassified"] as const) {
    for (const size of [48, 96]) {
      const measures = await measureSmallDrawings(page, species, size);
      expect(measures).toHaveLength(4);
      for (const measure of measures) {
        expect(measure.drawn, `${species} ${measure.state} at ${size}`).toBeGreaterThan(0);
        expect(measure.outside, `${species} ${measure.state} at ${size}`).toEqual([]);
      }
    }
  }
});
