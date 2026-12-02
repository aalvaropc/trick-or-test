import { cleanup, render } from "@testing-library/react";
import { useEffect } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { RunProvider, useRun } from "../../src/app/run-context.js";
import type { Mutant, RunModel } from "../../src/loader/run-model.js";
import { Specimen } from "../../src/screens/Specimen.js";
import { BLOCK_SELECTOR, demoRun, fixtureRun, textBlocks } from "./verdict-harness.js";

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

/** The Criterion_Text is the spec's own words, so it is data and not a sentence of the screen. */
const DATA = "blockquote.specimen__promise";
/** The text elements a part of a row may sit in, as listed by the spec. */
const PART_SELECTOR = `${BLOCK_SELECTOR}, code, pre`;
const ROWS =
  ".specimen__test-box, .specimen__test-row, .specimen__same-line-row, .specimen__change-row";

const runs: [string, RunModel][] = [
  ["the committed fixture", fixtureRun()],
  ["the demo run before", demoRun("before")],
  ["the demo run after", demoRun("after")],
];

const pick = (run: RunModel, test: (m: Mutant) => boolean): string[] => {
  const m = run.mutants.find(test);
  return m === undefined ? [] : [m.id];
};

/** One id of each kind that the run holds, so that every section of the screen is drawn somewhere. */
const idsOf = (run: RunModel): string[] => [
  ...pick(run, (m) => m.requirement !== undefined && m.state === "survivor"),
  ...pick(run, (m) => m.requirement !== undefined && m.state === "killed"),
  ...pick(run, (m) => m.requirement === undefined && m.state === "survivor"),
  ...pick(run, (m) => m.requirement === undefined && m.state === "killed"),
  ...pick(run, (m) => m.requirement === undefined && m.state === "in-the-dark"),
];

describe("Specimen sentences", () => {
  for (const [name, run] of runs) {
    it(`28.1 no sentence has more than 20 words and no exclamation mark for ${name}`, () => {
      const ids = idsOf(run);
      expect(ids.length).toBeGreaterThan(1);
      for (const id of ids) {
        const { container, unmount } = open(id, run);
        const texts = textBlocks(container, DATA).map((entry) => entry.text);
        expect(texts.length, id).toBeGreaterThan(5);
        expect(texts.join(" "), id).not.toContain("!");
        const long = texts
          .flatMap((text) => text.split(/(?<=[.?])\s+/))
          .filter((sentence) => sentence.trim().split(" ").length > 20);
        expect(long, id).toEqual([]);
        unmount();
      }
    });

    it(`28.1 every part of a row is in an element of its own for ${name}`, () => {
      let rowCount = 0;
      for (const id of idsOf(run)) {
        const { container, unmount } = open(id, run);
        const rows = Array.from(container.querySelectorAll(ROWS));
        rowCount += rows.length;
        const stray: string[] = [];
        for (const row of rows) {
          const walker = document.createTreeWalker(row, NodeFilter.SHOW_TEXT);
          for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
            if ((node.textContent ?? "").trim() === "") continue;
            const parent = node.parentElement;
            if (parent === null || parent.closest("svg") !== null) continue;
            const block = parent.closest(PART_SELECTOR);
            // The text must sit in a text element inside the row, never in the row or a bare div or span.
            if (block === null || block === row || !row.contains(block)) {
              stray.push(`${id} ${row.className}: ${(node.textContent ?? "").trim().slice(0, 40)}`);
            }
          }
        }
        expect(stray).toEqual([]);
        unmount();
      }
      expect(rowCount).toBeGreaterThan(0);
    });

    it(`22.1 the h1 is one text node for ${name}`, () => {
      for (const id of [...idsOf(run), "no-such-bug"]) {
        const { container, unmount } = open(id, run);
        const h1s = container.querySelectorAll("h1");
        expect(h1s.length, id).toBe(1);
        const nodes = [...(h1s[0]?.childNodes ?? [])];
        expect(nodes.length, id).toBe(1);
        expect(nodes[0]?.nodeType, id).toBe(Node.TEXT_NODE);
        unmount();
      }
    });
  }
});
