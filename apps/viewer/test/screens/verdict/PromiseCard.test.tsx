import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { SealEntry } from "../../../src/bestiary/coverage.js";
import type { RunModel } from "../../../src/loader/run-model.js";
import type { CardChoice } from "../../../src/screens/verdict/card.js";
import { PromiseCard } from "../../../src/screens/verdict/PromiseCard.js";
import { baselineTest, mutant, runModel } from "./model-fixtures.js";

afterEach(cleanup);

const tableWitness = {
  args: [1],
  expected: { total: 10, tax: 2 },
  mutatedOutcome: { kind: "value", value: { total: 10, tax: 3 } },
};
const textWitness = {
  args: [],
  expected: 5,
  mutatedOutcome: { kind: "value", value: 6 },
};

type Options = {
  state?: "survivor" | "in-the-dark" | "killed";
  kind?: 1 | 2;
  moreUnguarded?: number;
  killingTests?: string[];
  description?: string;
  witness?: unknown;
  text?: string;
  requirements?: { requirement: number; title: string }[];
};

function build(options: Options = {}): { model: RunModel; choice: CardChoice } {
  const m = mutant("m", { requirement: "7.4", state: options.state ?? "survivor", line: 7 });
  (m as { verdictEntry: unknown }).verdictEntry =
    options.killingTests === undefined
      ? undefined
      : { id: "m", status: "Killed", killingTests: options.killingTests };
  const base = runModel({
    mutants: [m],
    baselineTests: ["t1", "t2", "t3", "t4"].map((id) => baselineTest(id)),
    ...(options.requirements === undefined ? {} : { requirements: options.requirements }),
  });
  if (options.witness !== undefined && base.verdict !== undefined) {
    (base.verdict as { witnesses: unknown }).witnesses = { m: options.witness };
  }
  const model = {
    ...base,
    report: {
      files: {
        "src/cart.ts": {
          language: "typescript",
          source: "",
          mutants: [
            {
              id: "m",
              mutatorName: "SpecMutant",
              status: "Survived",
              location: { start: { line: 7, column: 1 }, end: { line: 7, column: 2 } },
              ...(options.description === undefined ? {} : { description: options.description }),
            },
          ],
        },
      },
    },
  } as unknown as RunModel;
  const entry: SealEntry = {
    criterion: "7.4",
    status: options.kind === 2 ? "guarded" : "unguarded",
    ...(options.kind === 2 ? {} : { survivors: [] }),
    ...(options.text === undefined ? {} : { text: options.text }),
  } as SealEntry;
  const choice: CardChoice = {
    kind: options.kind ?? 1,
    mutant: m,
    entry,
    moreUnguarded: options.moreUnguarded ?? 0,
  };
  return { model, choice };
}

const draw = (options: Options = {}) => {
  const { model, choice } = build(options);
  return render(<PromiseCard model={model} choice={choice} />).container;
};

const full: Options = {
  killingTests: [],
  description: "Rounds tax down",
  witness: tableWitness,
  text: "Tax is rounded up.",
  requirements: [{ requirement: 7, title: "Tax and Total" }],
};

