import { cleanup, render } from "@testing-library/react";
import { useEffect } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { RunProvider, useRun } from "../../src/app/run-context.js";
import { joinRun } from "../../src/loader/join-run.js";
import { parseFile } from "../../src/loader/parse.js";
import { buildRunModel, type Mutant, type RunModel } from "../../src/loader/run-model.js";
import type { ParsedFile } from "../../src/loader/types.js";
import { PlainView } from "../../src/screens/PlainView.js";
import { readFixture } from "../fixtures/load.js";

const parsed = (kind: "mutation-report" | "verdict", name: string): ParsedFile => {
  const result = parseFile(kind, readFixture(name), name);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
};

const fixtureModel = (): RunModel => {
  const joined = joinRun([
    parsed("mutation-report", "report.json"),
    parsed("verdict", "verdict.json"),
  ]);
  if (!joined.ok) throw new Error(joined.error.message);
  return buildRunModel(joined.value);
};

function Loader({ model }: { model: RunModel }) {
  const { applyLoad } = useRun();
  useEffect(() => {
    applyLoad({ ok: true, value: model });
  }, [applyLoad, model]);
  return null;
}

type Entry = NonNullable<Mutant["verdictEntry"]>;

/** Test names are branded ids in the model; the fixture builds them from plain strings. */
const names = (list: string[]): Entry["killingTests"] => list as unknown as Entry["killingTests"];

/** m2 is killed by three named tests, m7 is killed with no name. */
const withNames = (): RunModel => {
  const model = fixtureModel();
  return {
    ...model,
    mutants: model.mutants.map((m) => {
      if (m.id === "m2" && m.verdictEntry !== undefined) {
        return {
          ...m,
          verdictEntry: { ...m.verdictEntry, killingTests: names(["ta", "tb", "tc"]) },
        };
      }
      if (m.id === "m7" && m.verdictEntry !== undefined) {
        return { ...m, verdictEntry: { ...m.verdictEntry, killingTests: names([]) } };
      }
      return m;
    }),
  };
};

const rowOf = (container: HTMLElement, id: string): HTMLElement => {
  const found = Array.from(container.querySelectorAll("tbody tr")).find(
    (r) => r.querySelector("td")?.textContent === id,
  );
  if (found === undefined) throw new Error(`no row ${id}`);
  return found as HTMLElement;
};

const stateCell = (container: HTMLElement, id: string): HTMLElement =>
  rowOf(container, id).querySelectorAll("td")[2] as HTMLElement;

afterEach(() => {
  cleanup();
  window.location.hash = "";
});

describe("15.9 Plain view killed state cell", () => {
  it("15.9 a killed Mutant with names has a closed details element holding the names", () => {
    const { container } = render(
      <RunProvider>
        <Loader model={withNames()} />
        <PlainView />
      </RunProvider>,
    );
    const cell = stateCell(container, "m2");
    const details = cell.querySelector("details");
    expect(details).not.toBeNull();
    expect(details?.open).toBe(false);
    expect(details?.querySelector("summary")?.textContent).toBe("killed by 3 tests");
    expect(Array.from(details?.querySelectorAll("li") ?? []).map((li) => li.textContent)).toEqual([
      "ta",
      "tb",
      "tc",
    ]);
  });

  it("15.9 a killed Mutant without names has no details element", () => {
    const { container } = render(
      <RunProvider>
        <Loader model={withNames()} />
        <PlainView />
      </RunProvider>,
    );
    const cell = stateCell(container, "m7");
    expect(cell.querySelector("details")).toBeNull();
    expect(cell.textContent).toBe("killed");
  });
});
