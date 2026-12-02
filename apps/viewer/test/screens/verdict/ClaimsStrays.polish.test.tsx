import { cleanup, render } from "@testing-library/react";
import type { BaselineTest, ClaimCounts, MutantCounts, StrykerCounts } from "trick-or-test/report";
import { afterEach, describe, expect, it } from "vitest";
import { ClaimsBlock } from "../../../src/screens/verdict/ClaimsBlock.js";
import { StraysBlock } from "../../../src/screens/verdict/StraysBlock.js";
import { baselineTest, mutant, runModel } from "./model-fixtures.js";

afterEach(cleanup);

const counts = {
  held: 1,
  notHeld: 1,
  notHeldOthersKilledAll: 1,
  notHeldOthersDidNot: 0,
  total: 3,
  unchecked: 1,
  unknownCriterion: 0,
} as unknown as ClaimCounts;

const claim = (criterion: string, outcome: string, otherTestsKilledAll?: boolean) =>
  ({
    criterion,
    outcome,
    ...(otherTestsKilledAll === undefined ? {} : { otherTestsKilledAll }),
  }) as unknown as NonNullable<BaselineTest["claims"]>[number];

const tests = [
  baselineTest("test/cart.test.ts::applies the coupon", "example", [
    claim("2.1", "not-held", true),
    claim("2.2", "held"),
  ]),
  baselineTest("lonely test", "example", [claim("3.1", "unchecked")]),
];

const strayList = (id = "c") => [
  mutant("a", { state: "killed", file: "src/b.ts", line: 4 }),
  mutant(id, { state: "survivor", file: "src/a.ts", line: 2 }),
];

describe("16 the claims block, polish", () => {
  it("16.19 the children of section.claims are heading, line, sentence, ul.claims__legend, ul.claims__rows in that order, and the legend li count equals the outcomes present", () => {
    const { container } = render(
      <ClaimsBlock model={runModel({ claimCounts: counts, baselineTests: tests })} />,
    );
    const section = container.querySelector("section.claims");
    expect([...(section?.children ?? [])].map((el) => `${el.tagName}.${el.className}`)).toEqual([
      "H2.verdict__block-heading",
      "P.verdict__block-line",
      "P.claims__sentence",
      "UL.claims__legend",
      "UL.claims__rows",
    ]);
    // The rows hold the outcomes not-held-others, held and unchecked: three.
    expect(container.querySelectorAll("ul.claims__legend > li")).toHaveLength(3);
  });
});

describe("16 the strays block, polish", () => {
  it("16.20 section.strays has p.strays__note as its second p, its text is exactly the sentence and it holds no .strays__twins without twins", () => {
    const { container } = render(<StraysBlock model={runModel({ mutants: strayList() })} />);
    const paragraphs = [...container.querySelectorAll(".strays > p")];
    expect(paragraphs).toHaveLength(2);
    expect(paragraphs[1]?.className).toBe("strays__note");
    expect(paragraphs[1]?.textContent).toBe("One square per stray, grouped by species.");
    expect(container.querySelector(".strays__twins")).toBeNull();
  });

  it("16.21 with twins the note is the sentence, one space, then span.strays__twins as its only child element, and .strays > p is still two paragraphs", () => {
    const stryker = { detected: 1, undetected: 1, total: 3 } as StrykerCounts;
    const mutantCounts = { twinsMerged: 1 } as unknown as MutantCounts;
    const { container } = render(
      <StraysBlock
        model={runModel({ mutants: strayList(), strykerCounts: stryker, mutantCounts })}
      />,
    );
    const paragraphs = [...container.querySelectorAll(".strays > p")];
    expect(paragraphs).toHaveLength(2);
    const note = paragraphs[1];
    expect(note?.className).toBe("strays__note");
    expect(note?.children).toHaveLength(1);
    expect(note?.children[0]?.className).toBe("strays__twins");
    expect(note?.textContent).toBe(
      "One square per stray, grouped by species. StrykerJS counts 3: it made 1 of these changes twice.",
    );
  });

  it("16.24 each stray link href is the hand-worked route of its id, a plain id gives #/mutant/c", () => {
    const plain = render(<StraysBlock model={runModel({ mutants: strayList("c") })} />);
    const hrefs = [...plain.container.querySelectorAll(".stray-row__links a")].map((a) =>
      a.getAttribute("href"),
    );
    expect(hrefs).toEqual(["#/mutant/c"]);
    cleanup();
    const odd = render(<StraysBlock model={runModel({ mutants: strayList("a/b::c d") })} />);
    const oddHrefs = [...odd.container.querySelectorAll(".stray-row__links a")].map((a) =>
      a.getAttribute("href"),
    );
    expect(oddHrefs).toEqual(["#/mutant/a%2Fb%3A%3Ac%20d"]);
  });

  it("16.22 the through-line and the links sit in one div.stray-row__under inside .stray-row__marks, and the row keeps its four children", () => {
    const { container } = render(<StraysBlock model={runModel({ mutants: strayList() })} />);
    const row = container.querySelector("li.stray-row");
    expect([...(row?.children ?? [])].map((el) => el.className)).toEqual([
      "species-legend",
      "stray-row__name",
      "stray-row__marks",
      "stray-row__count",
    ]);
    const under = row?.querySelectorAll(".stray-row__marks > div.stray-row__under");
    expect(under).toHaveLength(1);
    expect([...(under?.[0]?.children ?? [])].map((el) => `${el.tagName}.${el.className}`)).toEqual([
      "P.stray-row__through-line",
      "DIV.stray-row__links",
    ]);
  });
});
