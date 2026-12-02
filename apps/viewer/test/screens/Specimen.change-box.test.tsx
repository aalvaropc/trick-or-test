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

const FILE = "src/price.ts";
const LINE_2 = "export const big = (n: number): boolean => n >= 10;";
const LINE_2_BUG = "export const big = (n: number): boolean => n > 11;";

const section = (container: HTMLElement): HTMLElement | null =>
  [...container.querySelectorAll<HTMLElement>("section.specimen__section")].find(
    (s) => s.querySelector("h2")?.textContent === "The bug",
  ) ?? null;

const rows = (el: HTMLElement): HTMLTableRowElement[] => [
  ...el.querySelectorAll<HTMLTableRowElement>("tr.specimen__change-row"),
];

const cells = (row: HTMLTableRowElement): string[] =>
  [...row.querySelectorAll("td")].map((c) => c.textContent ?? "");

/** The fixture with m6 placed on the text `n >= 10` of line 2 (columns 44 to 51). */
const aligned = (run: RunModel): RunModel =>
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

/** The fixture with a description on the report entry of one mutant. */
const withDescription = (run: RunModel, id: string, description: string): RunModel => {
  const files = Object.fromEntries(
    Object.entries(run.report.files).map(([name, file]) => [
      name,
      {
        ...file,
        mutants: file.mutants.map((m) => (m.id === id ? { ...m, description } : m)),
      },
    ]),
  );
  return { ...run, report: { ...run.report, files } } as RunModel;
};

/** The fixture with a four-line source and the planted bug m6 spanning lines 2 and 3. */
const multiLine = (run: RunModel): RunModel => {
  const files = Object.fromEntries(
    Object.entries(run.report.files).map(([name, file]) => [
      name,
      { ...file, source: "one\ntwo\nthree\nfour" },
    ]),
  );
  return {
    ...run,
    report: { ...run.report, files },
    mutants: run.mutants.map((m) =>
      m.id === "m6"
        ? {
            ...m,
            location: { start: { line: 2, column: 2 }, end: { line: 3, column: 3 } },
            original: "wo\nth",
            replacement: "X",
          }
        : m,
    ),
  } as RunModel;
};

describe("Specimen change box", () => {
  it("24.1 the section The bug is drawn for every bug", () => {
    for (const id of ["m1", "m4", "m6", "m7"]) {
      const { container } = open(id, fixtureRun());
      const el = section(container) as HTMLElement;
      expect(el, id).not.toBeNull();
      expect(el.getAttribute("aria-labelledby")).toBe(el.querySelector("h2")?.id);
      cleanup();
    }
  });

  it("24.2 the description is one paragraph, absent when the report has none", () => {
    const text = "Replaces >= with > and 10 with 11.";
    const { container } = open("m6", withDescription(fixtureRun(), "m6", text));
    const paragraphs = [...container.querySelectorAll("p.specimen__description")];
    expect(paragraphs.map((p) => p.textContent)).toEqual([text]);
    cleanup();
    const none = open("m6", fixtureRun());
    expect(none.container.querySelector(".specimen__description")).toBeNull();
    cleanup();
    const empty = open("m6", withDescription(fixtureRun(), "m6", ""));
    expect(empty.container.querySelector(".specimen__description")).toBeNull();
  });

  it("24.3 the page holds exactly one .specimen__where, with one code (the file) and one span (the line), and its text reads <file> · line <n>", () => {
    const { container } = open("m6", fixtureRun());
    const where = container.querySelectorAll("p.specimen__where");
    expect(container.querySelectorAll(".specimen__where").length).toBe(1);
    expect(where.length).toBe(1);
    const label = where[0] as HTMLElement;
    expect(label.querySelectorAll("code").length).toBe(1);
    expect(label.querySelectorAll("span").length).toBe(1);
    expect(label.querySelector("code")?.textContent).toBe(FILE);
    expect(label.querySelector("span")?.textContent).toBe("2");
    expect(label.textContent).toBe(`${FILE} · line 2`);
  });

  it("24.4 a row has the line number, the sign and the text in three cells, and the text of a line is in a code element", () => {
    const { container } = open("m6", fixtureRun());
    const all = rows(section(container) as HTMLElement);
    expect(all.length).toBe(4);
    for (const row of all) {
      expect(row.querySelectorAll("td").length).toBe(3);
      expect(row.querySelectorAll("td")[2]?.querySelectorAll("code").length).toBe(1);
    }
    const first = all[0] as HTMLTableRowElement;
    expect(cells(first)[0]).toBe("1");
    expect(cells(first)[1]).toBe("");
    expect(first.querySelector("code")?.textContent).toBe(
      "export const total = (a: number, b: number): number => a + b;",
    );
    expect(all.map((r) => cells(r)[0])).toEqual(["1", "2", "2", "3"]);
  });

  it("24.5 the removed line carries the - sign with the struck parts in del elements and the added line the + sign", () => {
    const { container } = open("m6", aligned(fixtureRun()));
    const [, removed, added] = rows(section(container) as HTMLElement) as [
      HTMLTableRowElement,
      HTMLTableRowElement,
      HTMLTableRowElement,
    ];
    expect(cells(removed)[1]).toBe("-");
    expect(cells(added)[1]).toBe("+");
    expect(removed.querySelector("code")?.textContent).toBe(LINE_2);
    expect(removed.querySelectorAll("code del").length).toBeGreaterThan(0);
    expect(added.querySelector("code")?.textContent).toBe(LINE_2_BUG);
    expect(added.querySelectorAll("del").length).toBe(0);
  });

  it("24.7 the last removed line ends with the original and the last added line with with the bug as text", () => {
    const { container } = open("m6", aligned(fixtureRun()));
    const [, removed, added] = rows(section(container) as HTMLElement) as [
      HTMLTableRowElement,
      HTMLTableRowElement,
      HTMLTableRowElement,
    ];
    expect(removed.querySelectorAll("td")[2]?.textContent?.endsWith("the original")).toBe(true);
    expect(added.querySelectorAll("td")[2]?.textContent?.endsWith("with the bug")).toBe(true);
    expect(removed.querySelector("code")?.textContent).toBe(LINE_2);
  });

  it("24.6 a multi-line change shows every removed line and no struck character", () => {
    const { container } = open("m6", multiLine(fixtureRun()));
    const all = rows(section(container) as HTMLElement);
    expect(all.map((r) => `${cells(r)[0]}${cells(r)[1]}`)).toEqual(["1", "2-", "3-", "2+", "4"]);
    expect(all[1]?.querySelector("code")?.textContent).toBe("two");
    expect(all[2]?.querySelector("code")?.textContent).toBe("three");
    expect(all[3]?.querySelector("code")?.textContent).toBe("tXree");
    expect(all[2]?.querySelectorAll("td")[2]?.textContent?.endsWith("the original")).toBe(true);
    expect(all[1]?.querySelectorAll("td")[2]?.textContent?.endsWith("the original")).toBe(false);
    expect(all[3]?.querySelectorAll("td")[2]?.textContent?.endsWith("with the bug")).toBe(true);
    expect(section(container)?.querySelectorAll("del").length).toBe(0);
  });
});
