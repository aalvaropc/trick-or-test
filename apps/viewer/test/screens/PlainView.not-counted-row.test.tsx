import { cleanup, render } from "@testing-library/react";
import { useEffect } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { RunProvider, useRun } from "../../src/app/run-context.js";
import type { RunModel } from "../../src/loader/run-model.js";
import { PlainView } from "../../src/screens/PlainView.js";
import { fixtureRun } from "./verdict-harness.js";

function Loader({ value }: { value: RunModel }) {
  const { applyLoad } = useRun();
  useEffect(() => {
    applyLoad({ ok: true, value });
  }, [applyLoad, value]);
  return null;
}

const open = (value: RunModel) =>
  render(
    <RunProvider>
      <Loader value={value} />
      <PlainView />
    </RunProvider>,
  );

const rowOf = (container: HTMLElement, id: string): HTMLTableRowElement => {
  const row = [...container.querySelectorAll<HTMLTableRowElement>("tbody tr")].find(
    (r) => r.querySelector("td")?.textContent === id,
  );
  if (row === undefined) throw new Error(`no row ${id}`);
  return row;
};

const withNotCounted = (id: string): RunModel => {
  const run = fixtureRun();
  return {
    ...run,
    mutants: run.mutants.map((m) =>
      m.id === id ? { ...m, state: "not-counted" as const, verdictEntry: undefined } : m,
    ),
  };
};

afterEach(cleanup);

describe("Plain view rows that do not count", () => {
  it("33.6 a not-counted Mutant keeps its row and its Result reads not counted", () => {
    const { container } = open(withNotCounted("m3"));
    expect(container.querySelectorAll("tbody tr")).toHaveLength(7);
    expect(rowOf(container, "m3").querySelectorAll("td")[2]?.textContent).toBe("not counted");
  });

  it("33.6 a ghost keeps its row and its Result reads ghost, not counted", () => {
    const { container } = open(fixtureRun());
    expect(rowOf(container, "m5").querySelectorAll("td")[2]?.textContent).toBe(
      "ghost, not counted",
    );
  });

  it("33.6 a killed Mutant with names has a closed details", () => {
    const { container } = open(fixtureRun());
    const cell = rowOf(container, "m2").querySelectorAll("td")[2] as HTMLElement;
    const details = cell.querySelector("details");
    expect(details).not.toBeNull();
    expect(details?.open).toBe(false);
    expect(details?.querySelector("summary")?.textContent).toBe("killed by 1 test");
    expect([...(details?.querySelectorAll("li") ?? [])].map((li) => li.textContent)).toEqual([
      "t1",
    ]);
  });
});
