import { cleanup, render, screen } from "@testing-library/react";
import type { Verdict } from "trick-or-test/report";
import { afterEach, describe, expect, it } from "vitest";
import type { RunModel } from "../../src/loader/run-model.js";
import { SealDrawing, SealGrid } from "../../src/screens/verdict/SealGrid.js";

type Kind = "closed" | "cracked" | "empty" | "skipped" | "unrecognised";
const KINDS: Kind[] = ["closed", "cracked", "empty", "skipped", "unrecognised"];

afterEach(cleanup);

function draw(kind: Kind): SVGSVGElement {
  const { container } = render(<SealDrawing kind={kind} />);
  const svg = container.querySelector("svg");
  if (svg === null) throw new Error("no svg");
  return svg;
}

function numbers(d: string | null): number[] {
  return (d ?? "").match(/-?\d+(?:\.\d+)?/g)?.map(Number) ?? [];
}

function circleOf(svg: SVGSVGElement): Element[] {
  return [...svg.querySelectorAll("circle")];
}

describe("seal drawings", () => {
  it("12.37 closed is one filled circle, centre 32 32, radius 27, with no stroke", () => {
    const svg = draw("closed");
    expect(svg.children).toHaveLength(1);
    const c = circleOf(svg);
    expect(c).toHaveLength(1);
    expect(c[0]?.getAttribute("cx")).toBe("32");
    expect(c[0]?.getAttribute("cy")).toBe("32");
    expect(c[0]?.getAttribute("r")).toBe("27");
    expect(c[0]?.getAttribute("fill")).toBe("var(--verdigris)");
    const stroke = c[0]?.getAttribute("stroke");
    expect(stroke === null || stroke === "none").toBe(true);
  });

  it("12.37 cracked is one circle with stroke 5 and no fill, and one path through (35.6, 5), (24.8, 24.8), (39.2, 35.6), (26.6, 59) with stroke 5 and round caps and joins", () => {
    const svg = draw("cracked");
    expect(svg.children).toHaveLength(2);
    const c = circleOf(svg);
    expect(c).toHaveLength(1);
    expect(c[0]?.getAttribute("cx")).toBe("32");
    expect(c[0]?.getAttribute("cy")).toBe("32");
    expect(c[0]?.getAttribute("r")).toBe("27");
    expect(c[0]?.getAttribute("stroke-width")).toBe("5");
    expect(c[0]?.getAttribute("fill")).toBe("none");
    const p = svg.querySelectorAll("path");
    expect(p).toHaveLength(1);
    expect(numbers(p[0]?.getAttribute("d") ?? null)).toEqual([
      35.6, 5, 24.8, 24.8, 39.2, 35.6, 26.6, 59,
    ]);
    expect(p[0]?.getAttribute("stroke-width")).toBe("5");
    expect(p[0]?.getAttribute("stroke-linecap")).toBe("round");
    expect(p[0]?.getAttribute("stroke-linejoin")).toBe("round");
    expect(p[0]?.getAttribute("fill")).toBe("none");
  });

  it("12.37 skipped is one circle with stroke 5 and no fill, and one path from (18, 32) to (46, 32) with stroke 6 and round caps", () => {
    const svg = draw("skipped");
    expect(svg.children).toHaveLength(2);
    const c = circleOf(svg);
    expect(c).toHaveLength(1);
    expect(c[0]?.getAttribute("r")).toBe("27");
    expect(c[0]?.getAttribute("stroke-width")).toBe("5");
    expect(c[0]?.getAttribute("fill")).toBe("none");
    const p = svg.querySelectorAll("path");
    expect(p).toHaveLength(1);
    const n = numbers(p[0]?.getAttribute("d") ?? null);
    expect(n[0]).toBe(18);
    expect(n[1]).toBe(32);
    expect(n.slice(-2)).toEqual([46, 32]);
    expect(p[0]?.getAttribute("stroke-width")).toBe("6");
    expect(p[0]?.getAttribute("stroke-linecap")).toBe("round");
  });

  it("12.37 empty is one circle with stroke 5, no fill and strokeDasharray 9 6.42", () => {
    const svg = draw("empty");
    expect(svg.children).toHaveLength(1);
    const c = circleOf(svg);
    expect(c).toHaveLength(1);
    expect(c[0]?.getAttribute("cx")).toBe("32");
    expect(c[0]?.getAttribute("cy")).toBe("32");
    expect(c[0]?.getAttribute("r")).toBe("27");
    expect(c[0]?.getAttribute("stroke-width")).toBe("5");
    expect(c[0]?.getAttribute("fill")).toBe("none");
    expect(c[0]?.getAttribute("stroke-dasharray")).toBe("9 6.42");
  });

  it("12.37 unrecognised keeps the diamond path with stroke 3 and takes its colour from the COLOUR table, without naming a token", () => {
    const svg = draw("unrecognised");
    const p = svg.querySelectorAll("path");
    expect(svg.children).toHaveLength(1);
    expect(p).toHaveLength(1);
    expect(p[0]?.getAttribute("d")).toBe("M32 6 L58 32 L32 58 L6 32 Z M32 22 V36 M32 42 V46");
    expect(p[0]?.getAttribute("stroke-width")).toBe("3");
    expect(p[0]?.getAttribute("stroke")).toMatch(/^var\(--[a-z-]+\)$/);
  });

  it("12.37 the four other kinds use the fill or stroke token the requirement names (guarded verdigris, unguarded ember, set aside mist, no bug planted mist), through the COLOUR table only", () => {
    expect(draw("closed").querySelector("circle")?.getAttribute("fill")).toBe("var(--verdigris)");
    cleanup();
    for (const [kind, token] of [
      ["cracked", "var(--ember)"],
      ["skipped", "var(--mist)"],
      ["empty", "var(--mist)"],
    ] as const) {
      const svg = draw(kind);
      for (const el of svg.querySelectorAll("circle, path")) {
        expect(el.getAttribute("stroke")).toBe(token);
      }
      cleanup();
    }
  });

  it("12.37 every Seal keeps width and height 64, the viewBox 0 0 64 64, class seal__drawing and its data-seal value", () => {
    const coverage = [
      { criterion: "1.1", status: "guarded" },
      { criterion: "1.2", status: "unguarded" },
      { criterion: "1.3", status: "unattacked" },
      { criterion: "1.4", status: "skipped", reason: "r" },
      { criterion: "1.5", status: "bogus" },
    ];
    const model = {
      report: {},
      verdict: { coverage } as unknown as Verdict,
      history: [],
      ignoredVerdictEntryCount: 0,
      mutants: [],
    } as unknown as RunModel;
    render(<SealGrid model={model} />);
    const expected = ["closed", "cracked", "empty", "skipped", "unrecognised"];
    coverage.forEach((entry, i) => {
      const li = screen.getByTestId(`seal-${entry.criterion}`);
      expect(li.getAttribute("data-seal")).toBe(expected[i]);
      const svg = li.querySelector("svg");
      expect(svg?.getAttribute("class")).toBe("seal__drawing");
      expect(svg?.getAttribute("width")).toBe("64");
      expect(svg?.getAttribute("height")).toBe("64");
      expect(svg?.getAttribute("viewBox")).toBe("0 0 64 64");
    });
  });

  it("12.37 no Seal uses opacity, fillOpacity, a gradient or a filter", () => {
    for (const kind of KINDS) {
      const html = draw(kind).outerHTML;
      expect(html).not.toMatch(/opacity|gradient|filter/i);
      cleanup();
    }
  });

  it("12.37 the five kinds are pairwise different once every var(--…) colour is replaced by one placeholder", () => {
    const shapes = KINDS.map((kind) => {
      const html = draw(kind).outerHTML.replace(/var\(--[a-z-]+\)/g, "COLOUR");
      cleanup();
      return html;
    });
    expect(new Set(shapes).size).toBe(5);
  });
});
