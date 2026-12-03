import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { RunOrigin } from "../../../src/app/run-state.js";
import type { RunModel } from "../../../src/loader/run-model.js";
import {
  GridBlock,
  ReadingBlock,
  SpeciesBlock,
  StatesBlock,
} from "../../../src/screens/bestiary/BestiaryBlocks.js";
import { buildBestiaryView } from "../../../src/screens/bestiary/bestiary-view.js";
import { demoRun, fixtureRun } from "../verdict-harness.js";

afterEach(cleanup);

const SPECIES = [
  "Borderling",
  "Miscount",
  "Two-Face",
  "Hollow",
  "Impostor",
  "Oathbreaker",
  "Unclassified",
];
const WORDS = ["survived", "killed", "no test runs this code", "ghost, not counted"];
const FORBIDDEN = [
  "monster",
  "mutant",
  "kill class",
  "skipped",
  "no mutant bred",
  "unattacked",
  "sealed test",
  "witness",
  "specimen",
  "in the dark",
];

const before = demoRun("before");
const after = demoRun("after");

/** The four blocks inside the page scope of the screen, as the screen draws them. */
const draw = (run: RunModel | undefined, origin: RunOrigin | undefined = undefined) => {
  const view = buildBestiaryView(run, origin);
  return render(
    <div className="page" data-screen="bestiary">
      <main className="page__main">
        <ReadingBlock view={view.reading} />
        <SpeciesBlock groups={view.groups} />
        <StatesBlock states={view.states} />
        <GridBlock rows={view.grid} />
      </main>
    </div>,
  ).container;
};

const article = (root: HTMLElement, species: string): HTMLElement => {
  const found = root.querySelector<HTMLElement>(`article[data-species="${species}"]`);
  if (found === null) throw new Error(`no entry ${species}`);
  return found;
};
const terms = (el: Element): string[] =>
  [...el.querySelectorAll(":scope dl.bestiary__facts > div > dt")].map(
    (dt) => dt.textContent ?? "",
  );
const text = (el: Element | null): string => (el?.textContent ?? "").replace(/\s+/g, " ").trim();

