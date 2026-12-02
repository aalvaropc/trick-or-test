import { cleanup, fireEvent, render, screen } from "@testing-library/react";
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

afterEach(cleanup);

describe("Plain view headers", () => {
  it("33.5 the seven visible headers read Bug, Kind of change, Result, Status, Promise, File and line, Caught by, in this order", () => {
    const { container } = open();
    const labels = [...container.querySelectorAll("thead th")].map(
      (th) => th.querySelector("button")?.firstChild?.textContent,
    );
    expect(labels).toEqual([
      "Bug",
      "Kind of change",
      "Result",
      "Status",
      "Promise",
      "File and line",
      "Caught by",
    ]);
  });

  it("33.5 each th holds one button of type button as its direct child", () => {
    const { container } = open();
    const headers = [...container.querySelectorAll("thead th")];
    expect(headers).toHaveLength(7);
    for (const th of headers) {
      expect(th.querySelectorAll(":scope > button[type='button']")).toHaveLength(1);
      expect(th.children).toHaveLength(1);
    }
  });

  it("33.5 the sorted header shows its direction word after its label", () => {
    const { container } = open();
    const bug = container.querySelector("thead th button") as HTMLElement;
    expect(bug.textContent).toBe("Bug");
    fireEvent.click(bug);
    expect(bug.textContent).toBe("Bug ascending");
    fireEvent.click(bug);
    expect(bug.textContent).toBe("Bug descending");
  });

  it("33.1 the h1 is Plain view", () => {
    open();
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Plain view");
  });
});
