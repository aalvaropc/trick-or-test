import type { Species } from "trick-or-test/report";
import { describe, expect, it } from "vitest";
import { creature } from "../../../src/bestiary/creature.js";
import {
  type BestiaryView,
  buildBestiaryView,
  type EntryView,
} from "../../../src/screens/bestiary/bestiary-view.js";
import { mutant, runModel } from "../verdict/model-fixtures.js";
import { demoRun, fixtureRun } from "../verdict-harness.js";

const SEVEN: readonly Species[] = [
  "Borderling",
  "Miscount",
  "Two-Face",
  "Hollow",
  "Impostor",
  "Oathbreaker",
  "Unclassified",
];
const STATES = ["survivor", "killed", "in-the-dark", "ghost"] as const;
const BUG = "oath-7.4-negative-discount-allowed";
const PROMISE_74 =
  "THE Price_Calculator SHALL return every Breakdown field as a non-negative integer.";

const entries = (view: BestiaryView): EntryView[] => view.groups.flatMap((g) => g.entries);
const entry = (view: BestiaryView, species: Species): EntryView => {
  const found = entries(view).find((e) => e.species === species);
  if (found === undefined) throw new Error(`no entry ${species}`);
  return found;
};
const glyphText = (svg: string): string | undefined =>
  /<text data-glyph="true"[^>]*>([^<]*)<\/text>/.exec(svg)?.[1];

const before = demoRun("before");
const after = demoRun("after");

describe("the Bestiary without a Run", () => {
  const view = buildBestiaryView(undefined, undefined);

  it("56.7 the same arguments give the same value", () => {
    expect(buildBestiaryView(undefined, undefined)).toEqual(view);
    expect(buildBestiaryView(before, "before")).toEqual(buildBestiaryView(before, "before"));
  });

  it("58.3 the Reading plate is an illustration of the Oathbreaker that survived, with no glyph", () => {
    expect(view.reading.line).toBe(
      "An Oathbreaker drawn as an illustration. No run is open, so it carries no glyph.",
    );
    expect(view.reading.plate).toEqual({
      species: "Oathbreaker",
      seed: "bestiary",
      state: "survivor",
      mutant: {},
      glyph: false,
    });
    expect(view.reading.caption).toEqual({
      species: "Oathbreaker",
      mark: { state: "survivor", word: "survived" },
      where: undefined,
    });
  });

  it("58.4 the key reads the illustration: no chip, no promise, the general glyph text", () => {
    const [body, eyes, glyph] = view.reading.key;
    expect(body?.title).toBe("The body: what kind of change");
    expect(body?.text).toBe(
      "A horned robe that carries a torn scroll is an Oathbreaker: the creature of a planted bug. It breaks one written promise. Each species has one body, at every size and in every state.",
    );
    expect(eyes?.title).toBe("The eyes, bones or mist: what the tests did");
    expect(eyes?.text).toBe(
      "Lit eyes: the bug survived. Every test passed with it in place. A skeleton, a solid mist shape and a dotted outline are the other three states.",
    );
    expect(glyph?.title).toBe("The glyph: the exact change");
    expect(glyph?.chip).toBeUndefined();
    expect(glyph?.promise).toBeUndefined();
    expect(glyph?.text).toBe(
      "On a planted bug, the glyph is the number of the promise it breaks. On a stray, it is the operator, value or call the change left behind. It is drawn only on large plates, as on the Autopsy.",
    );
  });

  it("59.9 every Species plate is an illustration and no entry holds Run content", () => {
    expect(entries(view).map((e) => e.species)).toEqual(SEVEN);
    for (const e of entries(view)) {
      expect(e.plate, e.species).toEqual({
        species: e.species,
        seed: "bestiary",
        state: "survivor",
        mutant: {},
        glyph: false,
      });
      expect(e.example, e.species).toBeUndefined();
      expect(e.counts, e.species).toBeUndefined();
      expect(e.glyph, e.species).toBeUndefined();
      expect(e.breaks, e.species).toBeUndefined();
      expect(e.files.runCode, e.species).toBeUndefined();
    }
  });

  it("60.3 the four State plates are illustrations and the cards hold no count", () => {
    expect(view.states.line).toBe(
      "An Oathbreaker drawn in each state, as an illustration. No run is open.",
    );
    expect(view.states.cards.map((c) => c.mark.state)).toEqual(STATES);
    for (const card of view.states.cards) {
      expect(card.plate).toEqual({
        species: "Oathbreaker",
        seed: "bestiary",
        state: card.mark.state,
        mutant: {},
        glyph: false,
      });
      expect(card.inThisRun).toBeUndefined();
    }
  });
});

