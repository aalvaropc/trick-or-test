import { describe, expect, it } from "vitest";
import type { SealEntry } from "../../../src/bestiary/coverage.js";
import type { TimelineEntry } from "../../../src/hunt/timeline.js";
import type { RunModel } from "../../../src/loader/run-model.js";
import { type CardChoice, cardView, chooseCard } from "../../../src/screens/verdict/card.js";
import { baselineTest, mutant, runModel } from "./model-fixtures.js";

const unguarded = (criterion: string): SealEntry => ({
  criterion,
  status: "unguarded",
  survivors: [],
});
const guarded = (criterion: string): SealEntry => ({ criterion, status: "guarded" });
const entryAt = (ids: string[]): TimelineEntry => ({
  time: "2025-01-01T00:00:00Z",
  gitCommit: "abc",
  newlyKilledIds: ids,
  survivors: 0,
});

describe("chooseCard", () => {
  it("15.1 case 1 names the first unguarded promise in coverage order that has a bug that got through, and its first survivor", () => {
    const mutants = [
      mutant("a", { requirement: "2.1", state: "survivor" }),
      mutant("b", { requirement: "1.1", state: "survivor" }),
      mutant("c", { requirement: "1.1", state: "survivor" }),
    ];
    const choice = chooseCard([unguarded("1.1"), unguarded("2.1")], mutants, []);
    expect(choice?.kind).toBe(1);
    expect(choice?.entry.criterion).toBe("1.1");
    expect(choice?.mutant.id).toBe("b");
  });

  it("15.1 case 1 takes the first planted bug in the dark when the promise has no survivor", () => {
    const mutants = [
      mutant("k", { requirement: "1.1", state: "killed" }),
      mutant("d1", { requirement: "1.1", state: "in-the-dark" }),
      mutant("d2", { requirement: "1.1", state: "in-the-dark" }),
    ];
    const choice = chooseCard([unguarded("1.1")], mutants, []);
    expect(choice?.mutant.id).toBe("d1");
  });

  it("15.1 an unguarded promise with no bug that got through is skipped", () => {
    const mutants = [
      mutant("k", { requirement: "1.1", state: "killed" }),
      mutant("s", { requirement: "2.1", state: "survivor" }),
    ];
    const choice = chooseCard([unguarded("1.1"), unguarded("2.1")], mutants, []);
    expect(choice?.entry.criterion).toBe("2.1");
    expect(choice?.mutant.id).toBe("s");
  });

  it("15.1 case 2 needs two timeline entries and a newly killed planted bug of a guarded promise", () => {
    const mutants = [mutant("k", { requirement: "1.1", state: "killed" })];
    const coverage = [guarded("1.1")];
    expect(chooseCard(coverage, mutants, [entryAt(["k"])])).toBeUndefined();
    const choice = chooseCard(coverage, mutants, [entryAt([]), entryAt(["k"])]);
    expect(choice?.kind).toBe(2);
    expect(choice?.mutant.id).toBe("k");
    expect(choice?.moreUnguarded).toBe(0);
  });

  it("15.1 case 2 takes the first in coverage order and, on a tie, in newlyKilledIds order", () => {
    const mutants = [
      mutant("x", { requirement: "2.1", state: "killed" }),
      mutant("y1", { requirement: "1.1", state: "killed" }),
      mutant("y2", { requirement: "1.1", state: "killed" }),
    ];
    const timeline = [entryAt([]), entryAt(["x", "y2", "y1"])];
    const choice = chooseCard([guarded("1.1"), guarded("2.1")], mutants, timeline);
    expect(choice?.mutant.id).toBe("y2");
  });

  it("15.1 case 3 gives no card", () => {
    const mutants = [mutant("k", { requirement: "1.1", state: "killed" })];
    expect(chooseCard([guarded("1.1")], mutants, [entryAt([]), entryAt([])])).toBeUndefined();
    expect(chooseCard([unguarded("1.1")], mutants, [entryAt([]), entryAt(["k"])])).toBeUndefined();
    expect(chooseCard([], [], [])).toBeUndefined();
  });

  it("15.2 one more and M more unguarded promises read as specified", () => {
    const mutants = [
      mutant("a", { requirement: "1.1" }),
      mutant("b", { requirement: "2.1" }),
      mutant("c", { requirement: "3.1" }),
    ];
    const two = chooseCard([unguarded("1.1"), unguarded("2.1")], mutants, []);
    const three = chooseCard([unguarded("1.1"), unguarded("2.1"), unguarded("3.1")], mutants, []);
    const one = chooseCard([unguarded("1.1")], mutants, []);
    const view = (choice: CardChoice | undefined) => {
      if (choice === undefined) throw new Error("no card");
      return cardView(runModel({ mutants }), choice).note;
    };
    expect(view(two)).toBe("1 more unguarded promise is in the list below.");
    expect(view(three)).toBe("2 more unguarded promises are in the list below.");
    expect(view(one)).toBeUndefined();
  });

  it("15.3 case 2 carries the line Guarded since the previous run.", () => {
    const mutants = [mutant("k", { requirement: "1.1", state: "killed" })];
    const choice = chooseCard([guarded("1.1")], mutants, [entryAt([]), entryAt(["k"])]);
    if (choice === undefined) throw new Error("no card");
    expect(cardView(runModel({ mutants }), choice).note).toBe("Guarded since the previous run.");
  });
});

