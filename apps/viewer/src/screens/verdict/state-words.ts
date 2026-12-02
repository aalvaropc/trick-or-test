import type { CreatureState } from "../../bestiary/state.js";

/**
 * The state words of `CreatureLink`, copied here so the pure functions of the Verdict need no
 * `react` import. `state-words.test.ts` checks them against the text `CreatureLink` draws.
 */
export const STATE_WORDS: Readonly<Record<CreatureState, string>> = {
  survivor: "survived",
  killed: "killed",
  "in-the-dark": "no test runs this code",
  ghost: "ghost, not counted",
};
