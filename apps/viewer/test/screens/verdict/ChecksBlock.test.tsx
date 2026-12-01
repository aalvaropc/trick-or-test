import { cleanup, render } from "@testing-library/react";
import type { MutantCounts } from "trick-or-test/report";
import { afterEach, describe, expect, it } from "vitest";
import { ChecksBlock } from "../../../src/screens/verdict/ChecksBlock.js";
import { runModel } from "./model-fixtures.js";

afterEach(cleanup);

function counts(spec: Partial<MutantCounts["spec"]>): MutantCounts {
  return {
    spec: {
      Killed: 0,
      Survived: 0,
      Timeout: 0,
      Ghost: 0,
      InvalidWitness: 0,
      CompileError: 0,
      NotApplicable: 0,
      ...spec,
    },
    twinsMerged: 0,
  };
}

const drawn = () =>
  render(
    <ChecksBlock
      model={runModel({
        mutantCounts: counts({
          Killed: 20,
          Survived: 3,
          Ghost: 1,
          InvalidWitness: 1,
          NotApplicable: 2,
          CompileError: 1,
        }),
      })}
    />,
  ).container;

describe("16 the checks block", () => {
  it("16.1 the block is not drawn without mutantCounts", () => {
    const { container } = render(<ChecksBlock model={runModel({})} />);
    expect(container.querySelector(".checks")).toBeNull();
    expect(container.textContent).toBe("");
  });

  it("16.2 the heading is one text in the h2", () => {
    const h2 = drawn().querySelector("h2");
    expect(h2?.textContent).toBe("23 of 28 planted bugs passed every check.");
    expect(h2?.children).toHaveLength(0);
  });

  it("16.3 the two sentences", () => {
    const root = drawn();
    expect(root.querySelector(".verdict__block-line")?.textContent).toBe(
      "A planted bug is one small change made to the code on purpose, built from one promise of the spec.",
    );
    expect(root.querySelector(".checks__note")?.textContent).toBe(
      "A bug that fails a check is listed apart and is not counted. The engine runs these checks without an LLM.",
    );
  });

  it("16.4 the band is an ol of four li, each holding span.checks__number and span.checks__caption, and the arrow is hidden from assistive technology", () => {
    const band = drawn().querySelector("ol.checks__band");
    const items = [...(band?.querySelectorAll(":scope > li") ?? [])];
    expect(items).toHaveLength(4);
    expect(items.map((li) => li.querySelector(".checks__number")?.textContent)).toEqual([
      "28",
      "25",
      "24",
      "23",
    ]);
    expect(items.map((li) => li.querySelector(".checks__caption")?.textContent)).toEqual([
      "written from the spec",
      "apply to the code and compile",
      "have a proof that holds on the original code",
      "change the answer when planted",
    ]);
    const arrows = [...(band?.querySelectorAll(".checks__arrow") ?? [])];
    expect(arrows).toHaveLength(3);
    for (const arrow of arrows) expect(arrow.getAttribute("aria-hidden")).toBe("true");
    expect(items[0]?.querySelector(".checks__arrow")).toBeNull();
  });
});
