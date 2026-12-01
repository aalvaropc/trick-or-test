import { cleanup, render } from "@testing-library/react";
import { useEffect } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { RunProvider, useRun } from "../../src/app/run-context.js";
import * as screenTitleModule from "../../src/app/screen-title.js";
import { joinRun } from "../../src/loader/join-run.js";
import { parseFile } from "../../src/loader/parse.js";
import { buildRunModel, type RunModel } from "../../src/loader/run-model.js";
import type { ParsedFile } from "../../src/loader/types.js";
import { Verdict } from "../../src/screens/Verdict.js";
import { readFixture } from "../fixtures/load.js";

const parsed = (kind: "mutation-report" | "verdict", name: string): ParsedFile => {
  const result = parseFile(kind, readFixture(name), name);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
};

const load = (withVerdict: boolean): RunModel => {
  const files = [parsed("mutation-report", "report.json")];
  if (withVerdict) files.push(parsed("verdict", "verdict.json"));
  const joined = joinRun(files);
  if (!joined.ok) throw new Error(joined.error.message);
  return buildRunModel(joined.value);
};

function Loader({ model }: { model: RunModel }) {
  const { applyLoad } = useRun();
  useEffect(() => {
    applyLoad({ ok: true, value: model });
  }, [applyLoad, model]);
  return null;
}

const setup = (model: RunModel) =>
  render(
    <RunProvider>
      <Loader model={model} />
      <Verdict />
    </RunProvider>,
  );

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  window.location.hash = "";
});

describe("Verdict head", () => {
  it("14.1 the single h1 reads the headline of the open Run", () => {
    const { container } = setup(load(true));
    const headings = container.querySelectorAll("h1");
    expect(headings).toHaveLength(1);
    expect(headings[0]?.textContent).toBe("1 of 2 planted bugs caught. One got through.");
    expect(headings[0]?.children).toHaveLength(0);
  });

  it("14.2 T equal to 0 gives the h1 No planted bug was counted.", () => {
    const base = load(true);
    const run: RunModel = {
      ...base,
      mutants: base.mutants.map((m) => ({ ...m, requirement: undefined })),
    };
    const { container } = setup(run);
    expect(container.querySelector("h1")?.textContent).toBe("No planted bug was counted.");
  });

  it("14.3 without a Verdict_File the h1 reads Mutants that survived the tests, the message no verdict file was loaded is shown and no run line, Lead or Figures is drawn", () => {
    const { container } = setup(load(false));
    expect(container.querySelector("h1")?.textContent).toBe("Mutants that survived the tests");
    const messages = Array.from(container.querySelectorAll("p")).map((p) => p.textContent);
    expect(messages).toContain("no verdict file was loaded");
    expect(container.querySelector(".verdict__run-line")).toBeNull();
    expect(container.querySelector(".verdict__lead")).toBeNull();
    expect(container.querySelector(".verdict__figures")).toBeNull();
  });

  it("14.12 the Verdict does not draw the Headline component", () => {
    const { container } = setup(load(true));
    expect(container.querySelectorAll('[data-testid="headline-surviving"]')).toHaveLength(1);
    expect(container.querySelectorAll('[data-testid="headline-killed"]')).toHaveLength(1);
    expect(container.querySelector('[data-testid="headline-guarded"]')).toBeNull();
    expect(container.querySelector('[data-testid="headline-unguarded"]')).toBeNull();
    expect(container.querySelector(".headline__counts")).toBeNull();
  });

  it("14.4 the Verdict does not call screenTitle", () => {
    const spy = vi.spyOn(screenTitleModule, "screenTitle");
    setup(load(true));
    expect(spy).not.toHaveBeenCalled();
  });

  it("19.2 Verdict is a plain function that takes no argument", () => {
    expect(typeof Verdict).toBe("function");
    expect(Verdict.length).toBe(0);
    expect((Verdict as unknown as { $$typeof?: symbol }).$$typeof).toBeUndefined();
  });

  it("19.8 the old run bar, the old lead paragraph and the two old actions are gone", () => {
    const { container } = setup(load(true));
    expect(container.querySelector(".run-bar")).toBeNull();
    expect(container.querySelector(".verdict__actions")).toBeNull();
    expect(container.querySelector('a[href="#/hunt"].button')).toBeNull();
    expect(container.textContent).not.toContain("Each creature below is a deliberate bug");
    const leads = container.querySelectorAll("p.verdict__lead");
    for (const lead of Array.from(leads)) {
      expect(lead.textContent).not.toContain("Each creature below");
    }
  });
});