const witness = {
  args: [1],
  expected: { total: 10, tax: 2 },
  mutatedOutcome: { kind: "value", value: { total: 10, tax: 3 } },
};

function withReport(model: RunModel, description: string | undefined): RunModel {
  return {
    ...model,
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
              ...(description === undefined ? {} : { description }),
            },
          ],
        },
      },
    },
  } as unknown as RunModel;
}

function build(options: {
  state?: "survivor" | "killed";
  killingTests?: string[];
  baseline?: boolean;
  description?: string;
  witnesses?: Record<string, unknown>;
  requirements?: { requirement: number; title: string }[];
  criterion?: string;
  text?: string;
}) {
  const m = mutant("m", {
    requirement: options.criterion ?? "7.4",
    state: options.state ?? "survivor",
    line: 7,
  });
  (m as { verdictEntry: unknown }).verdictEntry =
    options.killingTests === undefined
      ? undefined
      : { id: "m", status: "Killed", killingTests: options.killingTests };
  const base = runModel({
    mutants: [m],
    ...(options.baseline === false
      ? {}
      : { baselineTests: ["t1", "t2", "t3", "t4"].map((id) => baselineTest(id)) }),
    ...(options.requirements === undefined ? {} : { requirements: options.requirements }),
  });
  if (options.witnesses !== undefined && base.verdict !== undefined) {
    (base.verdict as { witnesses: unknown }).witnesses = options.witnesses;
  }
  const model = withReport(base, options.description);
  const entry: SealEntry = {
    criterion: options.criterion ?? "7.4",
    status: "unguarded",
    survivors: [],
    ...(options.text === undefined ? {} : { text: options.text }),
  };
  return { model, choice: { kind: 1, mutant: m, entry, moreUnguarded: 0 } satisfies CardChoice };
}

