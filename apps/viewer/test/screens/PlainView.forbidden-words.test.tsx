import { cleanup, render } from "@testing-library/react";
import { useEffect } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { RunProvider, useRun } from "../../src/app/run-context.js";
import type { RunModel } from "../../src/loader/run-model.js";
import { PlainView } from "../../src/screens/PlainView.js";
import { demoRun, fixtureRun } from "./verdict-harness.js";

function Loader({ value }: { value: RunModel }) {
  const { applyLoad } = useRun();
  useEffect(() => {
    applyLoad({ ok: true, value });
  }, [applyLoad, value]);
  return null;
}

const open = (value: RunModel | undefined) =>
  render(
    <RunProvider>
      {value === undefined ? null : <Loader value={value} />}
      <PlainView />
    </RunProvider>,
  );

afterEach(cleanup);

const FORBIDDEN = [
  "survivors after this run",
  "no new kills",
  "mutant",
  "kill class",
  "criterion",
  "hunt",
];

/** The ids, files and test names of a Run: Data text that the screen prints as it is. */
function dataStrings(run: RunModel): string[] {
  const strings = new Set<string>();
  for (const m of run.mutants) {
    strings.add(m.id);
    strings.add(m.file);
    for (const name of m.verdictEntry?.killingTests ?? []) {
      strings.add(name);
      const cut = name.indexOf("::");
      if (cut !== -1) {
        strings.add(name.slice(0, cut));
        strings.add(name.slice(cut + 2));
      }
    }
  }
  return [...strings].filter((s) => s !== "").sort((a, b) => b.length - a.length);
}

/** The visible text, with the Kind of change column left out and the Data text removed. */
function visibleText(container: HTMLElement, run: RunModel | undefined): string {
  const copy = container.cloneNode(true) as HTMLElement;
  for (const node of copy.querySelectorAll("pre, code, svg, title, script, style")) node.remove();
  for (const row of copy.querySelectorAll("tr")) {
    const cells = row.querySelectorAll(":scope > th, :scope > td");
    if (cells.length === 7) cells[1]?.remove();
  }
  let text = copy.textContent ?? "";
  if (run !== undefined) for (const s of dataStrings(run)) text = text.split(s).join(" ");
  return text.toLowerCase();
}

const notCounted = (run: RunModel): RunModel => {
  const [first, ...rest] = run.mutants;
  if (first === undefined) return run;
  return {
    ...run,
    mutants: [{ ...first, state: "not-counted", verdictEntry: undefined }, ...rest],
  };
};

const runs: [string, RunModel][] = [
  ["the committed fixture", fixtureRun()],
  ["the demo run before", demoRun("before")],
  ["the demo run after", demoRun("after")],
];

type Case = { name: string; run: RunModel | undefined };

const cases: Case[] = [
  ...runs.flatMap(([label, run]): Case[] => [
    { name: `a Run, ${label}`, run },
    { name: `an empty Run, ${label}`, run: { ...run, mutants: [] } },
    { name: `a not-counted Mutant, ${label}`, run: notCounted(run) },
  ]),
  { name: "no Run", run: undefined },
];

describe("Plain view forbidden words", () => {
  for (const c of cases) {
    it(`35.11 none of survivors after this run, no new kills, mutant, kill class, criterion, species as a header, or hunt outside a file name is in the visible text: ${c.name}`, () => {
      const { container } = open(c.run);
      const text = visibleText(container, c.run);
      expect(text.trim().length).toBeGreaterThan(10);
      expect(FORBIDDEN.filter((word) => text.includes(word))).toEqual([]);
      const headers = [...container.querySelectorAll("h1, h2, h3, h4, h5, h6, summary, dt, th")];
      expect(headers.filter((h) => /species/i.test(h.textContent ?? ""))).toEqual([]);
    });
  }
});
