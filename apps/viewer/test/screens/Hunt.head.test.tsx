import { cleanup } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { fixtureRun, renderHunt, richRun, withCoverage, withHistory } from "./hunt-harness.js";

vi.mock("../../src/app/screen-title.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../src/app/screen-title.js")>();
  return { ...actual, screenTitle: vi.fn(actual.screenTitle) };
});

afterEach(cleanup);

const NO_HISTORY = "no history was loaded";

const expectEmptyState = (container: HTMLElement) => {
  expect(container.querySelector("h1")?.textContent).toBe("No history was loaded.");
  const texts = [...container.querySelectorAll("p")].map((p) => p.textContent);
  expect(texts).toContain(NO_HISTORY);
  expect(container.querySelector("ol")).toBeNull();
  expect(container.querySelector("li")).toBeNull();
  expect(container.querySelector(".hunt__legend")).toBeNull();
  expect(container.querySelector(".hunt__foot")).toBeNull();
};

describe("the head of the History", () => {
  it("30.3 the single h1 is the headline of the Records and holds one text node", () => {
    const { container } = renderHunt(richRun());
    const h1s = container.querySelectorAll("h1");
    expect(h1s).toHaveLength(1);
    expect(h1s[0]?.textContent).toBe("4 runs. Promises guarded 0 → 2.");
    expect(h1s[0]?.children).toHaveLength(0);
    expect(h1s[0]?.childNodes).toHaveLength(1);
  });

  it("30.4 the screen does not call screenTitle", async () => {
    const { screenTitle } = await import("../../src/app/screen-title.js");
    vi.mocked(screenTitle).mockClear();
    renderHunt(richRun());
    expect(screenTitle).not.toHaveBeenCalled();
  });

  it("30.5 a Run with no Record shows the h1 No history was loaded., the paragraph no history was loaded and no ol, li, legend or foot", () => {
    const { container } = renderHunt(withHistory(fixtureRun(false), []));
    expectEmptyState(container);
  });

  it("30.5 an explicit empty history list does the same", () => {
    const { container } = renderHunt(withHistory(richRun(), []));
    expectEmptyState(container);
  });

  it("30.5 with no Run open the screen reads no Records and does the same", () => {
    const { container } = renderHunt(undefined);
    expectEmptyState(container);
  });

  it("30.6 the lead paragraph is one p with the one or two sentences", () => {
    const { container } = renderHunt(richRun());
    const leads = container.querySelectorAll("p.hunt__lead");
    expect(leads).toHaveLength(1);
    expect(leads[0]?.textContent).toBe(
      "One row per run, oldest first. Each row shows the seals of all 4 promises after that run.",
    );
  });

  it("30.6 the lead holds only the first sentence when the lists differ in length", () => {
    const model = richRun();
    const [first, ...others] = model.history;
    const short = withCoverage(first as never, [{ criterion: "1.1", status: "guarded" }]);
    const { container } = renderHunt(withHistory(model, [short, ...others]));
    expect(container.querySelector("p.hunt__lead")?.textContent).toBe(
      "One row per run, oldest first.",
    );
  });

  it("30.8 the foot is one paragraph, drawn only when a record holds coverageCounts", () => {
    const withFoot = renderHunt(richRun());
    const foot = withFoot.container.querySelectorAll(".hunt__foot p");
    expect(foot).toHaveLength(1);
    expect(foot[0]?.textContent).toBe(
      "A guarded promise means its planted bug was caught. It does not prove the promise.",
    );
    cleanup();
    const model = fixtureRun();
    const bare = model.history.map((record) => {
      const { coverageCounts: _counts, ...rest } = record;
      return rest as typeof record;
    });
    const without = renderHunt(withHistory(model, bare));
    expect(without.container.querySelector(".hunt__foot")).toBeNull();
  });

  it("30.9 the screen passes no intro and draws no run line", () => {
    const { container } = renderHunt(richRun());
    const header = container.querySelector("header.page__header") as HTMLElement;
    expect(header.children).toHaveLength(3);
    expect(header.querySelector("h1")).not.toBeNull();
    expect(header.querySelector("nav")).not.toBeNull();
    expect(header.querySelector(".page__mark")).not.toBeNull();
  });

  it("30.7 the legend is one paragraph with no ul and no li, its Seals hidden from assistive technology", () => {
    const { container } = renderHunt(richRun());
    const legends = container.querySelectorAll("p.hunt__legend");
    expect(legends).toHaveLength(1);
    const legend = legends[0] as HTMLElement;
    expect(legend.querySelector("ul, li")).toBeNull();
    const seals = legend.querySelectorAll("svg.seal__drawing");
    expect(seals).toHaveLength(4);
    for (const seal of seals) expect(seal.getAttribute("aria-hidden")).toBe("true");
    expect(legend.textContent?.replace(/\s+/g, " ").trim()).toBe(
      "guarded unguarded set aside no bug planted grouped by requirement, 1 to 3",
    );
  });
});
