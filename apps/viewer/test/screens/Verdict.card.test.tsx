import { cleanup, render } from "@testing-library/react";
import { useEffect } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { RunProvider, useRun } from "../../src/app/run-context.js";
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
const load = (): RunModel => {
  const joined = joinRun([
    parsed("mutation-report", "report.json"),
    parsed("verdict", "verdict.json"),
  ]);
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
  ).container;

afterEach(() => {
  cleanup();
  window.location.hash = "";
});

describe("Verdict card", () => {
  it("15.1 the card of the committed fixture names the first unguarded promise and m6", () => {
    const c = setup(load());
    const card = c.querySelector("article.verdict__card");
    expect(card).not.toBeNull();
    expect(card?.querySelector(".verdict__card-id")?.textContent).toBe("2.1 unguarded");
    expect(card?.querySelector("a.verdict__card-cta")?.getAttribute("href")).toBe("#/mutant/m6");
    expect(c.querySelector(".verdict__area")?.getAttribute("data-card")).toBe("true");
  });

  it("18.5 without a card the left column is the full area", () => {
    const base = load();
    const run: RunModel = {
      ...base,
      mutants: base.mutants.filter((m) => m.state !== "survivor" && m.state !== "in-the-dark"),
    };
    const c = setup(run);
    expect(c.querySelector("article.verdict__card")).toBeNull();
    const area = c.querySelector(".verdict__area");
    expect(area?.hasAttribute("data-card")).toBe(false);
    expect(area?.children).toHaveLength(1);
    expect(area?.children[0]?.className).toBe("verdict__left");
  });

  it("18.6 the document order is run line, card, Lead, Figures", () => {
    const c = setup(load());
    const parts = [
      "p.verdict__run-line",
      "article.verdict__card",
      "p.verdict__lead",
      "dl.verdict__figures",
    ].map((selector) => c.querySelector(selector) as Element);
    for (let i = 1; i < parts.length; i++) {
      expect(
        (parts[i - 1] as Element).compareDocumentPosition(parts[i] as Element) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    }
    expect(c.querySelector(".verdict__area")?.children).toHaveLength(2);
  });
});
