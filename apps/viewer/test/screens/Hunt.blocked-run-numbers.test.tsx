import { cleanup } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { renderHunt, richRun } from "./hunt-harness.js";

afterEach(cleanup);

const BLOCKED = [
  { time: "2026-01-01T12:00:00.000Z", file: "test/cart.test.ts" },
  { time: "2026-01-02T12:00:00.000Z", file: "src/cart.ts" },
];

describe("the Blocked rows of the History", () => {
  it("31.10 a blocked row is not counted in Run N", () => {
    const { container } = renderHunt(richRun(), BLOCKED);
    const items = [...container.querySelectorAll("ol.hunt__timeline > li")];
    expect(items).toHaveLength(6);
    const labels = items
      .filter((li) => li.classList.contains("hunt__entry"))
      .map((li) => li.querySelector(".hunt__run-column p")?.textContent);
    expect(labels).toEqual(["Run 1", "Run 2", "Run 3", "Run 4"]);
    expect(items[1]?.classList.contains("hunt__blocked")).toBe(true);
  });

  it("31.10 with no lockLog no blocked row and no text that mentions a block or a lock is drawn", () => {
    const { container } = renderHunt(richRun());
    expect(container.querySelector(".hunt__blocked")).toBeNull();
    const words = (container.textContent ?? "").toLowerCase();
    expect(words).not.toMatch(/block|lock/);
  });

  it("31.10 the blocked row keeps time, strong blocked and code, and has no svg", () => {
    const { container } = renderHunt(richRun(), BLOCKED);
    const row = container.querySelector("li.hunt__blocked") as HTMLElement;
    expect(row.querySelector("time")?.textContent).toBe("2026-01-01T12:00:00.000Z");
    expect(row.querySelector("strong")?.textContent).toBe("blocked");
    expect(row.querySelector("code")?.textContent).toBe("test/cart.test.ts");
    expect(row.querySelector("svg")).toBeNull();
  });
});
