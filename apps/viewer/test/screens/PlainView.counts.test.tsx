import { cleanup, render } from "@testing-library/react";
import { useEffect } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { RunProvider, useRun } from "../../src/app/run-context.js";
import type { RunModel } from "../../src/loader/run-model.js";
import { PlainView } from "../../src/screens/PlainView.js";
import { fixtureRun } from "./verdict-harness.js";

function Loader({ value }: { value: RunModel }) {
  const { applyLoad } = useRun();
  useEffect(() => {
    applyLoad({ ok: true, value });
  }, [applyLoad, value]);
  return null;
}

const open = (value: RunModel) =>
  render(
    <RunProvider>
      <Loader value={value} />
      <PlainView />
    </RunProvider>,
  );

const STATES = [
  ["survivor", "survived"],
  ["killed", "killed"],
  ["in-the-dark", "no test runs this code"],
  ["ghost", "ghost, not counted"],
  ["not-counted", "not counted"],
] as const;

afterEach(cleanup);

describe("Plain view counts", () => {
  it("33.4 the five counts are one dl of five div, each with one dt and one dd, in the order and with the labels and data-testid values of the criterion", () => {
    const { container } = open(fixtureRun());
    const lists = container.querySelectorAll("dl");
    expect(lists).toHaveLength(1);
    const items = [...(lists[0]?.children ?? [])];
    expect(items.map((el) => el.tagName)).toEqual(["DIV", "DIV", "DIV", "DIV", "DIV"]);
    for (const item of items) {
      expect(item.querySelectorAll("dt")).toHaveLength(1);
      expect(item.querySelectorAll("dd")).toHaveLength(1);
      expect(item.children).toHaveLength(2);
    }
    expect(items.map((el) => el.querySelector("dt")?.textContent)).toEqual(
      STATES.map(([, label]) => label),
    );
    expect(items.map((el) => el.querySelector("dd")?.getAttribute("data-testid"))).toEqual(
      STATES.map(([state]) => `count-${state}`),
    );
  });

  it("33.4 each number is the count of Mutants in that state", () => {
    const run = fixtureRun();
    const { container } = open(run);
    const shown = (state: string) =>
      container.querySelector(`[data-testid="count-${state}"]`)?.textContent;
    // m1 and m6 survived; m5 is the one ghost.
    expect(shown("survivor")).toBe("2");
    expect(shown("ghost")).toBe("1");
    for (const [state] of STATES) {
      expect(shown(state)).toBe(String(run.mutants.filter((m) => m.state === state).length));
    }
  });
});
