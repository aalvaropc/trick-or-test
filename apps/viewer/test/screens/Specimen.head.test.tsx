import { cleanup, render } from "@testing-library/react";
import { useEffect } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { RunProvider, useRun } from "../../src/app/run-context.js";
import type { RunModel } from "../../src/loader/run-model.js";
import { Specimen } from "../../src/screens/Specimen.js";
import { fixtureRun } from "./verdict-harness.js";

vi.mock("../../src/app/screen-title.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../src/app/screen-title.js")>();
  return { ...actual, screenTitle: vi.fn(actual.screenTitle) };
});

afterEach(cleanup);

function Loader({ model }: { model: RunModel }) {
  const { applyLoad } = useRun();
  useEffect(() => {
    applyLoad({ ok: true, value: model });
  }, [applyLoad, model]);
  return null;
}

const open = (mutantId: string, model: RunModel) =>
  render(
    <RunProvider>
      <Loader model={model} />
      <Specimen mutantId={mutantId} />
    </RunProvider>,
  );

/** Elements whose own text nodes read exactly `text`. */
const ownText = (container: HTMLElement, text: string): Element[] =>
  [...container.querySelectorAll("*")].filter(
    (el) =>
      [...el.childNodes]
        .filter((n) => n.nodeType === Node.TEXT_NODE)
        .map((n) => n.textContent)
        .join("") === text,
  );

const withRequirement = (run: RunModel): RunModel => ({
  ...run,
  verdict:
    run.verdict &&
    ({
      ...run.verdict,
      requirements: [{ requirement: 2, title: "Shipping" }],
    } as RunModel["verdict"]),
});

describe("Specimen head", () => {
  it("22.2 the screen marks no link of the bar as current", () => {
    const { container } = open("m6", fixtureRun());
    expect(container.querySelectorAll(".page__nav [aria-current]").length).toBe(0);
  });

  it("22.3 the breadcrumb is one nav with aria-label Breadcrumb holding one ol, drawn through the eyebrow, and the last item has aria-current page", () => {
    const { container } = open("m6", withRequirement(fixtureRun()));
    const navs = container.querySelectorAll('nav[aria-label="Breadcrumb"]');
    expect(navs.length).toBe(1);
    const nav = navs[0] as HTMLElement;
    expect(nav.querySelectorAll("ol").length).toBe(1);
    const header = container.querySelector(".page__header") as HTMLElement;
    expect(nav.parentElement).toBe(header);
    const h1 = container.querySelector("h1") as HTMLElement;
    expect(nav.compareDocumentPosition(h1) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const items = [...nav.querySelectorAll("li")];
    expect(items.map((li) => li.textContent)).toEqual(["Verdict", "Requirement 2, Shipping", "m6"]);
    expect(items[0]?.querySelector("a")?.getAttribute("href")).toBe("#/verdict");
    expect(items.map((li) => li.getAttribute("aria-current"))).toEqual([null, null, "page"]);
  });

  it("22.4 the id of the bug is the whole text of exactly one element of the page", () => {
    const { container } = open("m6", fixtureRun());
    const found = ownText(container, "m6");
    expect(found.length).toBe(1);
    expect(found[0]?.closest("li")?.getAttribute("aria-current")).toBe("page");
  });

  it("22.5 the page has one h1 whose text is the headline, with no child element", () => {
    const { container } = open("m6", fixtureRun());
    const h1s = container.querySelectorAll("h1");
    expect(h1s.length).toBe(1);
    expect(h1s[0]?.childElementCount).toBe(0);
    expect(h1s[0]?.textContent).toBe("Promise 2.1 was broken. No test failed.");
  });

  it("22.9 the run line of the Verdict is drawn under the h1 when the file holds a part, and no run switch and no files line is drawn", () => {
    const { container } = open("m6", fixtureRun());
    const line = container.querySelector(".verdict__run-line") as HTMLElement;
    expect(line.textContent).toBe("commit abc1234 · 2026-01-03, 00:00 UTC");
    const h1 = container.querySelector("h1") as HTMLElement;
    expect(h1.compareDocumentPosition(line) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(container.querySelector(".verdict__switch")).toBeNull();
    expect(container.textContent).not.toContain("The files of this run:");
  });

  it("22.9 no run line is drawn when the file holds no verdict", () => {
    const { container } = open("m1", fixtureRun(false));
    expect(container.querySelector(".verdict__run-line")).toBeNull();
  });

  it("22.1 the screen does not call screenTitle", async () => {
    const { screenTitle } = await import("../../src/app/screen-title.js");
    vi.mocked(screenTitle).mockClear();
    open("m6", fixtureRun());
    expect(screenTitle).not.toHaveBeenCalled();
  });
});
