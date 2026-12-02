import { cleanup } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { demoRun, fixtureRun, renderHunt, richRun, textBlocks } from "./hunt-harness.js";
import { BLOCK_SELECTOR } from "./verdict-harness.js";

afterEach(() => {
  cleanup();
  window.location.hash = "";
});

const runs = [
  ["the committed fixture", () => fixtureRun()],
  ["a fixture with coverage in every record", () => richRun()],
  ["the demo run before", () => demoRun("before")],
  ["the demo run after", () => demoRun("after")],
] as const;

describe("History sentences", () => {
  for (const [name, make] of runs) {
    it(`31.11 no sentence has more than 20 words and no exclamation mark for ${name}`, () => {
      const { container } = renderHunt(make());
      const texts = textBlocks(container).map((entry) => entry.text);
      expect(texts.length).toBeGreaterThan(10);
      expect(texts.join(" ")).not.toContain("!");
      const long = texts
        .flatMap((text) => text.split(/(?<=[.?])\s+/))
        .filter((sentence) => sentence.trim().split(" ").length > 20);
      expect(long).toEqual([]);
    });

    it(`31.11 every part of a row is in an element of its own for ${name}`, () => {
      const { container } = renderHunt(make());
      const rows = Array.from(container.querySelectorAll(".hunt__entry"));
      expect(rows.length).toBeGreaterThan(0);
      const stray: string[] = [];
      for (const row of rows) {
        const walker = document.createTreeWalker(row, NodeFilter.SHOW_TEXT);
        for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
          if ((node.textContent ?? "").trim() === "") continue;
          const parent = node.parentElement;
          if (parent === null || parent.closest("svg") !== null) continue;
          const block = parent.closest(BLOCK_SELECTOR);
          if (block === null || block === row || !row.contains(block)) {
            stray.push(`${row.className}: ${(node.textContent ?? "").trim().slice(0, 40)}`);
          }
        }
      }
      expect(stray).toEqual([]);
    });

    it(`30.3 the h1 is one text node for ${name}`, () => {
      const { container } = renderHunt(make());
      const h1s = container.querySelectorAll("h1");
      expect(h1s).toHaveLength(1);
      const nodes = Array.from(h1s[0]?.childNodes ?? []);
      expect(nodes).toHaveLength(1);
      expect(nodes[0]?.nodeType).toBe(Node.TEXT_NODE);
      expect((nodes[0]?.textContent ?? "").trim()).not.toBe("");
    });
  }

  it("30.3 the h1 is one text node when no Run is open", () => {
    const { container } = renderHunt(undefined);
    const nodes = Array.from(container.querySelector("h1")?.childNodes ?? []);
    expect(nodes).toHaveLength(1);
    expect(nodes[0]?.nodeType).toBe(Node.TEXT_NODE);
  });
});
