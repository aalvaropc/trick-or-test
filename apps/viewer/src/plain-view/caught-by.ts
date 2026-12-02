import type { KillClass } from "trick-or-test/report";

/** "Caught by" visible text (33.6, 33.13): non-empty for the three named classes, "" otherwise. */
export function caughtByText(killClass: KillClass | undefined): string {
  switch (killClass) {
    case "both":
      return "both kinds of test";
    case "properties-only":
      return "property tests only";
    case "examples-only":
      return "example tests only";
    default:
      return "";
  }
}
