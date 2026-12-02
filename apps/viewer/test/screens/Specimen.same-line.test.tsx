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

const open = (mutantId: string, model: RunModel) =>
  render(
    <RunProvider>
      <Loader model={model} />
      <Specimen mutantId={mutantId} />
    </RunProvider>,
  );

const sentence = (container: HTMLElement): string | undefined =>
  container.querySelector(".specimen__same-line-sentence")?.textContent ?? undefined;

/** The fixture with m1 placed on the text `a + b` of line 1 (columns 56 to 61). */
const aligned = (run: RunModel): RunModel =>
  ({
    ...run,
    mutants: run.mutants.map((m) =>
      m.id === "m1"
        ? {
            ...m,
            location: { start: { line: 1, column: 56 }, end: { line: 1, column: 61 } },
            original: "a + b",
          }
        : m,
    ),
  }) as RunModel;

const keep = (run: RunModel, ids: string[]): RunModel => ({
  ...run,
  mutants: run.mutants.filter((m) => ids.includes(m.id)),
});

describe("Specimen same-line strays", () => {
  it("24.9 the sentence reads N changes, 1 change and no change, and is absent when the Run holds no counted stray or the bug is an other bug", () => {
    // m7 is on line 1, where m1 and m4 are counted strays.
    expect(sentence(open("m7", fixtureRun()).container)).toBe(
      "StrykerJS made 2 changes on this line in this run.",
    );
    cleanup();
    expect(sentence(open("m7", keep(fixtureRun(), ["m7", "m1", "m2"])).container)).toBe(
      "StrykerJS made 1 change on this line in this run.",
    );
    cleanup();
    // m2 is a counted stray on line 2, none on line 1.
    expect(sentence(open("m7", keep(fixtureRun(), ["m7", "m2"])).container)).toBe(
      "StrykerJS made no change on this line in this run.",
    );
    cleanup();
    expect(sentence(open("m7", keep(fixtureRun(), ["m7", "m6"])).container)).toBeUndefined();
    cleanup();
    expect(sentence(open("m1", fixtureRun()).container)).toBeUndefined();
    expect(open("m1", fixtureRun()).container.querySelector(".specimen__same-line-row")).toBeNull();
  });

  it("24.10 each row holds the line, <Species> · <State label> and the link Open the autopsy as separate elements, and draws no creature or svg", () => {
    const { container } = open("m7", aligned(fixtureRun()));
    const rows = [...container.querySelectorAll("li.specimen__same-line-row")];
    expect(rows.length).toBe(2);
    const first = rows[0] as HTMLElement;
    expect(first.querySelector("code")?.textContent).toBe(
      "export const total = (a: number, b: number): number => a - b;",
    );
    expect(first.querySelector(".specimen__same-line-state")?.textContent).toBe(
      "Miscount · survived",
    );
    expect(first.querySelector("a")?.textContent).toBe("Open the autopsy");
    const second = rows[1] as HTMLElement;
    expect(second.querySelector(".specimen__same-line-state")?.textContent).toBe(
      "Hollow · no test runs this code",
    );
    for (const row of rows) {
      expect(row.querySelector("svg")).toBeNull();
      expect(row.querySelectorAll("code, p, a").length).toBe(3);
    }
  });

  it("24.10 the link points to the address mutantHash builds", () => {
    const { container } = open("m7", fixtureRun());
    const links = [...container.querySelectorAll(".specimen__same-line-row a")].map((a) =>
      a.getAttribute("href"),
    );
    expect(links).toEqual(["#/mutant/m1", "#/mutant/m4"]);
  });
});
