import { cleanup, render } from "@testing-library/react";
import { useEffect } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { RunProvider, useRun } from "../../src/app/run-context.js";
import { joinRun } from "../../src/loader/join-run.js";
import { parseFile } from "../../src/loader/parse.js";
import { buildRunModel, type RunModel } from "../../src/loader/run-model.js";
import type { ParsedFile } from "../../src/loader/types.js";
import { PlainView } from "../../src/screens/PlainView.js";
import { readFixture } from "../fixtures/load.js";

const parsed = (kind: "mutation-report" | "verdict", name: string): ParsedFile => {
  const result = parseFile(kind, readFixture(name), name);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
};

const model = (): RunModel => {
  const joined = joinRun([
    parsed("mutation-report", "report.json"),
    parsed("verdict", "verdict.json"),
  ]);
  if (!joined.ok) throw new Error(joined.error.message);
  return buildRunModel(joined.value);
};

function Loader({ value }: { value: RunModel }) {
  const { applyLoad } = useRun();
  useEffect(() => {
    applyLoad({ ok: true, value });
  }, [applyLoad, value]);
  return null;
}

const open = () =>
  render(
    <RunProvider>
      <Loader value={model()} />
      <PlainView />
    </RunProvider>,
  );

const cellsOf = (container: HTMLElement, id: string): string[] => {
  const row = Array.from(container.querySelectorAll("tbody tr")).find(
    (r) => r.querySelector("td")?.textContent === id,
  );
  if (row === undefined) throw new Error(`no row ${id}`);
  return [...row.querySelectorAll("td")].map((td) => td.textContent ?? "");
};

afterEach(cleanup);

describe("Plain view cells", () => {
  it("33.6 Kind of change shows the text of the Species, including a Species with no counted Mutant", () => {
    const { container } = open();
    expect(cellsOf(container, "m2")[1]).toBe("Equality operator changed");
    expect(cellsOf(container, "m1")[1]).toBe(
      "Arithmetic, update, unary or assignment operator changed",
    );
    // m5 is a ghost: its Species has no counted Mutant of that state, yet its text shows.
    expect(cellsOf(container, "m5")[1]).not.toBe("");
  });

  it("33.6 Caught by shows both kinds of test, property tests only, example tests only, or nothing", () => {
    const { container } = open();
    expect(cellsOf(container, "m7")[6]).toBe("both kinds of test");
    expect(cellsOf(container, "m2")[6]).toBe("example tests only");
    expect(cellsOf(container, "m1")[6]).toBe("");
  });

  it("33.6 Promise is empty when the Mutant has no Criterion id", () => {
    const { container } = open();
    expect(cellsOf(container, "m1")[4]).toBe("");
    expect(cellsOf(container, "m6")[4]).not.toBe("");
  });

  it("33.6 File and line reads file:line", () => {
    const { container } = open();
    expect(cellsOf(container, "m2")[5]).toBe("src/price.ts:2");
    expect(cellsOf(container, "m7")[5]).toBe("src/price.ts:1");
  });
});
