import { cleanup, render } from "@testing-library/react";
import { useEffect } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { RunProvider, useRun } from "../../src/app/run-context.js";
import { joinRun } from "../../src/loader/join-run.js";
import { parseFile } from "../../src/loader/parse.js";
import { buildRunModel, type RunModel } from "../../src/loader/run-model.js";
import type { ParsedFile } from "../../src/loader/types.js";
import { PlainView } from "../../src/screens/PlainView.js";
import { readFixture } from "../fixtures/load.js";

const parsed = (kind: "mutation-report" | "verdict", name: string): ParsedFile => {
  const result = parseFile(kind, readFixture(name), name);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
};

const model = (): RunModel => {
  const joined = joinRun([
    parsed("mutation-report", "report.json"),
    parsed("verdict", "verdict.json"),
  ]);
  if (!joined.ok) throw new Error(joined.error.message);
  return buildRunModel(joined.value);
};

function Loader({ value }: { value: RunModel }) {
  const { applyLoad } = useRun();
  useEffect(() => {
    applyLoad({ ok: true, value });
  }, [applyLoad, value]);
  return null;
}

afterEach(cleanup);

describe("Plain view Result cell", () => {
  it("34.6 the Result cell carries data-state survivor, in-the-dark or other, and its text is unchanged", () => {
    const { container } = render(
      <RunProvider>
        <Loader value={model()} />
        <PlainView />
      </RunProvider>,
    );
    const results = [...container.querySelectorAll("tbody tr")].map((row) => {
      const cell = row.querySelectorAll("td")[2] as HTMLElement;
      return { text: cell.textContent ?? "", state: cell.getAttribute("data-state") };
    });
    expect(results.length).toBeGreaterThan(0);
    for (const { text, state } of results) {
      if (text === "survived") expect(state, text).toBe("survivor");
      else if (text === "no test runs this code") expect(state, text).toBe("in-the-dark");
      else expect(state, text).toBe("other");
    }
    const states = new Set(results.map((r) => r.state));
    expect(states.has("survivor")).toBe(true);
    expect(states.has("other")).toBe(true);
  });
});
