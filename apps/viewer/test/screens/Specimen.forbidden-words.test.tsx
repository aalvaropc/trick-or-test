import { cleanup, render } from "@testing-library/react";
import { useEffect } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { RunProvider, useRun } from "../../src/app/run-context.js";
import type { Mutant, RunModel } from "../../src/loader/run-model.js";
import { Specimen } from "../../src/screens/Specimen.js";
import { demoRun, fixtureRun } from "./verdict-harness.js";

afterEach(cleanup);

const FORBIDDEN = [
  "specimen",
  "witness",
  "kill class",
  "mutant",
  "the spec demands",
  "the mutant gives",
  "in the dark",
  "criterion",
];

function Loader({ model }: { model: RunModel }) {
  const { applyLoad } = useRun();
  useEffect(() => {
    applyLoad({ ok: true, value: model });
  }, [applyLoad, model]);
  return null;
}

const open = (mutantId: string, model: RunModel | undefined) =>
  render(
    <RunProvider>
      {model === undefined ? null : <Loader model={model} />}
      <Specimen mutantId={mutantId} />
    </RunProvider>,
  );

/** The strings of the Data text of a Run: ids, files and test names, which the screen prints as they are. */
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
  return [...strings].filter((s) => s !== "").sort((a, b) => b.length - a.length);
}

/**
 * The visible text of the screen without its Data text: the code, the Criterion_Text, the creature
 * drawings (their `<title>` is not visible), and the ids, files and test names of the Run.
 */
function visibleText(container: HTMLElement, run: RunModel | undefined): string {
  const copy = container.cloneNode(true) as HTMLElement;
  for (const node of copy.querySelectorAll(
    "pre, code, svg, title, script, style, blockquote.specimen__promise",
  ))
    node.remove();
  let text = copy.textContent ?? "";
  if (run !== undefined) for (const s of dataStrings(run)) text = text.split(s).join(" ");
  return text.toLowerCase();
}

type Case = { name: string; run: RunModel | undefined; id: string };

const isStray = (m: Mutant): boolean => m.requirement === undefined;
const first = (run: RunModel, test: (m: Mutant) => boolean): Mutant | undefined =>
  run.mutants.find(test);

function casesOf(label: string, run: RunModel): Case[] {
  const picks: [string, Mutant | undefined][] = [
    ["a planted bug that survived", first(run, (m) => !isStray(m) && m.state === "survivor")],
    ["a planted bug that was killed", first(run, (m) => !isStray(m) && m.state === "killed")],
    ["a stray that survived", first(run, (m) => isStray(m) && m.state === "survivor")],
    ["a stray that was killed", first(run, (m) => isStray(m) && m.state === "killed")],
    ["a stray in the dark", first(run, (m) => isStray(m) && m.state === "in-the-dark")],
    ["a stray that is a ghost", first(run, (m) => isStray(m) && m.state === "ghost")],
  ];
  const cases: Case[] = picks.flatMap(([what, m]) =>
    m === undefined ? [] : [{ name: `${what} in ${label}`, run, id: m.id }],
  );
  cases.push({ name: `an unknown id in ${label}`, run, id: "no-such-bug" });
  return cases;
}

const runs: [string, RunModel][] = [
  ["the committed fixture", fixtureRun()],
  ["the demo run before", demoRun("before")],
  ["the demo run after", demoRun("after")],
];
const cases: Case[] = [
  ...runs.flatMap(([label, run]) => casesOf(label, run)),
  { name: "no Run", run: undefined, id: "m1" },
];

describe("Specimen forbidden words", () => {
  it("28.7 the cases cover a planted bug that survived and one that was killed", () => {
    const names = cases.map((c) => c.name);
    expect(names.some((n) => n.startsWith("a planted bug that survived"))).toBe(true);
    expect(names.some((n) => n.startsWith("a planted bug that was killed"))).toBe(true);
    expect(names.some((n) => n.startsWith("a stray that survived"))).toBe(true);
    expect(names.some((n) => n.startsWith("a stray that was killed"))).toBe(true);
  });

  for (const c of cases) {
    it(`28.7 none of specimen, witness, kill class, mutant, the spec demands, the mutant gives, in the dark or criterion outside the Criterion_Text is in the visible text, and no heading holds the word Autopsy: ${c.name}`, () => {
      const { container } = open(c.id, c.run);
      const text = visibleText(container, c.run);
      expect(text.trim().length).toBeGreaterThan(10);
      expect(FORBIDDEN.filter((word) => text.includes(word))).toEqual([]);
      const headings = [...container.querySelectorAll("h1, h2, h3, h4, h5, h6")];
      expect(headings.length).toBeGreaterThan(0);
      expect(headings.filter((h) => /autopsy/i.test(h.textContent ?? ""))).toEqual([]);
    });
  }
});
