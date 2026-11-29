import { describe, expect, it } from "vitest";
import type { PlainRow } from "../../src/plain-view/columns.js";
import { stateCellView } from "../../src/plain-view/state-cell.js";

const row = (stateLabel: string): PlainRow => ({
  mutantId: "m1",
  species: "Borderling",
  stateLabel,
  status: "Killed",
  requirement: undefined,
  file: "src/a.ts",
  line: 3,
  killClass: undefined,
});

describe("15.9 stateCellView", () => {
  it("15.9 a killed Mutant with three names gives killed by 3 tests", () => {
    const view = stateCellView(row("killed by a, b, c"), ["a", "b", "c"]);
    expect(view).toEqual({
      kind: "killed-count",
      text: "killed by 3 tests",
      names: ["a", "b", "c"],
    });
  });

  it("15.9 a killed Mutant with one name gives killed by 1 test", () => {
    const view = stateCellView(row("killed by a"), ["a"]);
    expect(view).toEqual({ kind: "killed-count", text: "killed by 1 test", names: ["a"] });
  });

  it("15.9 a killed Mutant with no name gives just killed", () => {
    expect(stateCellView(row("killed"), [])).toEqual({ kind: "plain", text: "killed" });
    expect(stateCellView(row("killed"), undefined)).toEqual({ kind: "plain", text: "killed" });
  });

  it("15.9 the other states keep their label", () => {
    for (const label of [
      "survived",
      "no test runs this code",
      "ghost, not counted",
      "not counted",
    ]) {
      expect(stateCellView(row(label), [])).toEqual({ kind: "plain", text: label });
    }
  });

  it("15.9 a state other than killed stays plain even when names are given", () => {
    expect(stateCellView(row("survived"), ["a"])).toEqual({ kind: "plain", text: "survived" });
  });
});
