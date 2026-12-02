import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { PromisesBlock } from "../../../src/screens/verdict/PromisesBlock.js";
import { mutant, runModel } from "./model-fixtures.js";

afterEach(cleanup);

const coverage = [
  { criterion: "1.1", status: "guarded" },
  { criterion: "1.2", status: "guarded" },
  { criterion: "2.1", status: "unguarded" },
  { criterion: "3.1", status: "skipped", reason: "no export shows it" },
];
const mutants = [mutant("m6", { requirement: "2.1" })];

describe("16 the promises block", () => {
  it("16.6 heading and line", () => {
    const { container } = render(<PromisesBlock model={runModel({ coverage, mutants })} />);
    expect(container.querySelector("h2")?.textContent).toBe("All 4 promises of the spec");
    expect(container.querySelector(".verdict__block-line")?.textContent).toBe(
      "A seal is the state of one promise. Open a requirement to read its promises and why any was set aside.",
    );
  });

  it("16.6 the heading reads The 1 promise of the spec for one promise", () => {
    const { container } = render(
      <PromisesBlock model={runModel({ coverage: [{ criterion: "1.1", status: "guarded" }] })} />,
    );
    expect(container.querySelector("h2")?.textContent).toBe("The 1 promise of the spec");
  });

  it("16.6 no block is drawn for an empty coverage list", () => {
    const { container } = render(<PromisesBlock model={runModel({})} />);
    expect(container.querySelector(".promises")).toBeNull();
  });

  it("16.7 the legend holds one li per status present, each with its Seal, count and text", () => {
    const { container } = render(<PromisesBlock model={runModel({ coverage, mutants })} />);
    const items = [...container.querySelectorAll("ul.promises__legend > li")];
    expect(items.map((li) => li.querySelector("p")?.textContent)).toEqual([
      "2 guarded: the planted bug was caught",
      "1 unguarded: it got through",
      "1 set aside: no bug can show it",
    ]);
    for (const li of items) expect(li.querySelectorAll("svg.seal__drawing")).toHaveLength(1);
  });

  it("16.7 the block draws the groups of the seal grid after the legend", () => {
    const { container } = render(<PromisesBlock model={runModel({ coverage, mutants })} />);
    expect(container.querySelectorAll(".seal-grid > details.promise-group")).toHaveLength(3);
  });
});
