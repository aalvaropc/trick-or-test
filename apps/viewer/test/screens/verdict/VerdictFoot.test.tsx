import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { VerdictFoot } from "../../../src/screens/verdict/VerdictFoot.js";
import { runModel } from "./model-fixtures.js";

afterEach(cleanup);

const withPromise = () =>
  runModel({
    coverage: [{ criterion: "1.1", status: "guarded" }],
    metadata: { engineVersion: "1.2.3", seed: 0 } as never,
  }).verdict;

describe("16 and 21 the foot", () => {
  it("16.26 the sentence, the tools line and no second run bar", () => {
    const { container } = render(<VerdictFoot verdict={withPromise()} historyLength={0} />);
    const foot = container.querySelector("footer.verdict__foot");
    expect(foot?.querySelector("p.verdict__foot-note")?.textContent).toBe(
      "A guarded promise means its planted bug was caught. It does not prove the promise.",
    );
    expect(foot?.querySelector("p.verdict__foot-tools")?.textContent).toBe("engine 1.2.3 · seed 0");
    expect(container.querySelector(".run-bar, .verdict__run-line")).toBeNull();
  });

  it("21.5 the files line and its links only when an origin is passed, and no link without one", () => {
    const without = render(<VerdictFoot verdict={withPromise()} historyLength={3} />);
    expect(without.container.querySelector(".verdict__foot-files")).toBeNull();
    expect(without.container.querySelector("a")).toBeNull();
    cleanup();
    const { container } = render(
      <VerdictFoot verdict={withPromise()} origin="after" historyLength={3} />,
    );
    expect(container.querySelector("p.verdict__foot-files")?.textContent).toBe(
      "The files of this run:",
    );
    const links = [...container.querySelectorAll(".verdict__foot-links a")];
    expect(links.map((a) => a.textContent)).toEqual([
      "verdict.json",
      "mutation-report.json",
      "history.jsonl",
    ]);
    expect(links.map((a) => a.getAttribute("href"))).toEqual([
      "/demo/after/verdict.json",
      "/demo/after/mutation-report.json",
      "/demo/after/history.jsonl",
    ]);
  });

  it("21.6 the file links are a elements", () => {
    const { container } = render(
      <VerdictFoot verdict={withPromise()} origin="before" historyLength={0} />,
    );
    const links = container.querySelectorAll(".verdict__foot-links > li > a");
    expect(links).toHaveLength(2);
    expect(container.querySelector("button")).toBeNull();
  });
});
