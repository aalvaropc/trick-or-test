import { describe, expect, it } from "vitest";
import type { SealEntry } from "../../../src/bestiary/coverage.js";
import { buildPlateView } from "../../../src/screens/specimen/autopsy-plate.js";

const guarded: SealEntry = { criterion: "4.3", status: "guarded" };

describe("buildPlateView", () => {
  it("23.2 the caption reads <Species> · <State label> and writes in the dark as no test runs this code", () => {
    expect(buildPlateView("Borderling", "survivor", undefined, undefined, undefined).caption).toBe(
      "Borderling · survived",
    );
    expect(buildPlateView("Hollow", "killed", undefined, 1, undefined).caption).toBe(
      "Hollow · killed",
    );
    expect(buildPlateView("Hollow", "in-the-dark", undefined, 0, undefined).caption).toBe(
      "Hollow · no test runs this code",
    );
    expect(buildPlateView("Miscount", "ghost", undefined, undefined, undefined).caption).toBe(
      "Miscount · ghost, not counted",
    );
  });

  it("23.3 guarded and unguarded read <id> guarded and <id> unguarded", () => {
    expect(buildPlateView("Oathbreaker", "killed", guarded, 1, 5).seal).toEqual({
      kind: "closed",
      text: "4.3 guarded",
    });
    const unguarded: SealEntry = { criterion: "4.4", status: "unguarded", survivors: [] };
    expect(buildPlateView("Oathbreaker", "survivor", unguarded, 0, 5).seal).toEqual({
      kind: "cracked",
      text: "4.4 unguarded",
    });
  });

  it("23.3 skipped, unattacked and unrecognised read their label alone", () => {
    const skipped: SealEntry = { criterion: "1.1", status: "skipped", reason: "r" };
    const unattacked: SealEntry = { criterion: "1.2", status: "unattacked" };
    const unrecognised: SealEntry = { criterion: "1.3", status: "unrecognised", rawStatus: "x" };
    expect(buildPlateView("Oathbreaker", "killed", skipped, 1, 5).seal).toEqual({
      kind: "skipped",
      text: "set aside",
    });
    expect(buildPlateView("Oathbreaker", "killed", unattacked, 1, 5).seal).toEqual({
      kind: "empty",
      text: "no bug planted",
    });
    expect(buildPlateView("Oathbreaker", "killed", unrecognised, 1, 5).seal).toEqual({
      kind: "unrecognised",
      text: "unrecognised status",
    });
  });

  it("23.3 a promise with a surviving planted bug is never guarded", () => {
    const unguarded: SealEntry = { criterion: "4.3", status: "unguarded", survivors: [] };
    const seal = buildPlateView("Oathbreaker", "survivor", unguarded, 0, 5).seal;
    expect(seal?.kind).toBe("cracked");
    expect(seal?.text).not.toBe("4.3 guarded");
  });

  it("23.3 an other bug has no Seal", () => {
    expect(buildPlateView("Borderling", "survivor", undefined, 0, 5).seal).toBeUndefined();
  });

  it("23.4 K of N tests failed only with baselineTests and a survivor, killed or in-the-dark state", () => {
    expect(buildPlateView("Hollow", "survivor", undefined, 0, 5).failedCount?.text).toBe(
      "0 of 5 tests failed",
    );
    expect(buildPlateView("Hollow", "killed", undefined, 2, 5).failedCount?.text).toBe(
      "2 of 5 tests failed",
    );
    expect(buildPlateView("Hollow", "in-the-dark", undefined, 0, 5).failedCount?.text).toBe(
      "0 of 5 tests failed",
    );
    expect(buildPlateView("Hollow", "killed", undefined, 2, undefined).failedCount).toBeUndefined();
    expect(buildPlateView("Hollow", "ghost", undefined, 0, 5).failedCount).toBeUndefined();
    expect(buildPlateView("Hollow", "not-counted", undefined, 0, 5).failedCount).toBeUndefined();
  });

  it("23.4 K and N are base-10 integers with no separator", () => {
    const view = buildPlateView("Hollow", "killed", undefined, 1234, 56789);
    expect(view.failedCount).toEqual({ text: "1234 of 56789 tests failed", k: 1234, n: 56789 });
  });

  it("23.1 a not-counted bug has no creature and no frame", () => {
    expect(buildPlateView("Hollow", "not-counted", undefined, 0, 5).drawsCreature).toBe(false);
    expect(buildPlateView("Hollow", "ghost", undefined, 0, 5).drawsCreature).toBe(true);
    expect(buildPlateView("Hollow", "survivor", undefined, 0, 5).drawsCreature).toBe(true);
  });
});
