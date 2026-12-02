import { cleanup } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import {
  BLOCK_SELECTOR,
  demoRun,
  fixtureRun,
  renderVerdict,
  textBlocks,
} from "./verdict-harness.js";

afterEach(() => {
  cleanup();
  window.location.hash = "";
});

const DATA = ".seal__text, .seal__reason, .verdict__card-fact dd";

const runs = [
  ["the committed fixture", () => fixtureRun()],
  ["the demo run before", () => demoRun("before")],
  ["the demo run after", () => demoRun("after")],
] as const;

describe("Verdict sentences", () => {
  for (const [name, make] of runs) {
    it(`19.10 no sentence has more than 20 words and no exclamation mark for ${name}`, () => {
      const { container } = renderVerdict(make());
      // The Criterion_Text and the reason of a row come from the spec of the run: data, not
      // sentences the Verdict writes.
      const texts = textBlocks(container, DATA).map((entry) => entry.text);
      expect(texts.length).toBeGreaterThan(10);
      expect(texts.join(" ")).not.toContain("!");
      const long = texts
        .flatMap((text) => text.split(/(?<=[.?])\s+/))
        .filter((sentence) => sentence.trim().split(" ").length > 20);
      expect(long).toEqual([]);
    });

    it(`19.10 every part of a row is in an element of its own for ${name}`, () => {
      const { container } = renderVerdict(make());
      const rows = Array.from(container.querySelectorAll(".seal, .stray-row, .claim"));
      expect(rows.length).toBeGreaterThan(0);
      const stray: string[] = [];
      for (const row of rows) {
        const walker = document.createTreeWalker(row, NodeFilter.SHOW_TEXT);
        for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
          if ((node.textContent ?? "").trim() === "") continue;
          const parent = node.parentElement;
          if (parent === null || parent.closest("svg") !== null) continue;
          const block = parent.closest(BLOCK_SELECTOR);
          // The text must sit in a text element inside the row, never in the row or a bare div or span.
          if (block === null || block === row || !row.contains(block)) {
            stray.push(`${row.className}: ${(node.textContent ?? "").trim().slice(0, 40)}`);
          }
        }
      }
      expect(stray).toEqual([]);
    });
  }
});
