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

describe("Plain view lead", () => {
  it("33.2 the lead is one p in the main area before the counts, holding the two sentences with one space between them", () => {
    const { container } = render(
      <RunProvider>
        <Loader value={model()} />
        <PlainView />
      </RunProvider>,
    );
    const main = container.querySelector("main") ?? container;
    const leads = main.querySelectorAll("p.plain__lead");
    expect(leads).toHaveLength(1);
    const lead = leads[0] as HTMLElement;
    expect(lead.textContent).toBe(
      "The same run as one table: every planted bug and every stray, one per row. Select a column header to sort.",
    );
    const counts = main.querySelector("dl.state-counts") as HTMLElement;
    expect(lead.compareDocumentPosition(counts) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("33.2 no lead is drawn when no Run is open", () => {
    const { container } = render(
      <RunProvider>
        <PlainView />
      </RunProvider>,
    );
    expect(container.querySelector(".plain__lead")).toBeNull();
    expect(container.textContent).toContain("no run is loaded");
  });
});
