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

const open = (model: RunModel, id: string) =>
  render(
    <RunProvider>
      <Loader model={model} />
      <Specimen mutantId={id} />
    </RunProvider>,
  );

type Claim = { criterion: string; outcome?: string };
const test = (id: string, kind: string, claims: Claim[]) => ({ id, kind, claims });

const withBaseline = (baselineTests: unknown[] | undefined, killing?: string[]): RunModel => {
  const run = fixtureRun();
  const verdict = { ...run.verdict } as Record<string, unknown>;
  if (baselineTests === undefined) delete verdict.baselineTests;
  else verdict.baselineTests = baselineTests;
  const mutants = run.mutants.map((m) =>
    killing !== undefined && m.verdictEntry !== undefined
      ? { ...m, verdictEntry: { ...m.verdictEntry, killingTests: killing } }
      : m,
  );
  return { ...run, verdict, mutants } as unknown as RunModel;
};

const section = (container: HTMLElement): HTMLElement | null =>
  [...container.querySelectorAll<HTMLElement>("section.specimen__section")].find(
    (s) => s.querySelector("h2")?.textContent === "Tests that say they check it",
  ) ?? null;

const required = (el: HTMLElement | null): HTMLElement => {
  if (el === null) throw new Error("the section is not drawn");
  return el;
};

const texts = (root: ParentNode, selector: string): (string | null)[] =>
  [...root.querySelectorAll(selector)].map((e) => e.textContent);

describe("Specimen the tests that say they check it", () => {
  it("26.1 the section is absent without a planted bug or without a claim, and its sentence reads for 0, 1 and N tests", () => {
    // m6 is the planted bug of promise 2.1 in the fixture; m1 is a stray.
    const noClaim = withBaseline([test("a.test.ts::x", "example", [{ criterion: "9.9" }])]);
    expect(section(open(noClaim, "m6").container)).toBeNull();
    cleanup();
    const claimed = withBaseline([test("a.test.ts::x", "example", [{ criterion: "2.1" }])]);
    expect(section(open(claimed, "m1").container)).toBeNull();
    cleanup();
    expect(
      required(section(open(claimed, "m6").container)).querySelector(".specimen__claim-intro")
        ?.textContent,
    ).toBe("1 test has a note that names promise 2.1.");
    cleanup();
    const many = withBaseline([
      test("a.test.ts::x", "example", [{ criterion: "2.1" }]),
      test("a.test.ts::y", "property", [{ criterion: "2.1" }]),
      test("a.test.ts::z", "example", [{ criterion: "3.1" }]),
    ]);
    expect(
      required(section(open(many, "m6").container)).querySelector(".specimen__claim-intro")
        ?.textContent,
    ).toBe("2 tests have a note that names promise 2.1.");
  });

  it("26.2 a Test box holds <file> · <Test kind>, the name, Its note names <ids> with the id of the bug in its own element, and the sentences, each as its own element", () => {
    const model = withBaseline([
      test("tests/a.test.ts::adds up::deep", "property", [
        { criterion: "1.1", outcome: "held" },
        { criterion: "2.1", outcome: "held" },
      ]),
    ]);
    const box = required(section(open(model, "m6").container)).querySelector(
      "li.specimen__test-box",
    ) as HTMLElement;
    expect(texts(box, ".specimen__test-file")).toEqual(["tests/a.test.ts · property test"]);
    expect(texts(box, ".specimen__test-name code")).toEqual(["adds up::deep"]);
    expect(box.querySelector(".specimen__claim-ids")?.textContent).toBe("Its note names 1.1, 2.1");
    expect(texts(box, ".specimen__claim-id")).toEqual(["2.1"]);
    expect(box.querySelector(".specimen__claim-id")?.tagName).toBe("CODE");
    expect(texts(box, ".specimen__claim-sentence")).toEqual(["Its claim on 2.1 held."]);
    expect(texts(box, ".specimen__claim-note")).toEqual(["It passed with this bug in place."]);
  });

  it("26.2 an id with no :: shows the Test kind alone and the whole id as the name", () => {
    const model = withBaseline([test("plain", "example", [{ criterion: "2.1" }])]);
    const box = required(section(open(model, "m6").container));
    expect(texts(box, ".specimen__test-file")).toEqual(["example test"]);
    expect(texts(box, ".specimen__test-name")).toEqual(["plain"]);
  });

  it("26.3 the Claim sentence follows the first claim", () => {
    const model = withBaseline([
      test("f.ts::a", "example", [
        { criterion: "2.1", outcome: "not-held" },
        { criterion: "2.1", outcome: "held" },
      ]),
      test("f.ts::b", "example", [{ criterion: "2.1", outcome: "held" }]),
      test("f.ts::c", "example", [{ criterion: "2.1" }]),
    ]);
    expect(
      texts(required(section(open(model, "m6").container)), ".specimen__claim-sentence"),
    ).toEqual([
      "Its claim on 2.1 did not hold.",
      "Its claim on 2.1 held.",
      "Its claim on 2.1 was not checked.",
    ]);
  });

  it("26.4 the Claim sentence of a claim that did not hold alone has data-outcome not-held, and the Bug and Others sentences have no such attribute", () => {
    const model = withBaseline([
      test("f.ts::a", "example", [{ criterion: "2.1", outcome: "not-held" }]),
    ]);
    const box = required(section(open(model, "m6").container));
    const claim = box.querySelector(".specimen__claim-sentence");
    expect(claim?.getAttribute("data-outcome")).toBe("not-held");
    const notes = [...box.querySelectorAll(".specimen__claim-note")];
    expect(notes.map((n) => n.textContent)).toEqual([
      "It passed with this bug in place.",
      "No test caught the bug.",
    ]);
    for (const note of notes) expect(note.hasAttribute("data-outcome")).toBe(false);
  });

  it("26.4 the cross is drawn by a style rule and is not an svg", () => {
    const model = withBaseline([
      test("f.ts::a", "example", [{ criterion: "2.1", outcome: "not-held" }]),
    ]);
    const box = required(section(open(model, "m6").container));
    expect(box.querySelector("svg")).toBeNull();
    expect(box.querySelector(".specimen__claim-sentence")?.textContent).toBe(
      "Its claim on 2.1 did not hold.",
    );
  });

  it("26.12 no baselineTests drops the Test kind", () => {
    const model = withBaseline(undefined);
    const { container } = open(model, "m6");
    expect(section(container)).toBeNull();
    expect(container.textContent).not.toContain("property test");
    expect(container.textContent).not.toContain("example test");
  });
});
