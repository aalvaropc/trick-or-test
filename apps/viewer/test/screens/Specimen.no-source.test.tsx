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

const section = (container: HTMLElement): HTMLElement =>
  [...container.querySelectorAll<HTMLElement>("section.specimen__section")].find(
    (s) => s.querySelector("h2")?.textContent === "The bug",
  ) as HTMLElement;

const paragraphs = (el: HTMLElement): string[] =>
  [...el.querySelectorAll("p")].map((p) => p.textContent ?? "");

const withoutSource = (run: RunModel): RunModel => {
  const files = Object.fromEntries(
    Object.entries(run.report.files).map(([name, file]) => {
      const { source: _source, ...rest } = file;
      return [name, rest];
    }),
  );
  return { ...run, report: { ...run.report, files } } as RunModel;
};

const withoutReplacement = (run: RunModel, id: string): RunModel => ({
  ...run,
  mutants: run.mutants.map((m) => (m.id === id ? { ...m, replacement: undefined } : m)),
});

describe("Specimen change box without source", () => {
  it("24.8 no source shows the label, original line unavailable and, with a replacement, replacement: <replacement> in a code element, and no row", () => {
    const { container } = open("m6", withoutSource(fixtureRun()));
    const el = section(container);
    expect(el.querySelector(".specimen__where")?.textContent).toBe("src/price.ts · line 2");
    expect(paragraphs(el)).toContain("original line unavailable");
    const replacement = [...el.querySelectorAll("p")].find((p) =>
      p.textContent?.startsWith("replacement: "),
    );
    expect(replacement?.textContent).toBe("replacement: n > 11");
    expect(replacement?.querySelector("code")?.textContent).toBe("n > 11");
    expect(el.querySelectorAll("tr").length).toBe(0);
  });

  it("24.8 no replacement shows the removed lines and mutated line unavailable", () => {
    const { container } = open("m6", withoutReplacement(fixtureRun(), "m6"));
    const el = section(container);
    expect(paragraphs(el)).toContain("mutated line unavailable");
    const signs = [...el.querySelectorAll("tr.specimen__change-row")].map(
      (r) => r.querySelectorAll("td")[1]?.textContent,
    );
    expect(signs.filter((s) => s === "-").length).toBe(1);
    expect(signs.filter((s) => s === "+").length).toBe(0);
    expect(el.querySelectorAll("del").length).toBe(0);
  });
});
