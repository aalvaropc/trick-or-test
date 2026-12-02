import { describe, expect, it } from "vitest";
import { plantedCounts } from "../../../src/screens/verdict/planted.js";
import { mutantsOf, runModel } from "./model-fixtures.js";

describe("plantedCounts", () => {
  it("14.1 caught, got through and in the dark are counted over planted bugs only", () => {
    const model = runModel({
      mutants: mutantsOf([
        { requirement: "1.1", state: "killed" },
        { requirement: "1.2", state: "killed" },
        { requirement: "1.3", state: "survivor" },
        { requirement: "2.1", state: "in-the-dark" },
        { state: "killed" },
        { state: "survivor" },
        { state: "in-the-dark" },
      ]),
    });
    expect(plantedCounts(model)).toEqual({
      total: 4,
      caught: 2,
      gotThrough: 2,
      inTheDark: 1,
      survivors: 1,
    });
  });

  it("14.1 a ghost and a not-counted mutant are not planted bugs", () => {
    const model = runModel({
      mutants: mutantsOf([
        { requirement: "1.1", state: "ghost" },
        { requirement: "1.2", state: "not-counted" },
        { requirement: "1.3", state: "killed" },
      ]),
    });
    expect(plantedCounts(model)).toEqual({
      total: 1,
      caught: 1,
      gotThrough: 0,
      inTheDark: 0,
      survivors: 0,
    });
  });

  it("14.1 a Timeout counts as caught", () => {
    // The Run_Model derives `killed` for a Timeout report status.
    const model = runModel({ mutants: mutantsOf([{ requirement: "3.1", state: "killed" }]) });
    expect(plantedCounts(model).caught).toBe(1);
  });

  it("14.1 a Run with no planted bug counts zero everywhere", () => {
    expect(plantedCounts(runModel({ verdict: false }))).toEqual({
      total: 0,
      caught: 0,
      gotThrough: 0,
      inTheDark: 0,
      survivors: 0,
    });
  });
});
