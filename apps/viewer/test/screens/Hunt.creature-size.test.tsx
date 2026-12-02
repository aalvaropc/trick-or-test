import { cleanup } from "@testing-library/react";
import type { HistoryRecord } from "trick-or-test/report";
import { afterEach, describe, expect, it } from "vitest";
import { renderHunt, richRun, withHistory, withKilled } from "./hunt-harness.js";

afterEach(cleanup);

const openWithCreatures = () => {
  const model = richRun();
  const record = withKilled(model.history[0] as HistoryRecord, ["m1", "m2", "m3", "m4"]);
  return renderHunt(withHistory(model, [record, ...model.history.slice(1)]));
};

describe("the sizes of the drawings of the History", () => {
  it("31.8 every svg inside .hunt__killed .creature is 48 by 48", () => {
    const { container } = openWithCreatures();
    const drawings = container.querySelectorAll(".hunt__killed .creature svg");
    expect(drawings.length).toBeGreaterThanOrEqual(4);
    for (const svg of drawings) {
      expect(svg.getAttribute("width")).toBe("48");
      expect(svg.getAttribute("height")).toBe("48");
    }
  });

  it("31.8 every Seal of the strip has class seal__drawing and width and height 64", () => {
    const { container } = openWithCreatures();
    const seals = container.querySelectorAll(".hunt__seals svg");
    expect(seals.length).toBeGreaterThanOrEqual(4);
    for (const svg of seals) {
      expect(svg.classList.contains("seal__drawing")).toBe(true);
      expect(svg.getAttribute("width")).toBe("64");
      expect(svg.getAttribute("height")).toBe("64");
    }
  });
});
