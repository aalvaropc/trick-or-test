import { cleanup } from "@testing-library/react";
import type { HistoryRecord } from "trick-or-test/report";
import { afterEach, describe, expect, it } from "vitest";
import { buildTimeline } from "../../src/hunt/timeline.js";
import { renderHunt, richRun, withHistory, withKilled } from "./hunt-harness.js";

afterEach(cleanup);

/** The ids drawn in the Newly caught lists: a link names its id in its href, text is a code. */
const newlyCaughtIds = (container: HTMLElement): string[] =>
  [...container.querySelectorAll("ul.hunt__killed > li")].map((li) => {
    const href = li.querySelector("a")?.getAttribute("href");
    return href === null || href === undefined
      ? (li.querySelector("code")?.textContent ?? "")
      : decodeURIComponent(href.slice("#/mutant/".length));
  });

const rows = (container: HTMLElement): HTMLElement[] => [
  ...container.querySelectorAll<HTMLElement>("ol.hunt__timeline > li.hunt__entry"),
];

const text = (el: Element | null | undefined): string =>
  (el?.textContent ?? "").replace(/\s+/g, " ").trim();

describe("the rows of the History", () => {
  it("31.2 the Run column holds three paragraphs: Run N, time.hunt__time with the file's exact text and dateTime, and the word commit then code.hunt__commit with 7 characters and the full value as title", () => {
    const model = richRun();
    const long = {
      ...(model.history[1] as HistoryRecord),
      gitCommit: "bbb2222abcdef0123456789",
    } as HistoryRecord;
    const { container } = renderHunt(withHistory(model, [model.history[0] as HistoryRecord, long]));
    const second = rows(container)[1] as HTMLElement;
    const paragraphs = second.querySelectorAll(".hunt__run-column > p");
    expect(paragraphs).toHaveLength(3);
    expect(text(paragraphs[0])).toBe("Run 2");
    const time = paragraphs[1]?.querySelector("time.hunt__time");
    expect(time?.textContent).toBe("2026-01-02T00:00:00.000Z");
    expect(time?.getAttribute("datetime")).toBe("2026-01-02T00:00:00.000Z");
    expect(text(paragraphs[1])).toBe("2026-01-02T00:00:00.000Z");
    expect(text(paragraphs[2])).toBe("commit bbb2222");
    const code = paragraphs[2]?.querySelector("code.hunt__commit");
    expect(code?.textContent).toBe("bbb2222");
    expect(code?.getAttribute("title")).toBe("bbb2222abcdef0123456789");
  });

  it("31.2 a commit shorter than 7 characters is shown whole", () => {
    const model = richRun();
    const short = { ...(model.history[0] as HistoryRecord), gitCommit: "ab12" } as HistoryRecord;
    const { container } = renderHunt(withHistory(model, [short]));
    const code = container.querySelector("code.hunt__commit");
    expect(code?.textContent).toBe("ab12");
    expect(code?.getAttribute("title")).toBe("ab12");
  });

  it("31.3 the Seal strip is aria-hidden, grouped by requirement, one Seal per entry with class seal__drawing, with the requirement number under each group", () => {
    const { container } = renderHunt(richRun());
    const strip = rows(container)[0]?.querySelector(".hunt__seals") as HTMLElement;
    expect(strip.getAttribute("aria-hidden")).toBe("true");
    const groups = strip.querySelectorAll(".hunt__seal-group");
    expect([...groups].map((g) => text(g.querySelector("p.hunt__seal-number")))).toEqual([
      "1",
      "2",
      "3",
    ]);
    expect([...groups].map((g) => g.querySelectorAll("svg.seal__drawing").length)).toEqual([
      2, 1, 1,
    ]);
    const last = rows(container)[3]?.querySelector(".hunt__seal-group") as HTMLElement;
    expect(last.querySelectorAll("svg.seal__drawing")).toHaveLength(2);
  });

  it("31.3 a Record with no coverageByCriterion draws no strip", () => {
    const model = richRun();
    const bare = { ...(model.history[0] as HistoryRecord) } as Record<string, unknown>;
    bare.coverageByCriterion = undefined;
    const { container } = renderHunt(withHistory(model, [bare as unknown as HistoryRecord]));
    expect(container.querySelector(".hunt__seals")).toBeNull();
  });

  it("31.4 the Coverage line with the unguarded part in its own element", () => {
    const { container } = renderHunt(richRun());
    const lines = rows(container).map((row) => row.querySelector("p.hunt__coverage"));
    expect(text(lines[0])).toBe("2 unguarded: 1.1, 1.2 · 1 set aside · 1 no bug planted");
    expect(text(lines[0]?.querySelector("span.hunt__unguarded"))).toBe("2 unguarded: 1.1, 1.2");
    expect(text(lines[2])).toBe("1 guarded · 1 unguarded: 1.2 · 1 set aside · 1 no bug planted");
    expect(text(lines[3])).toBe("2 guarded · 1 set aside · 1 no bug planted");
    expect(lines[3]?.querySelector(".hunt__unguarded")).toBeNull();
  });

  it("31.5 the Result line is p.hunt__survivors reading C caught · G got through · planted bugs and strays, with G alone in span.hunt__survivors-count", () => {
    const { container } = renderHunt(richRun());
    const result = rows(container).map((row) => row.querySelector("p.hunt__survivors"));
    expect(text(result[0])).toBe("0 caught · 2 got through · planted bugs and strays");
    expect(text(result[3])).toBe("2 caught · 0 got through · planted bugs and strays");
    expect(result[0]?.querySelector("span.hunt__survivors-count")?.textContent).toBe("2");
    expect(container.querySelector(".hunt__result")).toBeNull();
  });

  it("31.5 the label survivors after this run is gone", () => {
    const { container } = renderHunt(richRun());
    expect(text(container)).not.toContain("survivors after this run");
  });

  it("31.6 and 31.7 the Newly caught and Newly guarded sentences, each in its own p", () => {
    const { container } = renderHunt(richRun());
    const all = rows(container);
    expect(all.map((row) => text(row.querySelector("p.hunt__newly-caught")))).toEqual([
      "",
      "Since run 1: 1 bug newly caught.",
      "Since run 2: no bug newly caught.",
      "Since run 3: 1 bug newly caught.",
    ]);
    expect(all.map((row) => text(row.querySelector("p.hunt__newly-guarded")))).toEqual([
      "",
      "",
      "Promise 1.1 newly guarded.",
      "Promise 1.2 newly guarded.",
    ]);
  });

  it("31.6 the first run holds the sentence M caught in this first run", () => {
    const model = richRun();
    const first = withKilled(model.history[0] as HistoryRecord, ["m1", "m2"]);
    const { container } = renderHunt(withHistory(model, [first]));
    expect(text(container.querySelector("p.hunt__newly-caught"))).toBe(
      "2 caught in this first run",
    );
  });

  it("31.6 a first run with no newly killed id draws no sentence and no list", () => {
    const { container } = renderHunt(richRun());
    const first = rows(container)[0] as HTMLElement;
    expect(first.querySelector("p.hunt__newly-caught")).toBeNull();
    expect(first.querySelector("ul.hunt__killed")).toBeNull();
  });

  it("31.8 the Newly caught list is ul.hunt__killed with aria-label Newly caught, one li per id, a creature link when the Run holds the id and code otherwise", () => {
    const model = richRun();
    const record = withKilled(model.history[0] as HistoryRecord, ["m2", "gone-mutant"]);
    const { container } = renderHunt(withHistory(model, [record]));
    const list = container.querySelector("ul.hunt__killed") as HTMLElement;
    expect(list.getAttribute("aria-label")).toBe("Newly caught");
    const items = list.querySelectorAll(":scope > li");
    expect(items).toHaveLength(2);
    expect(items[0]?.querySelector("a.creature-link")).not.toBeNull();
    expect(items[1]?.querySelector("a")).toBeNull();
    expect(items[1]?.querySelector("code")?.textContent).toBe("gone-mutant");
  });

  it("31.12 the ids of a Newly caught list equal newlyKilledIds as a multiset", () => {
    const model = richRun();
    const ids = ["gone-b", "m7", "m3", "m2", "gone-a", "m3", "m1"];
    const record = withKilled(model.history[0] as HistoryRecord, ids);
    const { container } = renderHunt(withHistory(model, [record]));
    expect([...newlyCaughtIds(container)].sort()).toEqual([...ids].sort());
  });

  it("31.1 the rows follow the order and the times of buildTimeline", () => {
    const model = richRun();
    const { container } = renderHunt(model);
    const expected = buildTimeline(model.history).map((entry) => [entry.time, entry.gitCommit]);
    const drawn = rows(container).map((row) => [
      row.querySelector("time")?.textContent,
      row.querySelector("code.hunt__commit")?.getAttribute("title"),
    ]);
    expect(drawn).toEqual(expected);
  });
});
