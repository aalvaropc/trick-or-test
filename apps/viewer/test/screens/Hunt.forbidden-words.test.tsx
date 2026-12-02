import { cleanup } from "@testing-library/react";
import type { HistoryRecord } from "trick-or-test/report";
import { afterEach, describe, expect, it } from "vitest";
import type { RunModel } from "../../src/loader/run-model.js";
import { demoRun, fixtureRun, renderHunt } from "./hunt-harness.js";

afterEach(() => {
  cleanup();
  window.location.hash = "";
});

const FORBIDDEN = [
  "survivors after this run",
  "no new kills",
  "mutant",
  "kill class",
  "criterion",
  "hunt",
];

/** The ids and files of a Run: Data text that the screen prints as it is. */
function dataStrings(run: RunModel): string[] {
  const strings = new Set<string>();
  for (const m of run.mutants) {
    strings.add(m.id);
    strings.add(m.file);
  }
  const tests: unknown = run.verdict?.baselineTests;
  if (Array.isArray(tests)) {
    for (const test of tests as { id: string }[]) {
      const id = String(test.id);
      strings.add(id);
      const cut = id.indexOf("::");
      if (cut !== -1) {
        strings.add(id.slice(0, cut));
        strings.add(id.slice(cut + 2));
      }
    }
  }
  for (const record of run.history) {
    strings.add(record.time);
    strings.add(record.gitCommit);
  }
  return [...strings].filter((s) => s !== "").sort((a, b) => b.length - a.length);
}

/**
 * The visible text of the screen without its Data text: code, times, creature drawings (their
 * `<title>` is not visible) and the ids, files and commits of the Run. Attribute values are not in
 * `textContent`.
 */
function visibleText(container: HTMLElement, run: RunModel | undefined): string {
  const copy = container.cloneNode(true) as HTMLElement;
  for (const node of copy.querySelectorAll("pre, code, time, svg, title, script, style"))
    node.remove();
  let text = copy.textContent ?? "";
  if (run !== undefined) for (const s of dataStrings(run)) text = text.split(s).join(" ");
  return text.toLowerCase();
}

const withoutFirstCoverage = (run: RunModel): RunModel => {
  const [first, ...rest] = run.history;
  if (first === undefined) return run;
  const { coverageByCriterion: _dropped, ...bare } = first;
  return { ...run, history: [bare as HistoryRecord, ...rest] };
};

const runs: [string, RunModel][] = [
  ["the committed fixture", fixtureRun()],
  ["the demo run before", demoRun("before")],
  ["the demo run after", demoRun("after")],
];

type Case = { name: string; run: RunModel | undefined };

const cases: Case[] = [
  ...runs.flatMap(([label, run]): Case[] => [
    { name: `a Run with history, ${label}`, run },
    { name: `a Run without history, ${label}`, run: { ...run, history: [] } },
    {
      name: `a Run whose first record has no coverageByCriterion, ${label}`,
      run: withoutFirstCoverage(run),
    },
  ]),
  { name: "no Run", run: undefined },
];

describe("History forbidden words", () => {
  for (const c of cases) {
    it(`35.11 none of survivors after this run, no new kills, mutant, kill class, criterion, species as a header, or hunt outside a file name is in the visible text: ${c.name}`, () => {
      const { container } = renderHunt(c.run);
      const text = visibleText(container, c.run);
      expect(text.trim().length).toBeGreaterThan(10);
      expect(FORBIDDEN.filter((word) => text.includes(word))).toEqual([]);
      const headers = [...container.querySelectorAll("h1, h2, h3, h4, h5, h6, summary, dt, th")];
      expect(headers.filter((h) => /species/i.test(h.textContent ?? ""))).toEqual([]);
    });
  }

  it("35.11 the cases include a Run with history that has rows", () => {
    const { container } = renderHunt(fixtureRun());
    expect(container.querySelectorAll(".hunt__entry").length).toBeGreaterThan(0);
  });
});
