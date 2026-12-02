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

const rows = (container: HTMLElement): HTMLTableRowElement[] => [
  ...container.querySelectorAll<HTMLTableRowElement>(
    ".specimen__change-box tr.specimen__change-row",
  ),
];

/** The fixture with a five-line source and the planted bug m6 spanning lines 2 to 4. */
const multiLine = (run: RunModel): RunModel => {
  const files = Object.fromEntries(
    Object.entries(run.report.files).map(([name, file]) => [
      name,
      { ...file, source: "one\n  two\n  three\n  four\nfive" },
    ]),
  );
  return {
    ...run,
    report: { ...run.report, files },
    mutants: run.mutants.map((m) =>
      m.id === "m6"
        ? {
            ...m,
            location: { start: { line: 2, column: 3 }, end: { line: 4, column: 7 } },
            original: "two\n  three\n  four",
            replacement: "{}",
          }
        : m,
    ),
  } as RunModel;
};

/** The fixture with m6 placed on the text `n >= 10` of line 2 (a change on one line). */
const oneLine = (run: RunModel): RunModel =>
  ({
    ...run,
    mutants: run.mutants.map((m) =>
      m.id === "m6"
        ? {
            ...m,
            location: { start: { line: 2, column: 44 }, end: { line: 2, column: 51 } },
            original: "n >= 10",
          }
        : m,
    ),
  }) as RunModel;

describe("Change box: the sign of each row and the words beside the code", () => {
  for (const [name, model] of [
    ["a change on one line", () => oneLine(fixtureRun())],
    ["a change on several lines", () => multiLine(fixtureRun())],
  ] as const) {
    it(`27.4 every row carries data-sign equal to its sign, so an added row is marked (${name})`, () => {
      const { container } = open("m6", model());
      const all = rows(container);
      expect(all.length).toBeGreaterThan(2);
      for (const row of all) {
        const sign = row.querySelector(".specimen__change-sign")?.textContent ?? "";
        expect(row.getAttribute("data-sign")).toBe(sign);
      }
      expect(all.filter((r) => r.getAttribute("data-sign") === "+").length).toBeGreaterThan(0);
      expect(all.filter((r) => r.getAttribute("data-sign") === "-").length).toBeGreaterThan(0);
    });

    it(`24.7 27.4 "the original" and "with the bug" sit in their own span after a space, outside the code (${name})`, () => {
      const { container } = open("m6", model());
      const states = [
        ...container.querySelectorAll(".specimen__change-box .specimen__change-state"),
      ];
      expect(states.map((s) => s.textContent)).toEqual(["the original", "with the bug"]);
      for (const state of states) {
        expect(state.tagName).toBe("SPAN");
        expect(state.closest("code")).toBeNull();
        const cell = state.closest("td.specimen__change-line");
        expect(cell).not.toBeNull();
        expect(cell?.textContent?.endsWith(` ${state.textContent}`)).toBe(true);
        expect(cell?.querySelector("code")?.textContent).not.toMatch(/the original|with the bug/);
      }
      const owners = states.map((s) => s.closest("tr")?.getAttribute("data-sign"));
      expect(owners).toEqual(["-", "+"]);
    });
  }

  it("24.6 24.4 a change on several lines keeps the leading spaces of every removed line", () => {
    const { container } = open("m6", multiLine(fixtureRun()));
    const removed = rows(container).filter((r) => r.getAttribute("data-sign") === "-");
    expect(removed.map((r) => r.querySelector("code")?.textContent)).toEqual([
      "  two",
      "  three",
      "  four",
    ]);
    const added = rows(container).filter((r) => r.getAttribute("data-sign") === "+");
    expect(added.map((r) => r.querySelector("code")?.textContent)).toEqual(["  {}"]);
  });
});
