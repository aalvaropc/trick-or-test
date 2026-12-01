import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Lead } from "../../../src/screens/verdict/Lead.js";

afterEach(cleanup);

describe("Lead", () => {
  it("14.7 the Lead is one p.verdict__lead and its textContent joins the sentences with one space", () => {
    const { container } = render(
      <Lead sentences={["All 47 tests pass.", "StrykerJS scores them 40 of 42."]} />,
    );
    const paragraphs = container.querySelectorAll("p");
    expect(paragraphs).toHaveLength(1);
    expect(paragraphs[0]?.className).toBe("verdict__lead");
    expect(paragraphs[0]?.textContent).toBe("All 47 tests pass. StrykerJS scores them 40 of 42.");
    expect(paragraphs[0]?.children).toHaveLength(0);
  });

  it("14.8 no sentence draws no paragraph", () => {
    const { container } = render(<Lead sentences={[]} />);
    expect(container.innerHTML).toBe("");
  });
});
