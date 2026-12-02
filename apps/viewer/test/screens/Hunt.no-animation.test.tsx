import { cleanup } from "@testing-library/react";
import type { HistoryRecord } from "trick-or-test/report";
import { afterEach, describe, expect, it } from "vitest";
import { renderHunt, richRun, withHistory, withKilled } from "./hunt-harness.js";

afterEach(cleanup);

describe("the History carries no animation", () => {
  it("32.11 no element of the screen has an animation class or an inline transition or animation", () => {
    const model = richRun();
    const killed = withKilled(model.history[0] as HistoryRecord, ["m1", "m2"]);
    const { container } = renderHunt(withHistory(model, [killed, ...model.history.slice(1)]), [
      { time: "2026-01-01T12:00:00.000Z", file: "src/cart.ts" },
    ]);
    for (const el of container.querySelectorAll("*")) {
      const classes = el.getAttribute("class") ?? "";
      expect(classes).not.toMatch(/anim|transition/i);
      const style = el.getAttribute("style") ?? "";
      expect(style).not.toMatch(/animation|transition/i);
    }
    expect(container.querySelectorAll("[class*='anim']")).toHaveLength(0);
  });
});
