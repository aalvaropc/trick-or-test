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

const notCounted = (run: RunModel, id: string): RunModel => ({
  ...run,
  mutants: run.mutants.map((m) => (m.id === id ? { ...m, state: "not-counted" as const } : m)),
});

const withWitness = (run: RunModel): RunModel => {
  const witnesses = {
    ...(run.verdict?.witnesses ?? {}),
    m6: {
      from: "src/price.ts",
      export: "price",
      args: [{ n: 1 }],
      expected: { b: 1, a: 2 },
      mutatedOutcome: { kind: "value", value: { a: 2, b: 9 } },
    },
  };
  return { ...run, verdict: { ...run.verdict, witnesses } } as unknown as RunModel;
};

const withoutSource = (run: RunModel): RunModel => {
  const files = Object.fromEntries(
    Object.entries(run.report.files).map(([name, file]) => {
      const { source: _source, ...rest } = file as Record<string, unknown>;
      return [name, rest];
    }),
  );
  return { ...run, report: { ...run.report, files } } as unknown as RunModel;
};

describe("Specimen polish markup", () => {
  it("23.8 the inner frame wraps the creature inside the outer frame", () => {
    const { container } = open("m6", fixtureRun());
    const outer = container.querySelector(".specimen__creature") as HTMLElement;
    const inner = outer.querySelector(":scope > .specimen__creature-inner") as HTMLElement;
    expect(inner).not.toBeNull();
    expect(outer.childElementCount).toBe(1);
    expect(inner.querySelector('svg[role="img"]')).not.toBeNull();
  });

  it("23.8 a bug that is not counted draws no inner frame and an empty outer frame", () => {
    const { container } = open("m6", notCounted(fixtureRun(), "m6"));
    expect(container.querySelector(".specimen__creature-inner")).toBeNull();
    expect(container.querySelector(".specimen__creature:empty")).not.toBeNull();
  });

  it("23.9 the caption carries data-state from the state of the bug", () => {
    expect(
      open("m6", fixtureRun())
        .container.querySelector(".specimen__caption")
        ?.getAttribute("data-state"),
    ).toBe("survivor");
    cleanup();
    expect(
      open("m4", fixtureRun())
        .container.querySelector(".specimen__caption")
        ?.getAttribute("data-state"),
    ).toBe("in-the-dark");
  });

  it("24.12 p.specimen__where is the first child of .specimen__change-box", () => {
    const { container } = open("m6", fixtureRun());
    const boxes = container.querySelectorAll(".specimen__change-box");
    expect(boxes.length).toBe(1);
    const first = boxes[0]?.firstElementChild;
    expect(first?.tagName).toBe("P");
    expect(first?.classList.contains("specimen__where")).toBe(true);
    expect(boxes[0]?.querySelectorAll("tr.specimen__change-row").length).toBeGreaterThan(0);
  });

  it("24.12 with no source the label is still the first child and the notice follows it in the box", () => {
    const { container } = open("m6", withoutSource(fixtureRun()));
    const box = container.querySelector(".specimen__change-box") as HTMLElement;
    expect(box.firstElementChild?.classList.contains("specimen__where")).toBe(true);
    expect(box.querySelector(".specimen__change-note")?.textContent).toBe(
      "original line unavailable",
    );
  });

  it("25.7 the confirmation sentence is the third child of .specimen__proof-columns", () => {
    const { container } = open("m6", withWitness(fixtureRun()));
    const columns = container.querySelector(".specimen__proof-columns") as HTMLElement;
    expect(columns.children.length).toBe(3);
    expect(columns.children[0]?.classList.contains("witness__input")).toBe(true);
    expect(columns.children[1]?.classList.contains("witness__table")).toBe(true);
    expect(columns.children[2]?.classList.contains("witness__note")).toBe(true);
    expect(container.querySelectorAll(".witness__note").length).toBe(1);
  });
});
