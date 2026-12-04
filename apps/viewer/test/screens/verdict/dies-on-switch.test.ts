import { describe, expect, it } from "vitest";
import { diesOnSwitch } from "../../../src/screens/verdict/dies-on-switch.js";
import { mutant } from "./model-fixtures.js";

const ID = "oath-7.4-negative-discount-allowed";

describe("erase-on-switch: the dying mutant", () => {
  it("1.2 a survivor here that is killed in the target run dies on the switch", () => {
    const shown = mutant(ID, { requirement: "7.4", state: "survivor" });
    const target = [mutant("other", { state: "survivor" }), mutant(ID, { state: "killed" })];
    expect(diesOnSwitch(shown, target)).toBe(true);
  });

  it("1.6 a survivor here that still survives in the target run does not die", () => {
    const shown = mutant(ID, { state: "survivor" });
    expect(diesOnSwitch(shown, [mutant(ID, { state: "survivor" })])).toBe(false);
  });

  it("1.6 a survivor here that is absent from the target run does not die", () => {
    const shown = mutant(ID, { state: "survivor" });
    expect(diesOnSwitch(shown, [mutant("other", { state: "killed" })])).toBe(false);
    expect(diesOnSwitch(shown, [])).toBe(false);
  });

  it("1.10 a mutant already killed here does not die again", () => {
    const shown = mutant(ID, { state: "killed" });
    expect(diesOnSwitch(shown, [mutant(ID, { state: "killed" })])).toBe(false);
  });

  it("1.10 a mutant in the dark here is not a survivor and does not die", () => {
    const shown = mutant(ID, { state: "in-the-dark" });
    expect(diesOnSwitch(shown, [mutant(ID, { state: "killed" })])).toBe(false);
  });

  it("1.6 a survivor here that is in the dark or a ghost in the target run does not die", () => {
    const shown = mutant(ID, { state: "survivor" });
    expect(diesOnSwitch(shown, [mutant(ID, { state: "in-the-dark" })])).toBe(false);
    expect(diesOnSwitch(shown, [mutant(ID, { state: "ghost" })])).toBe(false);
  });
});
