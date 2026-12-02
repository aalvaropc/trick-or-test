import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { RunLine } from "../../../src/screens/verdict/RunLine.js";

afterEach(cleanup);

describe("RunLine", () => {
  it("14.6 the run line is p.verdict__run-line and its textContent is the whole line", () => {
    const { container } = render(
      <RunLine
        parts={{
          specName: "cart-pricing",
          rest: ["47 tests", "commit 9045d26", "2026-11-27, 04:03 UTC"],
        }}
      />,
    );
    const line = container.querySelectorAll("p.verdict__run-line");
    expect(line).toHaveLength(1);
    expect(line[0]?.textContent).toBe(
      "cart-pricing · 47 tests · commit 9045d26 · 2026-11-27, 04:03 UTC",
    );
  });

  it("14.6 the spec name is span.verdict__spec-name and nothing else is a span", () => {
    const { container } = render(
      <RunLine parts={{ specName: "cart-pricing", rest: ["1 test", "commit abc"] }} />,
    );
    const spans = container.querySelectorAll("span");
    expect(spans).toHaveLength(1);
    expect(spans[0]?.className).toBe("verdict__spec-name");
    expect(spans[0]?.textContent).toBe("cart-pricing");
  });

  it("14.6 no part gives no element", () => {
    const { container } = render(<RunLine parts={undefined} />);
    expect(container.innerHTML).toBe("");
  });

  it("14.6 without a spec name the line holds the other parts and no span", () => {
    const { container } = render(<RunLine parts={{ specName: undefined, rest: ["2 tests"] }} />);
    expect(container.querySelector("p.verdict__run-line")?.textContent).toBe("2 tests");
    expect(container.querySelectorAll("span")).toHaveLength(0);
  });
});
