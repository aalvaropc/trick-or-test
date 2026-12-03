import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { RunProvider, useRun } from "../../src/app/run-context.js";
import { SCREEN_NAMES, ScreenFrame, type ScreenId } from "../../src/app/ScreenFrame.js";
import { joinRun } from "../../src/loader/join-run.js";
import { parseFile } from "../../src/loader/parse.js";
import { buildRunModel } from "../../src/loader/run-model.js";
import { readFixture } from "../fixtures/load.js";

const SCREENS: [ScreenId, string][] = [
  ["landing", "Landing"],
  ["verdict", "Verdict"],
  ["specimen", "Autopsy"],
  ["hunt", "History"],
  ["plain", "Plain view"],
  ["bestiary", "Bestiary"],
];

const OpenRun = () => {
  const { applyLoad } = useRun();
  const report = parseFile("mutation-report", readFixture("report.json"), "report.json");
  if (!report.ok) throw new Error("fixture");
  const raw = joinRun([report.value]);
  if (!raw.ok) throw new Error("fixture");
  return (
    <button type="button" onClick={() => applyLoad({ ok: true, value: buildRunModel(raw.value) })}>
      open run
    </button>
  );
};

afterEach(() => {
  cleanup();
  document.title = "";
});

describe("screen frame tab names", () => {
  it.each(SCREENS)("10.11 %s has exactly one h1 named after the screen", (screenId) => {
    render(
      <RunProvider>
        <ScreenFrame screen={screenId} title="t">
          <p>body</p>
        </ScreenFrame>
      </RunProvider>,
    );
    const headings = document.querySelectorAll("h1");
    expect(headings).toHaveLength(1);
    expect(document.querySelector("[data-screen]")?.getAttribute("data-screen")).toBe(screenId);
  });

  it.each(SCREENS)("10.11 document title of %s contains the screen name", (screenId, name) => {
    render(
      <RunProvider>
        <ScreenFrame screen={screenId} title="t">
          {null}
        </ScreenFrame>
      </RunProvider>,
    );
    expect(document.title).toContain(name);
  });

  it("10.11 the document title follows a route change", () => {
    const view = render(
      <RunProvider>
        <ScreenFrame screen="hunt" title="t">
          {null}
        </ScreenFrame>
      </RunProvider>,
    );
    expect(document.title).toContain("History");
    view.rerender(
      <RunProvider>
        <ScreenFrame screen="verdict" title="t">
          {null}
        </ScreenFrame>
      </RunProvider>,
    );
    expect(document.title).toContain("Verdict");
    expect(document.title).not.toContain("History");
  });

  it("10.11 names cover exactly the six screens", () => {
    expect(Object.values(SCREEN_NAMES).sort()).toEqual(
      ["Autopsy", "Bestiary", "History", "Landing", "Plain view", "Verdict"].sort(),
    );
  });

  it.each(SCREENS)("9.1 %s shows a visible link to the Plain_View", (screenId) => {
    render(
      <RunProvider>
        <ScreenFrame screen={screenId} title="t">
          {null}
        </ScreenFrame>
      </RunProvider>,
    );
    const link = screen.getByRole("link", { name: "Plain view" });
    expect(link.getAttribute("href")).toBe("#/plain");
  });

  it("9.1 the Plain_View links to the Verdict_Screen only when a Run is open", () => {
    render(
      <RunProvider>
        <OpenRun />
        <ScreenFrame screen="plain" title="t">
          {null}
        </ScreenFrame>
      </RunProvider>,
    );
    expect(screen.queryByRole("link", { name: "Verdict" })).toBeNull();
    act(() => screen.getByRole("button", { name: "open run" }).click());
    expect(screen.getByRole("link", { name: "Verdict" }).getAttribute("href")).toBe("#/verdict");
  });

  it.each([
    ["landing", "Landing - Trick or Test"],
    ["verdict", "Verdict - Trick or Test"],
    ["specimen", "Autopsy - Trick or Test"],
    ["hunt", "History - Trick or Test"],
    ["plain", "Plain view - Trick or Test"],
    ["bestiary", "Bestiary - Trick or Test"],
  ] as [ScreenId, string][])(
    '44.2 the document title of each screen is exactly "<Tab name> - Trick or Test" (%s)',
    (screenId, expected) => {
      render(
        <RunProvider>
          <ScreenFrame screen={screenId} title="t">
            {null}
          </ScreenFrame>
        </RunProvider>,
      );
      expect(document.title).toBe(expected);
    },
  );

  it("44.3 a route change leaves no part of the earlier title", () => {
    const view = render(
      <RunProvider>
        <ScreenFrame screen="specimen" title="t">
          {null}
        </ScreenFrame>
      </RunProvider>,
    );
    view.rerender(
      <RunProvider>
        <ScreenFrame screen="plain" title="t">
          {null}
        </ScreenFrame>
      </RunProvider>,
    );
    expect(document.title).toBe("Plain view - Trick or Test");
  });
});