describe("the Bestiary with a Run", () => {
  it("58.2 with the before run the Reading plate draws the planted bug of 7.4 that survived", () => {
    const view = buildBestiaryView(before, "before");
    expect(view.reading.line).toBe("The planted bug for promise 7.4, as the Autopsy draws it.");
    expect(view.reading.plate.species).toBe("Oathbreaker");
    expect(view.reading.plate.seed).toBe(BUG);
    expect(view.reading.plate.state).toBe("survivor");
    expect(view.reading.plate.glyph).toBe(true);
    expect(view.reading.plate.mutant.file).toBe("src/price.ts");
    expect(view.reading.plate.mutant.location?.start.line).toBe(24);
    expect(view.reading.plate.mutant.requirement).toBe("7.4");
    expect(view.reading.caption).toEqual({
      species: "Oathbreaker",
      mark: { state: "survivor", word: "survived" },
      where: "src/price.ts · line 24 · before the hunt",
    });
  });

  it("58.2 the caption names the run only when the Run_Origin exists", () => {
    expect(buildBestiaryView(before, undefined).reading.caption.where).toBe(
      "src/price.ts · line 24",
    );
    expect(buildBestiaryView(before, "after").reading.caption.where).toBe(
      "src/price.ts · line 24 · after the hunt",
    );
  });

  it("58.4 the third item names the promise and its text, then the sentence about strays", () => {
    const glyph = buildBestiaryView(before, "before").reading.key[2];
    expect(glyph?.chip).toBe("7.4");
    expect(glyph?.chipText).toBe("is the promise it breaks:");
    expect(glyph?.promise).toBe(PROMISE_74);
    expect(glyph?.text).toBe(
      "On a stray, the glyph is the operator, value or call the change left behind. It is drawn only on large plates, as on the Autopsy.",
    );
  });

  it("58.4 the second item follows the state drawn: in the after run every planted bug was killed", () => {
    const view = buildBestiaryView(after, "after");
    expect(view.reading.plate.state).toBe("killed");
    expect(view.reading.caption.mark).toEqual({ state: "killed", word: "killed" });
    expect(view.reading.key[1]?.text).toBe(
      "Bones: the bug was killed. At least one test failed with it in place. Lit eyes, a solid mist shape and a dotted outline are the other three states.",
    );
  });

  it("58.4 the second item of a planted bug in the dark", () => {
    const run = runModel({
      mutants: [
        mutant("k", { requirement: "1.1", state: "killed" }),
        mutant("d", { requirement: "1.2", state: "in-the-dark" }),
      ],
    });
    const view = buildBestiaryView(run, undefined);
    expect(view.reading.plate.seed).toBe("d");
    expect(view.reading.key[1]?.text).toBe(
      "A solid mist shape: no test runs the line the bug is on. Lit eyes, a skeleton and a dotted outline are the other three states.",
    );
    expect(view.reading.key[2]?.promise).toBeUndefined();
  });

  it("58.3 a run with no planted bug draws the illustration and says why", () => {
    const run = runModel({ mutants: [mutant("s", { state: "killed" })] });
    const view = buildBestiaryView(run, undefined);
    expect(view.reading.line).toBe(
      "An Oathbreaker drawn as an illustration. This run has no planted bug, so it carries no glyph.",
    );
    expect(view.reading.plate.seed).toBe("bestiary");
    expect(view.reading.plate.glyph).toBe(false);
    expect(view.states.line).toBe(
      "An Oathbreaker drawn in each state, as an illustration. This run has no planted bug.",
    );
  });

  it("59.1 the three groups, their eyebrows, lines and entries", () => {
    const view = buildBestiaryView(before, "before");
    expect(view.groups.map((g) => [g.eyebrow, g.line, g.entries.map((e) => e.species)])).toEqual([
      [
        "Strays · five species",
        "A stray is a change StrykerJS made from the code alone. It is not tied to a promise.",
        ["Borderling", "Miscount", "Two-Face", "Hollow", "Impostor"],
      ],
      [
        "Planted bugs · one species",
        "A planted bug is one small change made to the code on purpose, built from one promise of the spec. Its creature is always an Oathbreaker.",
        ["Oathbreaker"],
      ],
      [
        "Any other stray",
        "A stray whose kind of change has no species of its own.",
        ["Unclassified"],
      ],
    ]);
  });

  it("59.2 the tag, the Oathbreaker's line, the kind of change and the body", () => {
    const view = buildBestiaryView(undefined, undefined);
    expect(entry(view, "Borderling").tag).toBe("stray");
    expect(entry(view, "Oathbreaker").tag).toBe("planted bug");
    expect(entry(view, "Oathbreaker").lead).toBe(
      "The creature of a planted bug. It breaks one written promise.",
    );
    expect(entry(view, "Hollow").lead).toBeUndefined();
    expect(entry(view, "Oathbreaker").kind).toBe("Change that breaks an acceptance criterion");
    expect(entry(view, "Impostor").kind).toBe(
      "Method call, regular expression or optional chain swapped",
    );
    expect(entry(view, "Impostor").body).toBe("A disc on two legs with a dashed twin behind it");
    expect(entry(view, "Unclassified").body).toBe("An egg cracked open");
  });

  it("59.3 the Oathbreaker breaks promise 7.4 of Requirement 7, with its text and its description", () => {
    expect(entry(buildBestiaryView(before, "before"), "Oathbreaker").breaks).toEqual({
      id: "7.4",
      requirement: "Requirement 7, Tax and Total",
      text: PROMISE_74,
      description:
        "A fixed coupon with a negative amount produces a negative discountCents instead of a non-negative field.",
    });
    expect(entry(buildBestiaryView(before, "before"), "Borderling").breaks).toBeUndefined();
  });

  it("59.5 the glyph rules, the Two-Face one with its fallback", () => {
    const view = buildBestiaryView(undefined, undefined);
    const text = (species: Species) =>
      entry(view, species)
        .glyphRule.map((p) => ("code" in p ? `\`${p.code}\`` : p.text))
        .join("");
    expect(text("Borderling")).toBe("Shows the comparison operator.");
    expect(text("Miscount")).toBe("Shows the arithmetic operator.");
    expect(text("Two-Face")).toBe(
      "Shows `&&`, `||`, `true` or `false`, and `?` when the change holds none of them, such as a `!` removed.",
    );
    expect(text("Hollow")).toBe('Shows `{}`, `[]` or `""`.');
    expect(text("Impostor")).toBe("Shows the swapped call.");
    expect(text("Oathbreaker")).toBe("Shows the number of the promise it breaks.");
    expect(text("Unclassified")).toBe("Always a question mark.");
  });

  it("59.5 the chip of each entry is the glyph that its plate draws", () => {
    const view = buildBestiaryView(before, "before");
    expect(entries(view).map((e) => e.glyph)).toEqual([
      ">",
      "*",
      "&&",
      '""',
      "min → max",
      "7.4",
      "?",
    ]);
    for (const e of entries(view)) {
      const svg = creature(e.plate.species, e.plate.seed, e.plate.state, e.plate.mutant, 320, {
        glyph: e.plate.glyph,
      });
      expect(
        glyphText(svg)
          ?.replace("&#8594;", "→")
          .replace("&amp;&amp;", "&&")
          .replace(/&quot;/g, '"')
          .replace("&gt;", ">"),
        e.species,
      ).toBe(e.glyph);
    }
  });

  it("59.6 the Examples of the before run: the first survivor, else the first killed", () => {
    const view = buildBestiaryView(before, "before");
    const pick = (species: Species) => {
      const x = entry(view, species).example;
      return [x?.id, x?.mark.word, x?.where];
    };
    expect(pick("Borderling")).toEqual([
      "65d97f7e7f10f6b464124dc266148c50",
      "killed",
      "src/price.ts:13",
    ]);
    expect(pick("Miscount")).toEqual([
      "a2d7e320049b1ad5e380b2f6b61b2faf",
      "killed",
      "src/percent.ts:14",
    ]);
    expect(pick("Two-Face")).toEqual([
      "b75278bc124ab8332d79e95f5a00432e",
      "survived",
      "src/errors.ts:4",
    ]);
    expect(pick("Hollow")).toEqual([
      "b502fd7e513517e1b92d8e3e7db7b9d0",
      "survived",
      "src/errors.ts:4",
    ]);
    expect(pick("Impostor")).toEqual([
      "315995ff2c0d87f025d4ce5f4d72217d",
      "killed",
      "src/price.ts:22",
    ]);
    expect(pick("Oathbreaker")).toEqual([BUG, "survived", "src/price.ts:24"]);
    expect(pick("Unclassified")).toEqual([
      "266c7d1831c8faa6c816a19c6ec225e2",
      "killed",
      "src/price.ts:46",
    ]);
    const borderling = entry(view, "Borderling").example;
    expect(borderling?.original).toBe("line.quantity >= BULK_THRESHOLD");
    expect(borderling?.replacement).toBe("line.quantity > BULK_THRESHOLD");
    expect(borderling?.href).toBe("#/mutant/65d97f7e7f10f6b464124dc266148c50");
    expect(entry(view, "Unclassified").example?.replacement).toBe(";");
  });

  it("59.7 the counts of the before run, as the Verdict counts them", () => {
    const view = buildBestiaryView(before, "before");
    const counts = (species: Species) => {
      const c = entry(view, species).counts;
      return [c?.totalText, c?.caughtText, c?.throughText];
    };
    expect(counts("Borderling")).toEqual(["15 strays", "15 caught", "0 got through"]);
    expect(counts("Miscount")).toEqual(["10 strays", "10 caught", "0 got through"]);
    expect(counts("Two-Face")).toEqual(["36 strays", "34 caught", "2 got through"]);
    expect(counts("Hollow")).toEqual(["21 strays", "19 caught", "2 got through"]);
    expect(counts("Impostor")).toEqual(["3 strays", "3 caught", "0 got through"]);
    expect(counts("Oathbreaker")).toEqual(["25 planted bugs", "24 caught", "1 got through"]);
    expect(counts("Unclassified")).toEqual(["1 stray", "1 caught", "0 got through"]);
  });

  it("59.7 a Species with no counted bug of its kind has no count, and one planted bug reads singular", () => {
    const run = runModel({ mutants: [mutant("p", { requirement: "1.1", state: "killed" })] });
    const view = buildBestiaryView(run, undefined);
    expect(entry(view, "Borderling").counts).toBeUndefined();
    expect(entry(view, "Oathbreaker").counts?.totalText).toBe("1 planted bug");
  });

  it("59.8 In the files", () => {
    const view = buildBestiaryView(before, "before");
    expect(entry(view, "Miscount").files).toEqual({
      text: undefined,
      code: "ArithmeticOperator, UpdateOperator, UnaryOperator, AssignmentOperator",
      runCode: undefined,
    });
    expect(entry(view, "Oathbreaker").files).toEqual({
      text: "Planted from the spec, not by StrykerJS",
      code: undefined,
      runCode: undefined,
    });
    expect(entry(view, "Unclassified").files).toEqual({
      text: "Any mutator the table does not list.",
      code: undefined,
      runCode: "CallExpression",
    });
  });

  it("59.9 a Species plate draws the glyph of its Example in the state survivor, with no file and no line", () => {
    const view = buildBestiaryView(before, "before");
    const plate = entry(view, "Borderling").plate;
    expect(plate.seed).toBe("65d97f7e7f10f6b464124dc266148c50");
    expect(plate.state).toBe("survivor");
    expect(plate.glyph).toBe(true);
    expect(plate.mutant).toEqual({
      original: "line.quantity >= BULK_THRESHOLD",
      replacement: "line.quantity > BULK_THRESHOLD",
      requirement: undefined,
    });
  });

  it("60.2 the meanings, Drawn as and On the Verdict of the four states", () => {
    const cards = buildBestiaryView(undefined, undefined).states.cards;
    expect(cards.map((c) => [c.mark.word, c.means, c.drawnAs, c.onTheVerdict])).toEqual([
      ["survived", "Every test passed with the bug in place.", "Full ink, lit eyes", "got through"],
      [
        "killed",
        "At least one test failed with the bug in place. Its Autopsy names the tests.",
        "Its skeleton in the same place, thin bone stroke, no eyes",
        "caught",
      ],
      [
        "no test runs this code",
        "No test runs the line the bug is on.",
        "A solid mist shape, no eyes",
        "got through",
      ],
      [
        "ghost, not counted",
        "The bug changes nothing you can observe. It is left out of every count.",
        "An outline dotted in mist, no fill",
        "not counted",
      ],
    ]);
  });

  it("60.3 with the before run the State plates draw 7.4, with its file only in its own state", () => {
    const view = buildBestiaryView(before, "before");
    expect(view.states.line).toBe(
      "The planted bug for promise 7.4, drawn in each state. In this run it survived.",
    );
    for (const card of view.states.cards) {
      expect(card.plate.seed).toBe(BUG);
      expect(card.plate.glyph).toBe(true);
      expect(card.plate.mutant.requirement).toBe("7.4");
      const own = card.mark.state === "survivor";
      expect(card.plate.mutant.file, card.mark.state).toBe(own ? "src/price.ts" : undefined);
    }
    expect(buildBestiaryView(after, "after").states.line).toBe(
      "The planted bug for promise 2.1, drawn in each state. In this run it was killed.",
    );
  });

  it("60.4 In this run counts the bugs of each state, and says when the drawing is an illustration", () => {
    const cards = buildBestiaryView(before, "before").states.cards;
    expect(cards.map((c) => c.inThisRun?.text)).toEqual([
      "5 bugs",
      "106 bugs",
      "None. This drawing is an illustration.",
      "None. This drawing is an illustration.",
    ]);
    const one = runModel({ mutants: [mutant("g", { requirement: "1.1", state: "ghost" })] });
    expect(buildBestiaryView(one, undefined).states.cards[3]?.inThisRun?.text).toBe("1 bug");
  });

  it("60.6 the grid draws the seven Species in the four states with the fixed seed and no glyph, with and without a Run", () => {
    const grid = buildBestiaryView(before, "before").grid;
    expect(grid).toEqual(buildBestiaryView(undefined, undefined).grid);
    expect(grid.map((row) => row.species)).toEqual(SEVEN);
    for (const row of grid) {
      expect(row.cells).toEqual(
        STATES.map((state) => ({
          species: row.species,
          seed: "bestiary",
          state,
          mutant: {},
          glyph: false,
        })),
      );
    }
  });

  it("56.7 the committed fixture and a run with no Verdict_File build without throwing", () => {
    expect(() => buildBestiaryView(fixtureRun(), undefined)).not.toThrow();
    const noVerdict = buildBestiaryView(fixtureRun(false), undefined);
    expect(entry(noVerdict, "Oathbreaker").breaks?.text).toBeUndefined();
    expect(entry(noVerdict, "Oathbreaker").breaks?.requirement).toMatch(/^Requirement /);
    expect(() => buildBestiaryView(runModel({ verdict: false }), undefined)).not.toThrow();
  });
});
