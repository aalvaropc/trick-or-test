import { describe, expect, it } from "vitest";
import type { PlainRow } from "../../src/plain-view/columns.js";
import { sortRows } from "../../src/plain-view/sort.js";
import { INITIAL_SORT } from "../../src/plain-view/sort-state.js";

const row = (mutantId: string, stateLabel: string): PlainRow => ({
  mutantId,
  species: "Borderling",
  stateLabel,
  status: "Killed",
  requirement: undefined,
  file: "src/a.ts",
  line: 1,
  killClass: undefined,
});

describe("INITIAL_SORT", () => {
  it("33.8 the opening sort is the column state in the direction descending", () => {
    expect(INITIAL_SORT).toEqual({ column: "state", direction: "descending" });
  });

  it("33.8 sortRows with the opening sort puts survived first, then not counted, then no test runs this code, then the killed rows, then ghost, not counted", () => {
    const rows = [
      row("a", "ghost, not counted"),
      row("b", "killed by t1"),
      row("c", "no test runs this code"),
      row("d", "survived"),
      row("e", "not counted"),
      row("f", "killed by t2"),
    ];
    const sorted = sortRows(rows, INITIAL_SORT.column, INITIAL_SORT.direction);
    expect(sorted.map((r) => r.stateLabel)).toEqual([
      "survived",
      "not counted",
      "no test runs this code",
      "killed by t2",
      "killed by t1",
      "ghost, not counted",
    ]);
  });
});
