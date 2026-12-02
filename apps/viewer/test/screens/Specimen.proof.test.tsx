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

const open = (model: RunModel) =>
  render(
    <RunProvider>
      <Loader model={model} />
      <Specimen mutantId="m6" />
    </RunProvider>,
  );

const withWitness = (extra: Record<string, unknown> | undefined): RunModel => {
  const run = fixtureRun();
  const witnesses = { ...(run.verdict?.witnesses ?? {}) } as Record<string, unknown>;
  delete witnesses.m6;
  if (extra !== undefined) {
    witnesses.m6 = { from: "src/price.ts", export: "price", args: [{ n: 1 }], ...extra };
  }
  return { ...run, verdict: { ...run.verdict, witnesses } } as unknown as RunModel;
};

const proof = (container: HTMLElement): HTMLElement | null =>
  [...container.querySelectorAll<HTMLElement>("section.specimen__section")].find(
    (s) => s.querySelector("h2")?.textContent === "The proof",
  ) ?? null;

const required = (el: HTMLElement | null): HTMLElement => {
  if (el === null) throw new Error("The proof is not drawn");
  return el;
};

const TABLE = {
  expected: { b: 1, a: 2, c: 3 },
  mutatedOutcome: { kind: "value", value: { a: 2, b: 9, c: 3 } },
};
const SENTENCE = "The spec's answer was confirmed by running the original code.";

describe("Specimen the proof", () => {
  it("25.1 the section holds the heading, One input, two answers., the input, the table and the sentence The spec's answer was confirmed by running the original code., in that order", () => {
    const section = required(proof(open(withWitness(TABLE)).container));
    const parts = [
      section.querySelector("h2"),
      section.querySelector(".specimen__proof-opening"),
      section.querySelector(".witness__input"),
      section.querySelector("table.witness__table"),
      section.querySelector(".witness__note"),
    ];
    expect(parts.map((p) => p?.textContent?.slice(0, 20))).toEqual([
      "The proof",
      "One input, two answe",
      "The inputprice(\n  {\n",
      "FieldSpec saysBug gi",
      "The spec's answer wa",
    ]);
    expect(section.querySelector(".witness__note")?.textContent).toBe(SENTENCE);
    for (let i = 1; i < parts.length; i++) {
      const before = parts[i - 1] as Element;
      const after = parts[i] as Element;
      expect(before.compareDocumentPosition(after) & Node.DOCUMENT_POSITION_FOLLOWING).not.toBe(0);
    }
  });

  it("25.1 no witness draws no section and keeps the other sections", () => {
    const { container } = open(withWitness(undefined));
    expect(proof(container)).toBeNull();
    const titles = [...container.querySelectorAll("section.specimen__section h2")].map(
      (h) => h.textContent,
    );
    expect(titles).toContain("The bug");
  });

  it("25.2 the input label is The input and the call is the one of the Landing", () => {
    const section = required(proof(open(withWitness(TABLE)).container));
    expect(section.querySelector(".witness__label")?.textContent).toBe("The input");
    expect(section.querySelector("pre.witness__code code")?.textContent).toBe(
      'price(\n  {\n    "n": 1\n  }\n)',
    );
    const heads = [...section.querySelectorAll("thead th")].map((th) => th.textContent);
    expect(heads).toEqual(["Field", "Spec says", "Bug gives", "Differs"]);
  });

  it("25.3 one row per key in key order and the not-equal mark only on a differing row", () => {
    const section = required(proof(open(withWitness(TABLE)).container));
    const rows = [...section.querySelectorAll("tbody tr")].map((tr) =>
      [...tr.children].map((c) => c.textContent),
    );
    expect(rows).toEqual([
      ["b", "1", "9", "≠"],
      ["a", "2", "2", ""],
      ["c", "3", "3", ""],
    ]);
  });

  it("25.4 a non-object side shows two labelled lines Spec says and Bug gives", () => {
    const section = required(
      proof(
        open(withWitness({ expected: 5, mutatedOutcome: { kind: "value", value: 6 } })).container,
      ),
    );
    expect(section.querySelector("table")).toBeNull();
    const lines = [...section.querySelectorAll(".witness__answer")].map((p) => p.textContent);
    expect(lines).toEqual(["Spec says 5", "Bug gives 6"]);
  });

  it("25.4 an error, a timeout and a missing outcome render three distinct texts", () => {
    const bugLine = (outcome: Record<string, unknown>): string | null | undefined => {
      const { container } = open(withWitness({ expected: 1, mutatedOutcome: outcome }));
      const text = required(proof(container)).querySelectorAll(".witness__answer")[1]?.textContent;
      cleanup();
      return text;
    };
    expect(bugLine({ kind: "error", className: "Boom" })).toBe("Bug gives throws: Boom");
    expect(bugLine({ kind: "timeout", message: "after 5s" })).toBe("Bug gives timed out: after 5s");
    expect(bugLine({ kind: "no-outcome", message: "not run" })).toBe(
      "Bug gives no outcome: not run",
    );
  });

  it("25.5 a witness with no mutatedOutcome shows no Bug gives, no cell and no placeholder", () => {
    const section = required(proof(open(withWitness({ expected: { a: 1 } })).container));
    expect(section.textContent).not.toContain("Bug gives");
    expect(section.querySelector("td")).toBeNull();
    expect(section.querySelector("table")).toBeNull();
    expect([...section.querySelectorAll(".witness__answer")].map((p) => p.textContent)).toEqual([
      'Spec says {"a":1}',
    ]);
    expect(section.querySelector(".witness__note")?.textContent).toBe(SENTENCE);
  });
});
