import { cleanup, fireEvent, render } from "@testing-library/react";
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

const open = () =>
  render(
    <RunProvider>
      <Loader value={model()} />
      <PlainView />
    </RunProvider>,
  );

const headers = (container: HTMLElement): HTMLElement[] => [
  ...container.querySelectorAll<HTMLElement>("thead th"),
];

afterEach(cleanup);

describe("Plain view opening sort", () => {
  it("33.8 the table opens sorted by Result, descending, with aria-sort descending on that th and the word descending in its button", () => {
    const { container } = open();
    const result = headers(container)[2] as HTMLElement;
    expect(result.getAttribute("aria-sort")).toBe("descending");
    expect(result.querySelector("button")?.textContent).toBe("Result descending");
  });

  it("33.8 no other th carries aria-sort", () => {
    const { container } = open();
    const others = headers(container).filter((_, i) => i !== 2);
    expect(others).toHaveLength(6);
    for (const th of others) expect(th.hasAttribute("aria-sort")).toBe(false);
  });

  it("33.8 survived rows come before every killed row on first draw", () => {
    const { container } = open();
    const ids = [...container.querySelectorAll("tbody tr")].map(
      (r) => r.querySelector("td")?.textContent,
    );
    expect(ids.slice(0, 2)).toEqual(["m1", "m6"]);
    expect(ids.indexOf("m2")).toBeGreaterThan(1);
    expect(ids.indexOf("m7")).toBeGreaterThan(1);
    expect(ids.at(-1)).toBe("m5");
  });

  it("33.8 sorting another column removes aria-sort from Result", () => {
    const { container } = open();
    const bug = headers(container)[0]?.querySelector("button") as HTMLElement;
    fireEvent.click(bug);
    const all = headers(container);
    expect(all[2]?.hasAttribute("aria-sort")).toBe(false);
    expect(all[0]?.getAttribute("aria-sort")).toBe("ascending");
  });
});
