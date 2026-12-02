import type { Step } from "../landing-text.js";

/** Which forward event a change of Step is: the Wake, the Decay, or neither (52.1, 52.2, 52.4). */
export const plateChange = (from: Step, to: Step): "wake" | "decay" | "none" => {
  if (from === "broken" && to === "unnoticed") return "wake";
  if (from === "unnoticed" && to === "caught") return "decay";
  return "none";
};
