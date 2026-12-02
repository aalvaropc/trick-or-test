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

const rowOf = (container: HTMLElement, id: string): HTMLElement => {
  const found = Array.from(container.querySelectorAll("tbody tr")).find(
    (r) => r.querySelector("td")?.textContent === id,
  );
  if (found === undefined) throw new Error(`no row ${id}`);
  return found as HTMLElement;
};

afterEach(cleanup);

describe("Plain view Bug link", () => {
  it("33.6 the Bug cell is one a whose href is the address mutantHash builds and whose whole text is the id", () => {
    const { container } = open();
    const cell = rowOf(container, "m2").querySelectorAll("td")[0] as HTMLElement;
    expect(cell.children).toHaveLength(1);
    const link = cell.querySelector(":scope > a") as HTMLAnchorElement;
    expect(link.getAttribute("href")).toBe("#/mutant/m2");
    expect(link.textContent).toBe("m2");
  });

  it("33.6 the first cell of a row has the id as its whole text", () => {
    const { container } = open();
    const ids = [...container.querySelectorAll("tbody tr")].map(
      (r) => r.querySelector("td")?.textContent,
    );
    expect([...ids].sort()).toEqual(["m1", "m2", "m3", "m4", "m5", "m6", "m7"]);
  });

  it("33.6 the third cell is the Result", () => {
    const { container } = open();
    const cell = rowOf(container, "m1").querySelectorAll("td")[2] as HTMLElement;
    expect(cell.textContent).toBe("survived");
  });

  it("33.6 the cell is a plain a with no creature-link class", () => {
    const { container } = open();
    const links = container.querySelectorAll("tbody td:first-child a");
    expect(links).toHaveLength(7);
    for (const a of links) {
      expect(a.getAttribute("class")).toBeNull();
    }
  });
});
