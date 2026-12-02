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

/** The fixture with `coveredBy` set on every mutant of the report. */
const withCovered = (coveredBy: string[] | undefined): RunModel => {
  const run = fixtureRun();
  const files = JSON.parse(JSON.stringify(run.report.files)) as RunModel["report"]["files"];
  for (const file of Object.values(files)) {
    for (const m of file.mutants) {
      if (coveredBy === undefined) delete m.coveredBy;
      else m.coveredBy = coveredBy;
    }
  }
  return { ...run, report: { ...run.report, files } } as unknown as RunModel;
};

const covered = (container: HTMLElement): HTMLElement | null =>
  [...container.querySelectorAll<HTMLElement>("section.specimen__section")].find(
    (s) => s.querySelector("h2")?.textContent === "Tests that ran this code and passed",
  ) ?? null;

const required = (el: HTMLElement | null): HTMLElement => {
  if (el === null) throw new Error("the section is not drawn");
  return el;
};

describe("Specimen tests that ran this code and passed", () => {
  it("26.9 a survivor lists its covering tests in code elements, at most 50, then the remainder sentence", () => {
    const names = Array.from({ length: 52 }, (_, i) => `c.test.ts::t${i}`);
    const section = required(covered(open(withCovered(names), "m6").container));
    const codes = [...section.querySelectorAll("li code")];
    expect(codes).toHaveLength(50);
    expect(codes[0]?.textContent).toBe("c.test.ts::t0");
    expect(codes[49]?.textContent).toBe("c.test.ts::t49");
    expect(section.querySelector(".specimen__hidden-note")?.textContent).toBe(
      "2 more tests are not shown.",
    );
    cleanup();
    const small = required(covered(open(withCovered(names.slice(0, 51)), "m6").container));
    expect(small.querySelector(".specimen__hidden-note")?.textContent).toBe(
      "1 more test is not shown.",
    );
    cleanup();
    const exact = required(covered(open(withCovered(names.slice(0, 50)), "m6").container));
    expect(exact.querySelector(".specimen__hidden-note")).toBeNull();
  });

  it("26.9 a non-survivor and an empty coveredBy draw no section", () => {
    const names = ["c.test.ts::t0"];
    // m7 is killed, m2 is a killed stray, m4 is in the dark.
    for (const id of ["m7", "m2", "m4"]) {
      expect(covered(open(withCovered(names), id).container)).toBeNull();
      cleanup();
    }
    expect(covered(open(withCovered([]), "m6").container)).toBeNull();
    cleanup();
    expect(covered(open(withCovered(undefined), "m6").container)).toBeNull();
  });
});