describe("the four blocks of the Bestiary", () => {
  it("56.6 the four blocks are sections labelled by their headings, in order", () => {
    const root = draw(before, "before");
    const sections = [...root.querySelectorAll("main > section")];
    expect(sections.map((s) => text(s.querySelector("h2")))).toEqual([
      "Reading one creature",
      "Seven species: the kind of change",
      "Four states: what the tests did",
      "All twenty-eight, at list size",
    ]);
    for (const section of sections) {
      const id = section.getAttribute("aria-labelledby");
      expect(id).not.toBeNull();
      expect(section.querySelector(`h2#${id}`)).not.toBeNull();
    }
  });

  it("58.1 the Reading plate is one drawing at 320 px with three hidden marks and leader lines that hold no text", () => {
    const root = draw(before, "before");
    const art = root.querySelector(".bestiary__art");
    const drawing = art?.querySelector(".creature svg");
    expect(drawing?.getAttribute("width")).toBe("320");
    expect(drawing?.getAttribute("role")).toBe("img");
    const leaders = art?.querySelector("svg.bestiary__leaders");
    expect(leaders?.getAttribute("aria-hidden")).toBe("true");
    expect(leaders?.querySelectorAll("path")).toHaveLength(3);
    expect(leaders?.querySelector("text")).toBeNull();
    expect(drawing?.contains(leaders ?? null)).toBe(false);
    const marks = [...(art?.querySelectorAll(".bestiary__mark") ?? [])];
    expect(marks.map((m) => m.textContent)).toEqual(["1", "2", "3"]);
    for (const mark of marks) expect(mark.getAttribute("aria-hidden")).toBe("true");
  });

  it("58.2 with the before run the caption names the bug, its file, its line and the run", () => {
    const root = draw(before, "before");
    expect(text(root.querySelector(".bestiary__line"))).toBe(
      "The planted bug for promise 7.4, as the Autopsy draws it.",
    );
    expect(text(root.querySelector(".bestiary__caption-line"))).toBe("Oathbreaker · survived");
    expect(text(root.querySelector(".bestiary__caption-where"))).toBe(
      "src/price.ts · line 24 · before the hunt",
    );
    expect(root.querySelector(".bestiary__art [data-glyph]")?.textContent).toBe("7.4");
  });

  it("58.3 with no Run the Reading plate carries no glyph and the caption no place", () => {
    const root = draw(undefined);
    expect(root.querySelector(".bestiary__art [data-glyph]")).toBeNull();
    expect(text(root.querySelector(".bestiary__caption-line"))).toBe("Oathbreaker · survived");
    expect(root.querySelector(".bestiary__caption-where")).toBeNull();
  });

  it("58.4 the key is one ordered list of three items, the third with the promise of the bug", () => {
    const root = draw(before, "before");
    const items = [...root.querySelectorAll("ol.bestiary__key > li")];
    expect(items).toHaveLength(3);
    expect(items.map((li) => text(li.querySelector(".bestiary__key-title")))).toEqual([
      "The body: what kind of change",
      "The eyes, bones or mist: what the tests did",
      "The glyph: the exact change",
    ]);
    for (const li of items) {
      expect(li.querySelector(".bestiary__key-number")?.getAttribute("aria-hidden")).toBe("true");
    }
    expect(text(items[2]?.querySelector("code") ?? null)).toBe("7.4");
    expect(text(items[2]?.querySelector(".bestiary__promise") ?? null)).toBe(
      "THE Price_Calculator SHALL return every Breakdown field as a non-negative integer.",
    );
    const none = draw(undefined);
    const third = none.querySelectorAll("ol.bestiary__key > li")[2];
    expect(third?.querySelector("code")).toBeNull();
    expect(third?.querySelector(".bestiary__promise")).toBeNull();
  });

  it("59.2 seven entries in order, each with its name, its tag and the facts its sources allow", () => {
    const root = draw(before, "before");
    const entries = [...root.querySelectorAll("article.bestiary__entry")];
    expect(entries.map((a) => text(a.querySelector("h3")))).toEqual(SPECIES);
    expect(text(article(root, "Oathbreaker").querySelector(".bestiary__tag"))).toBe("planted bug");
    expect(text(article(root, "Hollow").querySelector(".bestiary__tag"))).toBe("stray");
    expect(text(article(root, "Oathbreaker").querySelector(".bestiary__lead"))).toBe(
      "The creature of a planted bug. It breaks one written promise.",
    );
    expect(root.querySelectorAll(".bestiary__lead")).toHaveLength(1);
    expect(terms(article(root, "Oathbreaker"))).toEqual([
      "Breaks",
      "Body",
      "Glyph",
      "Example",
      "In this run",
      "In the files",
    ]);
    expect(terms(article(root, "Borderling"))).toEqual([
      "Body",
      "Glyph",
      "Example",
      "In this run",
      "In the files",
    ]);
    const none = draw(undefined);
    for (const species of SPECIES) {
      expect(terms(article(none, species)), species).toEqual(["Body", "Glyph", "In the files"]);
    }
  });

  it("59.3 the Oathbreaker breaks 7.4: its id, its requirement, its promise and its description", () => {
    const breaks = article(draw(before, "before"), "Oathbreaker").querySelector(
      "dl.bestiary__facts > div > dd",
    );
    expect(text(breaks?.querySelector(".bestiary__breaks-id") ?? null)).toBe(
      "7.4 Requirement 7, Tax and Total",
    );
    expect(text(breaks?.querySelector(".bestiary__promise") ?? null)).toBe(
      "THE Price_Calculator SHALL return every Breakdown field as a non-negative integer.",
    );
    expect(text(breaks?.querySelector(".bestiary__description") ?? null)).toBe(
      "A fixed coupon with a negative amount produces a negative discountCents instead of a non-negative field.",
    );
  });

  it("59.5 the chip of the Glyph fact is the glyph that the plate of the entry draws", () => {
    const root = draw(before, "before");
    for (const species of SPECIES) {
      const entry = article(root, species);
      const glyphFact = [...entry.querySelectorAll("dl.bestiary__facts > div")].find(
        (div) => div.querySelector("dt")?.textContent === "Glyph",
      );
      const chip = glyphFact?.querySelector("code.bestiary__chip")?.textContent;
      const drawn = entry.querySelector(".bestiary__plate [data-glyph]")?.textContent;
      expect(chip, species).toBe(drawn);
    }
    expect(draw(undefined).querySelector(".bestiary__entry [data-glyph]")).toBeNull();
  });

  it("59.5 the Two-Face rule sets each code part in its own code element", () => {
    const entry = article(draw(undefined), "Two-Face");
    const glyphFact = [...entry.querySelectorAll("dl.bestiary__facts > div")][1];
    expect([...(glyphFact?.querySelectorAll("dd code") ?? [])].map((c) => c.textContent)).toEqual([
      "&&",
      "||",
      "true",
      "false",
      "?",
      "!",
    ]);
    expect(text(glyphFact?.querySelector("dd") ?? null)).toBe(
      "Shows &&, ||, true or false, and ? when the change holds none of them, such as a ! removed.",
    );
  });

  it("59.6 an Example shows its code, a link to its Autopsy and its State label with a shape", () => {
    const entry = article(draw(before, "before"), "Two-Face");
    const example = entry.querySelector(".bestiary__example");
    // The source holds a template literal; its placeholder is written here from two parts.
    const field = ["$", "{field}"].join("");
    expect(
      [...(example?.querySelectorAll(".bestiary__change code") ?? [])].map((c) => c.textContent),
    ).toEqual([
      `message ?? \`Invalid value for ${field}\``,
      `message && \`Invalid value for ${field}\``,
    ]);
    const link = example?.querySelector("a.bestiary__loc");
    expect(link?.getAttribute("href")).toBe("#/mutant/b75278bc124ab8332d79e95f5a00432e");
    expect(link?.textContent).toBe("src/errors.ts:4");
    const label = example?.querySelector(".bestiary__state");
    expect(label?.getAttribute("data-state")).toBe("survivor");
    expect(label?.querySelector("svg.creature-link__shape")?.getAttribute("data-state-shape")).toBe(
      "survivor",
    );
    expect(text(label ?? null)).toBe("survived");
  });

  it("59.7 the counts of the run, with got through marked only when some got through", () => {
    const root = draw(before, "before");
    const counts = (species: string) => article(root, species).querySelector(".bestiary__count");
    expect(text(counts("Two-Face"))).toBe("36 strays · 34 caught · 2 got through");
    expect(
      counts("Two-Face")?.querySelector(".bestiary__through")?.getAttribute("data-through"),
    ).toBe("some");
    expect(text(counts("Oathbreaker"))).toBe("25 planted bugs · 24 caught · 1 got through");
    expect(
      counts("Borderling")?.querySelector(".bestiary__through")?.getAttribute("data-through"),
    ).toBe("none");
  });

  it("59.8 In the files names the mutators, and for Unclassified those of the run", () => {
    const root = draw(before, "before");
    const files = (species: string) =>
      [...article(root, species).querySelectorAll("dl.bestiary__facts > div")]
        .at(-1)
        ?.querySelector("dd") ?? null;
    expect(text(files("Hollow"))).toBe(
      "BlockStatement, ArrayDeclaration, ObjectLiteral, StringLiteral, ArrowFunction",
    );
    expect(text(files("Oathbreaker"))).toBe("Planted from the spec, not by StrykerJS");
    expect(text(files("Unclassified"))).toBe(
      "Any mutator the table does not list. In this run: CallExpression",
    );
  });

  it("60.1 60.5 four state cards in order, each with a 320 px drawing, its label, its meaning and its facts", () => {
    const root = draw(before, "before");
    const cards = [...root.querySelectorAll("figure.bestiary__card")];
    expect(cards.map((c) => text(c.querySelector(".bestiary__card-label")))).toEqual(WORDS);
    for (const card of cards) {
      expect(card.querySelector(".bestiary__plate .creature svg")?.getAttribute("width")).toBe(
        "320",
      );
      expect(card.querySelector(".bestiary__card-label svg.creature-link__shape")).not.toBeNull();
      expect(terms(card)).toEqual(["Drawn as", "On the Verdict", "In this run"]);
    }
    expect(text(cards[2]?.querySelectorAll("dd")[2] ?? null)).toBe(
      "None. This drawing is an illustration.",
    );
    for (const card of draw(undefined).querySelectorAll("figure.bestiary__card")) {
      expect(terms(card)).toEqual(["Drawn as", "On the Verdict"]);
    }
  });

  it("60.6 60.7 the grid holds 28 different drawings of 48 px under its column and row headers", () => {
    for (const run of [before, undefined]) {
      const root = draw(run);
      expect(root.querySelectorAll("table")).toHaveLength(1);
      const grid = root.querySelector("table");
      expect(grid?.getAttribute("aria-label")).toBe("Every species in every state, at 48 px");
      expect(
        grid?.querySelector(
          '[role="table"], [role="row"], [role="columnheader"], [role="rowheader"], [role="cell"]',
        ),
      ).toBeNull();
      const rows = [...(grid?.querySelectorAll("tr") ?? [])];
      expect(rows).toHaveLength(8);
      const headers = [...(rows[0]?.querySelectorAll('th[scope="col"]') ?? [])].map(text);
      expect(headers).toEqual(["Species", ...WORDS]);
      expect(rows.slice(1).map((r) => text(r.querySelector('th[scope="row"]')))).toEqual(SPECIES);
      const cells = [...(grid?.querySelectorAll("td") ?? [])];
      expect(cells).toHaveLength(28);
      const svgs = cells.map((c) => c.querySelector(".creature svg"));
      for (const svg of svgs) {
        expect(svg?.getAttribute("width")).toBe("48");
        expect(svg?.getAttribute("height")).toBe("48");
      }
      expect(new Set(svgs.map((s) => s?.outerHTML)).size).toBe(28);
    }
  });

  it("61.15 every State label holds its shape and its word", () => {
    const root = draw(before, "before");
    const labels = [...root.querySelectorAll(".bestiary__state")];
    expect(labels.length).toBeGreaterThanOrEqual(15);
    for (const label of labels) {
      const shape = label.querySelector("svg.creature-link__shape");
      expect(shape?.getAttribute("data-state-shape")).toBe(label.getAttribute("data-state"));
      expect(WORDS).toContain(text(label));
    }
  });

  it("58.1 59.9 60.3 without a Run no drawing carries a glyph and no link opens an Autopsy", () => {
    const root = draw(undefined);
    expect(root.querySelector("[data-glyph]")).toBeNull();
    expect(root.querySelector('a[href^="#/mutant/"]')).toBeNull();
    expect(text(root).includes("In this run")).toBe(false);
  });

  it("62.1 no sentence the screen writes has more than 20 words and no exclamation mark appears outside code", () => {
    for (const run of [fixtureRun(), before, after, undefined]) {
      const copy = draw(run).cloneNode(true) as HTMLElement;
      // Code, drawings and the data text of the Run (promise texts, descriptions) are not the
      // screen's own sentences.
      for (const node of copy.querySelectorAll(
        "pre, code, svg, .bestiary__promise, .bestiary__description",
      )) {
        node.remove();
      }
      const blocks = new Map<Element, string[]>();
      const walker = document.createTreeWalker(copy, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
        const parent = node.parentElement;
        if (parent === null) continue;
        const block =
          parent.closest(
            "p, li, dd, dt, td, th, h1, h2, h3, h4, h5, h6, summary, button, a, label",
          ) ?? parent;
        blocks.set(block, [...(blocks.get(block) ?? []), node.textContent ?? ""]);
      }
      const texts = [...blocks.values()].map((parts) =>
        parts.join(" ").replace(/\s+/g, " ").trim(),
      );
      expect(texts.join(" ")).not.toContain("!");
      const long = texts
        .flatMap((t) => t.split(/(?<=[.?])\s+/))
        .filter((sentence) => sentence.trim().split(" ").length > 20);
      expect(long).toEqual([]);
    }
  });

  it("62.2 the visible text holds no forbidden word once the data text is removed", () => {
    for (const run of [fixtureRun(), fixtureRun(false), before, after, undefined]) {
      const copy = draw(run).cloneNode(true) as HTMLElement;
      // Data text: code, the drawings (their titles), file links, places, promise texts,
      // descriptions and the id and requirement title of the broken promise.
      for (const node of copy.querySelectorAll(
        "code, svg, a.bestiary__loc, .bestiary__caption-where, .bestiary__promise, .bestiary__description, .bestiary__breaks-id",
      )) {
        node.remove();
      }
      const visible = (copy.textContent ?? "").toLowerCase();
      for (const word of FORBIDDEN) expect(visible, word).not.toContain(word);
    }
  });
});
