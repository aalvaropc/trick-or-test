import type { Mutant } from "../../loader/run-model.js";

/**
 * erase-on-switch 1.2: true when the mutant is a survivor in the shown Run and the Mutant with
 * the same id is killed in the target Run. Pure and total.
 */
export const diesOnSwitch = (mutant: Mutant, target: readonly Mutant[]): boolean =>
  mutant.state === "survivor" &&
  target.some((other) => other.id === mutant.id && other.state === "killed");
