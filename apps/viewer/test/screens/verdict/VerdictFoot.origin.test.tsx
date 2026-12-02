import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { VerdictFoot } from "../../../src/screens/verdict/VerdictFoot.js";
import { runModel } from "./model-fixtures.js";

afterEach(cleanup);

const verdict = () => runModel({ coverage: [{ criterion: "1.1", status: "guarded" }] }).verdict;

describe("21 the foot with an origin", () => {
  it("21.5 The files of this run: and the links appear with an origin and never without one", () => {
    const without = render(<VerdictFoot verdict={verdict()} historyLength={2} />);
    expect(without.container.textContent).not.toContain("The files of this run:");
    expect(without.container.querySelectorAll(".verdict__foot-links a")).toHaveLength(0);
    cleanup();
    const withOrigin = render(
      <VerdictFoot verdict={verdict()} origin="before" historyLength={2} />,
    );
    expect(withOrigin.container.textContent).toContain("The files of this run:");
    expect(
      [...withOrigin.container.querySelectorAll(".verdict__foot-links a")].map((a) =>
        a.getAttribute("href"),
      ),
    ).toEqual([
      "/demo/before/verdict.json",
      "/demo/before/mutation-report.json",
      "/demo/before/history.jsonl",
    ]);
  });
});
