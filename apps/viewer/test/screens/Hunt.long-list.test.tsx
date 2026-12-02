import { cleanup } from "@testing-library/react";
import type { HistoryRecord } from "trick-or-test/report";
import { afterEach, describe, expect, it } from "vitest";
import { renderHunt, richRun, withHistory, withKilled } from "./hunt-harness.js";

afterEach(cleanup);

/** Unknown ids first and a real stray (m1) last, so that the order has to change. */
const idsOf = (n: number): string[] => [
  ...Array.from({ length: n - 1 }, (_, i) => `gone-${i + 1}`),
  "m1",
];

const drawnIds = (root: ParentNode): string[] =>
  [...root.querySelectorAll("ul.hunt__killed > li")].map((li) => {
    const href = li.querySelector("a")?.getAttribute("href");
    return href === null || href === undefined
      ? (li.querySelector("code")?.textContent ?? "")
      : href.slice("#/mutant/".length);
  });

const open = (n: number) => {
  const model = richRun();
  const record = withKilled(model.history[0] as HistoryRecord, idsOf(n));
  return renderHunt(withHistory(model, [record]));
};

describe("a long Newly caught list", () => {
  it("31.9 a list of 13 ids is inside one closed details whose summary is the Newly caught sentence", () => {
    const { container } = open(13);
    const details = container.querySelectorAll("details");
    expect(details).toHaveLength(1);
    expect(details[0]?.open).toBe(false);
    expect(details[0]?.querySelector("summary")?.textContent).toBe("13 caught in this first run");
    expect(details[0]?.querySelector("ul.hunt__killed")).not.toBeNull();
    expect(container.querySelector("p.hunt__newly-caught")).toBeNull();
  });

  it("31.9 the ids inside follow the order of orderKilledList", () => {
    const { container } = open(13);
    const ids = drawnIds(container);
    expect(ids[0]).toBe("m1");
    expect(ids.slice(1)).toEqual(idsOf(13).slice(0, 12));
  });

  it("31.9 a list of 12 ids is drawn with no details and in the order of orderKilledList", () => {
    const { container } = open(12);
    expect(container.querySelector("details")).toBeNull();
    expect(container.querySelector("p.hunt__newly-caught")?.textContent).toBe(
      "12 caught in this first run",
    );
    expect(drawnIds(container)[0]).toBe("m1");
  });

  it("31.9 a list that is not a Long list is reordered as a Long list is", () => {
    const short = drawnIds(open(3).container);
    cleanup();
    const long = drawnIds(open(13).container);
    expect(short).toEqual(["m1", "gone-1", "gone-2"]);
    expect(long.slice(0, 3)).toEqual(["m1", "gone-1", "gone-2"]);
  });

  it("31.9 the summary is reachable with the keyboard", () => {
    const { container } = open(13);
    const summary = container.querySelector("summary") as HTMLElement;
    expect(summary.tabIndex).not.toBe(-1);
    expect(summary.closest("details")?.hasAttribute("hidden")).toBe(false);
  });
});
