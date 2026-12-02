import { cleanup, render } from "@testing-library/react";
import { useEffect } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { RunProvider, useRun } from "../../src/app/run-context.js";
import type { RunModel } from "../../src/loader/run-model.js";
import { Specimen } from "../../src/screens/Specimen.js";
import { fixtureRun } from "./verdict-harness.js";

afterEach(cleanup);

function Loader({ model }: { model: RunModel }) {
  const { applyLoad } = useRun();
  useEffect(() => {
    applyLoad({ ok: true, value: model });
  }, [applyLoad, model]);
  return null;
}

const open = (model: RunModel, id: string) =>
  render(
    <RunProvider>
      <Loader model={model} />
      <Specimen mutantId={id} />
    </RunProvider>,
  );

const headings = (container: HTMLElement): (string | null)[] =>
  [...container.querySelectorAll("section.specimen__section h2")].map((h) => h.textContent);

type Parts = { claims: boolean; witness: boolean; covered: boolean; requirement: boolean };

/** m6: a surviving planted bug of promise 2.1. */
const survivor = (parts: Parts): RunModel => {
  const run = fixtureRun();
  const verdict = { ...run.verdict } as Record<string, unknown>;
  verdict.baselineTests = parts.claims
    ? [{ id: "a.test.ts::x", kind: "example", claims: [{ criterion: "2.1", outcome: "held" }] }]
    : [{ id: "a.test.ts::x", kind: "example" }];
  verdict.witnesses = parts.witness
    ? { m6: { from: "src/price.ts", export: "price", args: [1], expected: 1 } }
    : {};
  const files = JSON.parse(JSON.stringify(run.report.files)) as RunModel["report"]["files"];
  for (const file of Object.values(files)) {
    for (const m of file.mutants)
      if (m.id === "m6" && parts.covered) m.coveredBy = ["a.test.ts::x"];
  }
  verdict.coverage = withText(run, "2.1", parts.requirement);
  return { ...run, verdict, report: { ...run.report, files } } as unknown as RunModel;
};

/** The coverage of the fixture, with the Criterion_Text of one promise set or removed. */
function withText(run: RunModel, criterion: string, present: boolean): unknown[] {
  return (run.verdict?.coverage ?? []).map((c) => {
    if (c.criterion !== criterion) return c;
    const { text: _text, ...rest } = c as Record<string, unknown>;
    return present ? { ...rest, text: "WHEN n is 11, THE cart SHALL ok." } : rest;
  });
}

const ALL: Parts = { claims: true, witness: true, covered: true, requirement: true };
const TITLES = {
  claims: "Tests that say they check it",
  proof: "The proof",
  covered: "Tests that ran this code and passed",
};

describe("Specimen the sections", () => {
  it("23.6 and 25.1 and 26.1 and 26.9 each section is absent when its data is absent and the others stay", () => {
    expect(headings(open(survivor(ALL), "m6").container)).toEqual(
      expect.arrayContaining([TITLES.claims, TITLES.proof, TITLES.covered, "The bug"]),
    );
    cleanup();
    const without = (key: keyof Parts, _title: string) => {
      const titles = headings(open(survivor({ ...ALL, [key]: false }), "m6").container);
      cleanup();
      return titles;
    };
    const noPromise = without("requirement", "The promise");
    expect(noPromise).not.toContain("The promise");
    expect(noPromise).toEqual(
      expect.arrayContaining([TITLES.claims, TITLES.proof, TITLES.covered, "The bug"]),
    );
    const noClaims = without("claims", TITLES.claims);
    expect(noClaims).not.toContain(TITLES.claims);
    expect(noClaims).toEqual(expect.arrayContaining([TITLES.proof, TITLES.covered, "The bug"]));
    const noWitness = without("witness", TITLES.proof);
    expect(noWitness).not.toContain(TITLES.proof);
    expect(noWitness).toEqual(expect.arrayContaining([TITLES.claims, TITLES.covered, "The bug"]));
    const noCovered = without("covered", TITLES.covered);
    expect(noCovered).not.toContain(TITLES.covered);
    expect(noCovered).toEqual(expect.arrayContaining([TITLES.claims, TITLES.proof, "The bug"]));
  });

  it("22.1 the sections follow the order The promise, The bug, The proof, Tests that say they check it, What caught it, Tests that ran this code and passed, then the foot", () => {
    const { container } = open(survivor(ALL), "m6");
    const titles = headings(container);
    expect(titles).toEqual([
      "The promise",
      "The bug",
      "The proof",
      "Tests that say they check it",
      "Tests that ran this code and passed",
    ]);
    const foot = container.querySelector(".specimen__foot") as Element;
    const last = [...container.querySelectorAll("section.specimen__section")].at(-1) as Element;
    expect(last.compareDocumentPosition(foot) & Node.DOCUMENT_POSITION_FOLLOWING).not.toBe(0);
    cleanup();
    // A killed planted bug: What caught it sits between the claims and the foot.
    const killed = open(fixtureWithBaseline(), "m7").container;
    const killedTitles = headings(killed);
    // The fixture holds no coverage entry for 1.2, so The promise is absent here.
    expect(killedTitles).toEqual(["The bug", "Tests that say they check it", "What caught it"]);
  });
});

function fixtureWithBaseline(): RunModel {
  const run = fixtureRun();
  const verdict = {
    ...run.verdict,
    baselineTests: [
      { id: "a.test.ts::x", kind: "example", claims: [{ criterion: "1.2", outcome: "held" }] },
    ],
  };
  return { ...run, verdict } as unknown as RunModel;
}
