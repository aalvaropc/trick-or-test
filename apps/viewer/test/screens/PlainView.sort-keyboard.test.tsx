import { cleanup, render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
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

const open = () =>
  render(
    <RunProvider>
      <Loader value={fixtureRun()} />
      <PlainView />
    </RunProvider>,
  );

const buttons = (container: HTMLElement): HTMLElement[] => [
  ...container.querySelectorAll<HTMLElement>("thead th button"),
];

afterEach(cleanup);

describe("Plain view sorting with the keyboard", () => {
  it("33.9 Enter on a header button sorts the column", async () => {
    const user = userEvent.setup();
    const { container } = open();
    const bug = buttons(container)[0] as HTMLElement;
    bug.focus();
    await user.keyboard("{Enter}");
    expect(bug.closest("th")?.getAttribute("aria-sort")).toBe("ascending");
  });

  it("33.9 Space on a header button sorts the column", async () => {
    const user = userEvent.setup();
    const { container } = open();
    const bug = buttons(container)[0] as HTMLElement;
    bug.focus();
    await user.keyboard(" ");
    expect(bug.closest("th")?.getAttribute("aria-sort")).toBe("ascending");
  });

  it("33.9 Tab reaches every header button", async () => {
    const user = userEvent.setup();
    const { container } = open();
    const all = buttons(container);
    expect(all).toHaveLength(7);
    const reached: Element[] = [];
    // The links before the table come first, so tab until the first header button is focused.
    for (let i = 0; i < 40 && !reached.includes(all[6] as HTMLElement); i += 1) {
      await user.tab();
      if (all.includes(document.activeElement as HTMLElement))
        reached.push(document.activeElement as Element);
    }
    expect(reached).toEqual(all);
  });
});
