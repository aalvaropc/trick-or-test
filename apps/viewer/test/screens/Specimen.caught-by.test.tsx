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

type Options = {
  baseline?: unknown[] | undefined;
  killing?: string[];
  killClass?: string | undefined;
  status?: string;
};

// m7 is the killed planted bug of the fixture (Killed, killing test t1, class both).
const build = (o: Options): RunModel => {
  const run = fixtureRun();
  const verdict = { ...run.verdict } as Record<string, unknown>;
  if (o.baseline === undefined) delete verdict.baselineTests;
  else verdict.baselineTests = o.baseline;
  const mutants = run.mutants.map((m) => {
    if (m.id !== "m7") return m;
    const entry = { ...m.verdictEntry } as Record<string, unknown>;
    if (o.killing !== undefined) entry.killingTests = o.killing;
    if ("killClass" in o) entry.killClass = o.killClass;
    return {
      ...m,
      reportStatus: o.status ?? m.reportStatus,
      verdictEntry: entry,
    };
  });
  const files = JSON.parse(JSON.stringify(run.report.files)) as RunModel["report"]["files"];
  for (const file of Object.values(files)) {
    for (const m of file.mutants) if (m.id === "m7") m.killedBy = [];
  }
  return { ...run, verdict, mutants, report: { ...run.report, files } } as unknown as RunModel;
};

const caught = (container: HTMLElement): HTMLElement | null =>
  [...container.querySelectorAll<HTMLElement>("section.specimen__section")].find(
    (s) => s.querySelector("h2")?.textContent === "What caught it",
  ) ?? null;

const required = (el: HTMLElement | null): HTMLElement => {
  if (el === null) throw new Error("the section is not drawn");
  return el;
};

const BASE = [
  { id: "a.test.ts::one", kind: "example" },
  { id: "a.test.ts::two", kind: "property" },
  { id: "a.test.ts::three", kind: "example" },
  { id: "b.test.ts::four", kind: "example" },
  { id: "loose", kind: "property" },
];

const texts = (root: ParentNode, selector: string): (string | null)[] =>
  [...root.querySelectorAll(selector)].map((e) => e.textContent);

describe("Specimen what caught it", () => {
  it("26.5 the section What caught it appears for a killed bug with the sentence K of the N tests failed with the bug in place.", () => {
    const model = build({ baseline: BASE, killing: ["a.test.ts::one", "b.test.ts::four"] });
    const section = required(caught(open(model, "m7").container));
    expect(section.querySelector(".specimen__caught-sentence")?.textContent).toBe(
      "2 of the 5 tests failed with the bug in place.",
    );
    cleanup();
    expect(caught(open(model, "m6").container)).toBeNull();
  });

  it("26.6 groups read <file> · K of its M tests with each name and its Test kind", () => {
    const model = build({
      baseline: BASE,
      killing: ["a.test.ts::one", "b.test.ts::four", "a.test.ts::two", "loose"],
    });
    const section = required(caught(open(model, "m7").container));
    expect(texts(section, ".specimen__test-file")).toEqual([
      "a.test.ts · 2 of its 3 tests",
      "b.test.ts · 1 of its 1 tests",
      "1 of its 1 tests",
    ]);
    expect(texts(section, ".specimen__test-row")).toEqual([
      "oneexample test",
      "twoproperty test",
      "fourexample test",
      "looseproperty test",
    ]);
    expect(texts(section, ".specimen__test-code")).toEqual(["one", "two", "four", "loose"]);
  });

  it("26.6 at most 50 names and the remainder sentence", () => {
    const names = Array.from({ length: 51 }, (_, i) => `f.test.ts::t${i}`);
    const base = names.map((id) => ({ id, kind: "example" }));
    const one = required(caught(open(build({ baseline: base, killing: names }), "m7").container));
    expect(one.querySelectorAll(".specimen__test-code")).toHaveLength(50);
    expect(one.querySelector(".specimen__hidden-note")?.textContent).toBe(
      "1 more test is not shown.",
    );
    cleanup();
    const more = [...names, "f.test.ts::t51", "f.test.ts::t52"];
    const base3 = more.map((id) => ({ id, kind: "example" }));
    const three = required(caught(open(build({ baseline: base3, killing: more }), "m7").container));
    expect(three.querySelectorAll(".specimen__test-code")).toHaveLength(50);
    expect(three.querySelector(".specimen__hidden-note")?.textContent).toBe(
      "3 more tests are not shown.",
    );
    cleanup();
    const exact = required(
      caught(open(build({ baseline: base, killing: names.slice(0, 50) }), "m7").container),
    );
    expect(exact.querySelector(".specimen__hidden-note")).toBeNull();
  });

  it("26.7 the kill class sentence", () => {
    const read = (killClass: string | undefined): string | null | undefined => {
      const model = build({ baseline: BASE, killing: ["loose"], killClass });
      const text = required(caught(open(model, "m7").container)).querySelector(
        ".specimen__kill-class-note",
      )?.textContent;
      cleanup();
      return text;
    };
    expect(read("both")).toBe("Caught by both kinds of test.");
    expect(read("properties-only")).toBe("Caught by property tests only.");
    expect(read("examples-only")).toBe("Caught by example tests only.");
    expect(read("unattributed")).toBeUndefined();
    expect(read(undefined)).toBeUndefined();
  });

  it("26.8 K equal to 0 reads the Timeout paragraph or No test names were recorded.", () => {
    const none = required(
      caught(open(build({ baseline: BASE, killing: [], status: "Killed" }), "m7").container),
    );
    expect(none.querySelector(".specimen__no-names")?.textContent).toBe(
      "No test names were recorded.",
    );
    expect(none.querySelector(".specimen__caught-sentence")).toBeNull();
    expect(none.querySelector(".specimen__test-file")).toBeNull();
    cleanup();
    const timeout = required(
      caught(open(build({ baseline: BASE, killing: [], status: "Timeout" }), "m7").container),
    );
    expect(timeout.querySelector(".specimen__no-names")?.textContent).toBe(
      "The suite timed out with the bug in place.",
    );
  });

  it("26.12 no baselineTests drops the top sentence", () => {
    const model = build({ baseline: undefined, killing: ["a.test.ts::one", "a.test.ts::two"] });
    const section = required(caught(open(model, "m7").container));
    expect(section.querySelector(".specimen__caught-sentence")).toBeNull();
    expect(texts(section, ".specimen__test-file")).toEqual(["a.test.ts"]);
    expect(section.querySelector(".specimen__test-kind")).toBeNull();
    expect(section.textContent).not.toContain("of its");
  });
});
