import { cleanup, render } from "@testing-library/react";
import type { MutantCounts, StrykerCounts } from "trick-or-test/report";
import { afterEach, describe, expect, it } from "vitest";
import { StraysBlock } from "../../../src/screens/verdict/StraysBlock.js";
import { type MutantOptions, mutant, runModel } from "./model-fixtures.js";

afterEach(cleanup);

const stray = (id: string, options: MutantOptions = {}) => mutant(id, { ...options });

/** 3 Borderling strays (1 killed, 1 survivor, 1 in the dark) and 1 killed Miscount stray. */
const mutants = () => [
  stray("a", { state: "killed", file: "src/b.ts", line: 4 }),
  stray("b", { state: "survivor", file: "src/b.ts", line: 9 }),
  stray("c", { state: "in-the-dark", file: "src/a.ts", line: 2 }),
  {
    ...stray("d", { state: "killed" }),
    species: "Miscount" as const,
    mutatorName: "ArithmeticOperator",
  },
];

const render1 = (list = mutants(), extra: Parameters<typeof runModel>[0] = {}) =>
  render(<StraysBlock model={runModel({ mutants: list, ...extra })} />);

describe("16 the strays block", () => {
  it("16.20 the heading, the two lines and the block without a Verdict_File", () => {
    const { container } = render(
      <StraysBlock model={runModel({ verdict: false, mutants: mutants() })} />,
    );
    expect(container.querySelector("h2")?.textContent).toBe("4 strays, 2 caught");
    expect([...container.querySelectorAll(".strays > p")].map((p) => p.textContent)).toEqual([
      "A stray is a change StrykerJS made from the code alone. It is not tied to a promise.",
      "One square per stray, grouped by species.",
    ]);
  });

  it("16.20 one stray reads 1 stray and no stray draws no block", () => {
    const one = render1([stray("a", { state: "killed" })]);
    expect(one.container.querySelector("h2")?.textContent).toBe("1 stray, 1 caught");
    cleanup();
    const none = render1([stray("a", { requirement: "1.1", state: "survivor" })]);
    expect(none.container.querySelector(".strays")).toBeNull();
  });

  it("16.21 the twins sentence only under its condition", () => {
    const stryker = { detected: 3, undetected: 2, total: 6 } as StrykerCounts;
    const counts = { twinsMerged: 2 } as unknown as MutantCounts;
    const yes = render1(mutants(), { strykerCounts: stryker, mutantCounts: counts });
    expect(yes.container.querySelector(".strays__twins")?.textContent).toBe(
      "StrykerJS counts 6: it made 2 of these changes twice.",
    );
    cleanup();
    const no = render1(mutants(), {
      strykerCounts: { ...stryker, total: 7 },
      mutantCounts: counts,
    });
    expect(no.container.querySelector(".strays__twins")).toBeNull();
  });

  it("16.22 a row holds the drawing inside .species-legend with no other content, the name, the kind of change, the squares, the got through line and the count, each as its own element", () => {
    const { container } = render1();
    const rows = [...container.querySelectorAll("ul.strays__rows > li.stray-row")];
    expect(rows).toHaveLength(2);
    const first = rows[0];
    expect([...(first?.children ?? [])].map((el) => `${el.tagName}.${el.className}`)).toEqual([
      "DIV.species-legend",
      "DIV.stray-row__name",
      "DIV.stray-row__marks",
      "P.stray-row__count",
    ]);
    expect(first?.querySelector(".species-legend")?.children).toHaveLength(1);
    expect(first?.querySelector(".species-legend > .creature svg")).not.toBeNull();
    expect(first?.querySelector(".stray-row__species")?.textContent).toBe("Borderling");
    expect(first?.querySelector(".stray-row__kind")?.textContent).not.toBe("");
    expect(first?.querySelector(".stray-row__count")?.textContent).toBe("1 of 3 caught");
    expect(rows[1]?.querySelector(".stray-row__species")?.textContent).toBe("Miscount");
  });

  it("16.22 the drawing is inside .species-legend and no ancestor has the class strays-strip", () => {
    const { container } = render1();
    for (const svg of container.querySelectorAll("svg")) {
      expect(svg.closest(".species-legend")).not.toBeNull();
      expect(svg.closest(".strays-strip")).toBeNull();
      expect(svg.getAttribute("width")).toBe("96");
    }
  });

  it("16.23 a caught square and a square that got through differ by data-state, no square is an svg and no square holds text", () => {
    const { container } = render1();
    const squares = [...(container.querySelector(".stray-row__squares")?.children ?? [])];
    expect(squares).toHaveLength(3);
    expect(squares.map((s) => s.getAttribute("data-state"))).toEqual([
      "caught",
      "through",
      "through",
    ]);
    for (const square of squares) {
      expect(square.tagName).toBe("SPAN");
      expect(square.className).toBe("stray-square");
      expect(square.textContent).toBe("");
      expect(square.children).toHaveLength(0);
    }
  });

  it("16.23 the squares that got through come last in the group", () => {
    const list = [
      stray("s1", { state: "survivor" }),
      stray("k1", { state: "killed" }),
      stray("s2", { state: "in-the-dark" }),
      stray("k2", { state: "killed" }),
    ];
    const { container } = render1(list);
    const states = [...container.querySelectorAll(".stray-square")].map((s) =>
      s.getAttribute("data-state"),
    );
    expect(states).toEqual(["caught", "caught", "through", "through"]);
  });

  it("16.23 the group of squares is one element with role img and the accessible name Species: K' of N' caught, G got through", () => {
    const { container } = render1();
    const groups = [...container.querySelectorAll(".stray-row__squares")];
    expect(groups.map((g) => g.getAttribute("role"))).toEqual(["img", "img"]);
    expect(groups.map((g) => g.getAttribute("aria-label"))).toEqual([
      "Borderling: 1 of 3 caught, 2 got through",
      "Miscount: 1 of 1 caught, 0 got through",
    ]);
  });

  it("16.22 the line G got through is p.stray-row__through-line holding span.stray-row__through, and is absent when G is 0", () => {
    const { container } = render1();
    const rows = [...container.querySelectorAll(".stray-row")];
    const line = rows[0]?.querySelector("p.stray-row__through-line");
    expect(line?.textContent).toBe("2 got through");
    expect(line?.querySelector("span.stray-row__through")?.textContent).toBe("2 got through");
    expect(rows[1]?.querySelector(".stray-row__through-line")).toBeNull();
  });

  it("16.23 the overflow link points to #/plain", () => {
    const list = Array.from({ length: 62 }, (_, i) =>
      stray(`k${i}`, { state: "killed", line: i + 1 }),
    );
    const { container } = render1(list);
    expect(container.querySelectorAll(".stray-square")).toHaveLength(60);
    const more = container.querySelector(".stray-row__links a");
    expect(more?.textContent).toBe("2 more strays in the plain view");
    expect(more?.getAttribute("href")).toBe("#/plain");
  });

  it("16.24 each stray link is a plain a with the accessible name Species, state: file:line and the visible text file:line, and none has the class creature-link", () => {
    const { container } = render1();
    const links = [...container.querySelectorAll(".stray-row__links a")];
    expect(links.map((a) => a.getAttribute("aria-label"))).toEqual([
      "Borderling, no test runs this code: src/a.ts:2",
      "Borderling, survived: src/b.ts:9",
    ]);
    expect(links.map((a) => a.textContent)).toEqual(["src/a.ts:2", "src/b.ts:9"]);
    expect(links.map((a) => a.getAttribute("href"))).toEqual(["#/mutant/c", "#/mutant/b"]);
    for (const a of links) expect(a.classList.contains("creature-link")).toBe(false);
  });

  it("16.24 the overflow link of the strays that got through", () => {
    const list = Array.from({ length: 8 }, (_, i) =>
      stray(`s${i}`, { state: "survivor", line: i + 1 }),
    );
    const { container } = render1(list);
    const links = [...container.querySelectorAll(".stray-row__links a")];
    expect(links).toHaveLength(7);
    expect(links[6]?.textContent).toBe("2 more that got through, in the plain view");
    expect(links[6]?.getAttribute("href")).toBe("#/plain");
  });
});
