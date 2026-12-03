import type { Route } from "../router/routes.js";
import type { ScreenId } from "./ScreenFrame.js";

/** The Screen group a route belongs to. The demo address draws the Landing. */
export const screenOfRoute = (route: Route): ScreenId => {
  switch (route.kind) {
    case "landing":
    case "demo":
      return "landing";
    case "specimen":
      return "specimen";
    case "verdict":
      return "verdict";
    case "hunt":
      return "hunt";
    case "plain":
      return "plain";
    case "bestiary":
      return "bestiary";
  }
};