describe("cardView", () => {
  it("15.4 the view holds each part and omits a part whose source is absent", () => {
    const full = build({
      killingTests: ["t1"],
      description: "Rounds tax down",
      witnesses: { m: witness },
      text: "Tax is rounded up.",
      requirements: [{ requirement: 7, title: "Tax and Total" }],
    });
    const view = cardView(full.model, full.choice);
    expect(view.stateLine).toBe("Oathbreaker · survived");
    expect(view.autopsyHash).toBe("#/mutant/m");
    expect(view.idText).toBe("7.4 unguarded");
    expect(view.requirement).toBe("Requirement 7, Tax and Total");
    expect(view.criterionText).toBe("Tax is rounded up.");
    expect(view.bug).toBe("Rounds tax down");
    expect(view.where).toBe("src/cart.ts · line 7");
    expect(view.proof).toBeDefined();
    expect(view.failed).toBeDefined();

    const bare = build({ baseline: false });
    const empty = cardView(bare.model, bare.choice);
    expect(empty.criterionText).toBeUndefined();
    expect(empty.bug).toBeUndefined();
    expect(empty.proof).toBeUndefined();
    expect(empty.failed).toBeUndefined();
  });

  it("15.4 the description is read from the Mutation_Report entry of the mutant id", () => {
    const { model, choice } = build({ description: "From the report" });
    expect(cardView(model, choice).bug).toBe("From the report");
    expect("description" in choice.mutant).toBe(false);
  });

  it("15.4 the proof keeps only the rows that differ, or two texts when the view is not a table", () => {
    const table = build({ witnesses: { m: witness } });
    expect(cardView(table.model, table.choice).proof).toEqual({
      kind: "table",
      rows: [{ field: "tax", spec: "2", bug: "3" }],
    });
    const text = build({
      witnesses: { m: { args: [], expected: 5, mutatedOutcome: { kind: "value", value: 6 } } },
    });
    expect(cardView(text.model, text.choice).proof).toEqual({ kind: "text", spec: "5", bug: "6" });
  });

  it("15.4 Requirement n alone when the list holds no title", () => {
    const none = build({ criterion: "12.3" });
    expect(cardView(none.model, none.choice).requirement).toBe("Requirement 12");
    const other = build({ criterion: "12.3", requirements: [{ requirement: 7, title: "Tax" }] });
    expect(cardView(other.model, other.choice).requirement).toBe("Requirement 12");
    const dotless = build({ criterion: "5" });
    expect(cardView(dotless.model, dotless.choice).requirement).toBe("Requirement 5");
  });

  it("15.4 K of N reads the killing tests over the baseline tests", () => {
    const { model, choice } = build({ killingTests: ["t1", "t2"] });
    expect(cardView(model, choice).failed?.text).toBe("2 of 4");
  });

  it("15.6 the tone of K of N is bad at 0 and good otherwise", () => {
    const zero = build({ killingTests: [] });
    const one = build({ killingTests: ["t1"] });
    expect(cardView(zero.model, zero.choice).failed).toEqual({ text: "0 of 4", tone: "bad" });
    expect(cardView(one.model, one.choice).failed).toEqual({ text: "1 of 4", tone: "good" });
  });

  it("15.4 the state word of a planted bug in the dark and of a caught one", () => {
    const dark = build({});
    const darkChoice = {
      ...dark.choice,
      mutant: mutant("m", { requirement: "7.4", state: "in-the-dark" }),
    };
    expect(cardView(dark.model, darkChoice).stateLine).toBe("Oathbreaker · no test runs this code");
    const killed = build({ state: "killed" });
    expect(cardView(killed.model, killed.choice).stateLine).toBe("Oathbreaker · killed");
  });

  it("15.8 no value of the card comes from outside the open Run", () => {
    const a = build({
      killingTests: ["t1"],
      description: "Alpha bug",
      criterion: "3.2",
      text: "Alpha text",
      requirements: [{ requirement: 3, title: "Alpha title" }],
    });
    const b = build({
      killingTests: [],
      description: "Beta bug",
      criterion: "9.9",
      text: "Beta text",
      requirements: [{ requirement: 9, title: "Beta title" }],
    });
    const joined = (v: ReturnType<typeof cardView>) => JSON.stringify(v);
    expect(joined(cardView(a.model, a.choice))).not.toMatch(/Beta|9\.9/);
    expect(joined(cardView(b.model, b.choice))).not.toMatch(/Alpha|3\.2/);
    expect(joined(cardView(a.model, a.choice))).toContain("Alpha title");
  });
});
