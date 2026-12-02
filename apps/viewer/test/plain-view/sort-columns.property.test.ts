// Feature: bestiary-story, Property 39: Sorting the Plain_Table preserves its rows and follows the stated key

import * as fc from "fast-check";
import {
  type CriterionId,
  killClassSchema,
  reportStatusSchema,
  speciesSchema,
} from "trick-or-test/report";
import { describe, expect, it } from "vitest";
import { COLUMNS, type ColumnId, type PlainRow } from "../../src/plain-view/columns.js";
import { sortRows } from "../../src/plain-view/sort.js";

const rowArb: fc.Arbitrary<PlainRow> = fc.record({
  // A small pool makes ties and duplicate ids likely.
  mutantId: fc.constantFrom("a", "b", "c", "d"),
  species: fc.constantFrom(...speciesSchema.options),
  stateLabel: fc.constantFrom(
    "survived",
    "killed by t1",
    "killed by t2",
    "no test runs this code",
    "ghost, not counted",
    "not counted",
  ),
  status: fc.constantFrom(...reportStatusSchema.options),
  requirement: fc.option(fc.constantFrom("1.1", "4.3") as fc.Arbitrary<CriterionId>, {
    nil: undefined,
  }),
  file: fc.constantFrom("src/a.ts", "src/b.ts", "test/c.ts"),
  line: fc.constantFrom(1, 2, 10),
  killClass: fc.option(fc.constantFrom(...killClassSchema.options), { nil: undefined }),
});

const sortedColumns: ColumnId[] = ["species", "state", "file", "killClass"];

describe("sortRows on the Plain_Table columns", () => {
  it("33.7 33.13 sorting keeps the rows and follows the column, then id ascending, then input order", () => {
    fc.assert(
      fc.property(
        fc.array(rowArb, { maxLength: 25 }),
        fc.constantFrom(...sortedColumns),
        fc.constantFrom("ascending" as const, "descending" as const),
        (rows, columnId, direction) => {
          const column = COLUMNS.find((c) => c.id === columnId);
          if (column === undefined) throw new Error(`no column ${columnId}`);
          const sign = direction === "ascending" ? 1 : -1;
          const sorted = sortRows(rows, columnId, direction);

          const key = (r: PlainRow): string => JSON.stringify(r);
          expect(sorted.map(key).sort()).toEqual(rows.map(key).sort());

          for (let i = 1; i < sorted.length; i += 1) {
            const x = sorted[i - 1] as PlainRow;
            const y = sorted[i] as PlainRow;
            const primary = sign * column.compare(x, y);
            expect(primary).toBeLessThanOrEqual(0);
            if (primary !== 0) continue;
            expect(x.mutantId <= y.mutantId).toBe(true);
            if (x.mutantId === y.mutantId) {
              expect(rows.indexOf(x)).toBeLessThan(rows.indexOf(y));
            }
          }
        },
      ),
    );
  });
});
