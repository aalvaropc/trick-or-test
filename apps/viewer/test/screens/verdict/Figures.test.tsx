import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Figures } from "../../../src/screens/verdict/Figures.js";
import type { FigureEntry } from "../../../src/screens/verdict/figures.js";

afterEach(cleanup);

const entries: FigureEntry[] = [
  {
    id: "planted",
    label: "Planted bugs",
    wide: false,
    values: [
      { text: "24", caption: "caught", tone: "good", testId: "headline-killed" },
      { text: "0", caption: "got through", tone: "plain", testId: "headline-surviving" },
    ],
  },
  {
    id: "stryker",
    label: "StrykerJS score",
    wide: false,
    values: [
      { text: "40 of 42", caption: undefined, tone: "plain", testId: undefined },
      { text: "95.2 %", caption: "of its own changes caught", tone: "plain", testId: undefined },
    ],
  },
  {
    id: "killed",
    label: "30 caught in all, planted bugs and strays",
    wide: true,
    values: [{ text: "5", caption: "by both kinds of test", tone: "bad", testId: undefined }],
  },
];

describe("Figures", () => {
  it("14.9 the Figures are one dl with one div per entry, each holding one dt and one or more dd", () => {
    const { container } = render(<Figures entries={entries} />);
    const lists = container.querySelectorAll("dl.verdict__figures");
    expect(lists).toHaveLength(1);
    const divs = lists[0]?.children ?? [];
    expect(divs).toHaveLength(3);
    for (const div of Array.from(divs)) {
      expect(div.tagName).toBe("DIV");
      expect(div.querySelectorAll(":scope > dt")).toHaveLength(1);
      expect(div.querySelectorAll(":scope > dd").length).toBeGreaterThanOrEqual(1);
    }
    expect(divs[1]?.querySelectorAll("dd")).toHaveLength(2);
  });

  it("14.10 a dd holds a span.verdict__figure-number and a caption, and its textContent reads 24 caught", () => {
    const { container } = render(<Figures entries={entries} />);
    const dd = container.querySelector("dd");
    expect(dd?.textContent).toBe("24 caught");
    const spans = dd?.querySelectorAll("span") ?? [];
    expect(spans).toHaveLength(2);
    expect(spans[0]?.className).toBe("verdict__figure-number");
    expect(spans[0]?.textContent).toBe("24");
    expect(spans[1]?.className).toBe("verdict__figure-caption");
    expect(spans[1]?.textContent).toBe("caught");
  });

  it("14.10 the second part of a stryker entry is one dd.verdict__figure-note with no number span", () => {
    const { container } = render(<Figures entries={entries} />);
    const note = container.querySelector("dd.verdict__figure-note");
    expect(note?.textContent).toBe("95.2 % of its own changes caught");
    expect(note?.querySelector("span")).toBeNull();
    expect(note?.hasAttribute("data-tone")).toBe(false);
  });

  it("14.10 a dd without a caption holds the number alone", () => {
    const { container } = render(<Figures entries={entries} />);
    const dd = container.querySelectorAll("dd")[2];
    expect(dd?.textContent).toBe("40 of 42");
    expect(dd?.querySelectorAll("span")).toHaveLength(1);
  });

  it("18.10 data-tone on each number", () => {
    const { container } = render(<Figures entries={entries} />);
    const tones = Array.from(container.querySelectorAll(".verdict__figure-number")).map((n) =>
      n.getAttribute("data-tone"),
    );
    expect(tones).toEqual(["good", "plain", "plain", "bad"]);
  });

  it("14.12 the two test ids hold digits only", () => {
    const { container } = render(<Figures entries={entries} />);
    expect(container.querySelector('[data-testid="headline-killed"]')?.textContent).toBe("24");
    expect(container.querySelector('[data-testid="headline-surviving"]')?.textContent).toBe("0");
    expect(container.querySelectorAll("[data-testid]")).toHaveLength(2);
  });

  it("14.9 no entry draws no list", () => {
    const { container } = render(<Figures entries={[]} />);
    expect(container.innerHTML).toBe("");
  });
});
