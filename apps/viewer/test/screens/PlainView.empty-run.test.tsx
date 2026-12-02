import { cleanup, fireEvent, render } from "@testing-library/react";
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

afterEach(cleanup);

describe("Plain view with no Mutant and with no Run", () => {
  it("33.10 a Run with no Mutant keeps the seven headers, operable, and one row spanning seven columns that reads this run has no bugs", () => {
    const empty: RunModel = { ...fixtureRun(), mutants: [] };
    const { container } = render(
      <RunProvider>
        <Loader value={empty} />
        <PlainView />
      </RunProvider>,
    );
    const buttons = [...container.querySelectorAll<HTMLElement>("thead th button")];
    expect(buttons.map((b) => b.firstChild?.textContent)).toEqual([
      "Bug",
      "Kind of change",
      "Result",
      "Status",
      "Promise",
      "File and line",
      "Caught by",
    ]);
    const rows = container.querySelectorAll("tbody tr");
    expect(rows).toHaveLength(1);
    const cells = rows[0]?.querySelectorAll("td") ?? [];
    expect(cells).toHaveLength(1);
    expect(cells[0]?.getAttribute("colspan")).toBe("7");
    expect(cells[0]?.textContent).toBe("this run has no bugs");
    fireEvent.click(buttons[0] as HTMLElement);
    expect(buttons[0]?.closest("th")?.getAttribute("aria-sort")).toBe("ascending");
    expect(container.querySelectorAll("tbody tr")).toHaveLength(1);
  });

  it("33.10 no Run shows no run is loaded and no table", () => {
    const { container } = render(
      <RunProvider>
        <PlainView />
      </RunProvider>,
    );
    expect(container.querySelector("main")?.textContent).toBe("no run is loaded");
    expect(container.querySelector("table")).toBeNull();
  });
});