describe("PromiseCard", () => {
  it("15.4 the parts come in the order of the requirement and a part with no source is not drawn", () => {
    const c = draw(full);
    const article = c.querySelector("article.verdict__card");
    const order = [
      ".specimen__plate",
      ".verdict__card-state",
      ".verdict__card-cta",
      ".verdict__card-head",
      ".verdict__card-text",
      ".verdict__card-bug",
      ".verdict__proof",
      ".verdict__card-failed",
    ].map((selector) => {
      const el = article?.querySelector(selector);
      expect(el, selector).not.toBeNull();
      return el as Element;
    });
    for (let i = 1; i < order.length; i++) {
      const before = order[i - 1] as Element;
      const after = order[i] as Element;
      expect(before.compareDocumentPosition(after) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    }
    const bare = draw({});
    expect(bare.querySelector(".verdict__card-text")).toBeNull();
    expect(bare.querySelector(".verdict__card-bug")).toBeNull();
  });

  it("15.4 the creature is inside .specimen__plate and the state text is p.verdict__card-state with span.verdict__card-state-word", () => {
    const c = draw(full);
    const svg = c.querySelector(".specimen__plate svg");
    expect(svg?.getAttribute("width")).toBe("320");
    expect(svg?.getAttribute("height")).toBe("320");
    const state = c.querySelector("p.verdict__card-state");
    expect(state?.textContent).toBe("Oathbreaker · survived");
    expect(state?.querySelector("span.verdict__card-state-word")?.textContent).toBe("survived");
    expect(draw({ state: "in-the-dark" }).querySelector(".verdict__card-state")?.textContent).toBe(
      "Oathbreaker · no test runs this code",
    );
  });

  it("15.4 the link Open the autopsy points to the mutant hash", () => {
    const link = draw(full).querySelector("a.verdict__card-cta");
    expect(link?.textContent).toBe("Open the autopsy");
    expect(link?.getAttribute("href")).toBe("#/mutant/m");
  });

  it("15.4 the Seal id text and the Requirement line are separate elements", () => {
    const c = draw(full);
    expect(c.querySelector(".verdict__card-head svg.seal__drawing")).not.toBeNull();
    expect(c.querySelector(".verdict__card-id")?.textContent).toBe("7.4 unguarded");
    expect(c.querySelector(".verdict__card-req")?.textContent).toBe("Requirement 7, Tax and Total");
  });

  it("15.4 the proof is a table with Field, Spec says and Bug gives, or two labelled lines", () => {
    const table = draw(full).querySelector("table.verdict__proof");
    const heads = Array.from(table?.querySelectorAll("thead th") ?? []).map((th) => th.textContent);
    expect(heads).toEqual(["Field", "Spec says", "Bug gives"]);
    const cells = Array.from(table?.querySelectorAll("tbody tr")[0]?.children ?? []).map(
      (cell) => cell.textContent,
    );
    expect(cells).toEqual(["tax", "2", "3"]);
    expect(table?.querySelectorAll("tbody tr")).toHaveLength(1);
    const lines = draw({ witness: textWitness }).querySelectorAll("p.verdict__proof-line");
    expect(Array.from(lines).map((p) => p.textContent)).toEqual(["Spec says 5", "Bug gives 6"]);
  });

  it("15.2 the note under the Seal", () => {
    const one = draw({ moreUnguarded: 1 }).querySelector(".verdict__card-note");
    expect(one?.textContent).toBe("1 more unguarded promise is in the list below.");
    const many = draw({ moreUnguarded: 3 }).querySelector(".verdict__card-note");
    expect(many?.textContent).toBe("3 more unguarded promises are in the list below.");
    expect(draw({ moreUnguarded: 0 }).querySelector(".verdict__card-note")).toBeNull();
  });

  it("15.3 the case 2 line", () => {
    const c = draw({ kind: 2, state: "killed" });
    expect(c.querySelector(".verdict__card-note")?.textContent).toBe(
      "Guarded since the previous run.",
    );
    expect(c.querySelector(".verdict__card-id")?.textContent).toBe("7.4 guarded");
    expect(c.querySelector(".verdict__card-state")?.textContent).toBe("Oathbreaker · killed");
  });

  it("15.6 K of N carries data-tone bad at 0 and good otherwise", () => {
    const zero = draw({ killingTests: [] }).querySelector(".verdict__card-failed");
    expect(zero?.textContent).toBe("0 of 4");
    expect(zero?.getAttribute("data-tone")).toBe("bad");
    const two = draw({ killingTests: ["t1", "t2"] }).querySelector(".verdict__card-failed");
    expect(two?.textContent).toBe("2 of 4");
    expect(two?.getAttribute("data-tone")).toBe("good");
  });

  it("15.1 no card is drawn in case 3", () => {
    const { model } = build();
    const { container } = render(<PromiseCard model={model} choice={undefined} />);
    expect(container.innerHTML).toBe("");
  });
});
