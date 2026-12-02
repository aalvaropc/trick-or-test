import { cleanup, render } from "@testing-library/react";
import { useEffect } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { RunProvider, useRun } from "../../src/app/run-context.js";
import { joinRun } from "../../src/loader/join-run.js";
import { parseFile } from "../../src/loader/parse.js";
import { buildRunModel, type RunModel } from "../../src/loader/run-model.js";
import type { ParsedFile } from "../../src/loader/types.js";
import { Verdict } from "../../src/screens/Verdict.js";
import { readFixture } from "../fixtures/load.js";

const parsed = (kind: "mutation-report" | "verdict" | "history", name: string): ParsedFile => {
  const result = parseFile(kind, readFixture(name), name);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
};
const model = (): RunModel => {
  const joined = joinRun([
    parsed("mutation-report", "report.json"),
    parsed("verdict", "verdict.json"),
    parsed("history", "history.jsonl"),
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

const setup = () =>
  render(
    <RunProvider>
      <Loader value={model()} />
      <Verdict />
    </RunProvider>,
  );

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  window.location.hash = "";
});

describe("Verdict strays and old components", () => {
  it("19.4 the Verdict draws at least one Seal, one survivor in .seal__survivors and one drawing in .species-legend for the committed fixture", () => {
    const { container } = setup();
    expect(container.querySelector(".seal__drawing")).not.toBeNull();
    expect(container.querySelector(".seal__survivors svg")).not.toBeNull();
    expect(container.querySelector(".species-legend svg")).not.toBeNull();
  });

  it("19.5 the Verdict no longer draws the panel Who killed them, the strip, the legend section, Release the hunt or Plain table view", () => {
    const { container } = setup();
    expect(
      container.querySelector(".who-killed, .strays-strip, section.species-legend"),
    ).toBeNull();
    const headings = [...container.querySelectorAll("h2")].map((h) => h.textContent);
    expect(headings).not.toContain("Who killed them");
    expect(headings).not.toContain("Species");
    expect(headings).not.toContain("Strays");
    const text = container.textContent ?? "";
    expect(text).not.toContain("Release the hunt");
    expect(text).not.toContain("Plain table view");
  });
});
