import { act, cleanup, render, screen } from "@testing-library/react";
import { useEffect } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "../../src/App.js";
import { RunProvider, useRun } from "../../src/app/run-context.js";
import { screenOfRoute } from "../../src/app/screen-of-route.js";
import type { RunModel } from "../../src/loader/run-model.js";
import { parseHashRoute } from "../../src/router/routes.js";
import { Bestiary } from "../../src/screens/Bestiary.js";
import { demoRun } from "./verdict-harness.js";

function Loader({ model }: { model: RunModel }) {
  const { applyLoad } = useRun();
  useEffect(() => {
    applyLoad({ ok: true, value: model });
  }, [applyLoad, model]);
  return null;
}

const open = (model: RunModel | undefined) =>
  render(
    <RunProvider>
      {model === undefined ? null : <Loader model={model} />}
      <Bestiary />
    </RunProvider>,
  ).container;

const navTexts = (container: HTMLElement): string[] =>
  [...container.querySelectorAll(".page__nav > a")].map((a) => a.textContent ?? "");

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  document.title = "";
  window.location.hash = "";
});

describe("the Bestiary screen", () => {
  it("56.1 #/bestiary is the route bestiary and draws the screen id bestiary", () => {
    expect(parseHashRoute("#/bestiary")).toEqual({ kind: "bestiary" });
    expect(screenOfRoute({ kind: "bestiary" })).toBe("bestiary");
  });

  it("56.2 56.3 the App draws the Bestiary at #/bestiary with no Run, with its tab title and two links", async () => {
    window.location.hash = "#/bestiary";
    const { container } = render(<App />);
    await act(async () => {});
    expect(container.querySelector(".page")?.getAttribute("data-screen")).toBe("bestiary");
    expect(container.querySelectorAll("h1")).toHaveLength(1);
    expect(container.querySelector("h1")?.textContent).toBe("Seven species, four states");
    expect(document.title).toBe("Bestiary - Trick or Test");
    expect(navTexts(container)).toEqual(["Plain view", "Bestiary"]);
    const current = container.querySelector(".page__nav [aria-current]");
    expect(current?.textContent).toBe("Bestiary");
    expect(current?.getAttribute("aria-current")).toBe("page");
  });

  it("56.5 the lede follows the h1 inside the header, with its four sentences", () => {
    const container = open(undefined);
    const header = container.querySelector(".page__header");
    const lede = header?.querySelector(":scope > p.bestiary__lede");
    expect(lede?.textContent).toBe(
      "Every creature on this site is one small change made to the code on purpose. Its body says what kind of change it is. Its eyes, bones or mist say what the tests did. The glyph inside a large drawing shows the exact change.",
    );
    const h1 = header?.querySelector("h1") ?? null;
    expect(
      (h1?.compareDocumentPosition(lede ?? h1) ?? 0) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("56.6 the same head and the four blocks in order, with and without a Run", () => {
    for (const model of [undefined, demoRun("before")]) {
      const container = open(model);
      expect(container.querySelector("h1")?.textContent).toBe("Seven species, four states");
      expect(
        [...container.querySelectorAll("main.page__main > section > h2")].map((h) => h.textContent),
      ).toEqual([
        "Reading one creature",
        "Seven species: the kind of change",
        "Four states: what the tests did",
        "All twenty-eight, at list size",
      ]);
      cleanup();
    }
  });

  it("56.2 57.1 with a Run the bar holds four links, Bestiary current, and the blocks hold the Run", () => {
    const container = open(demoRun("before"));
    expect(navTexts(container)).toEqual(["Verdict", "History", "Plain view", "Bestiary"]);
    expect(container.querySelector(".page__nav [aria-current]")?.textContent).toBe("Bestiary");
    const links = [...container.querySelectorAll('main a[href^="#/mutant/"]')];
    expect(links).toHaveLength(7);
    expect(container.querySelector("main .bestiary__breaks-id")?.textContent).toBe(
      "7.4 Requirement 7, Tax and Total",
    );
  });

  it("56.7 the screen fetches nothing and writes no storage", () => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    const before = { local: localStorage.length, session: sessionStorage.length };
    open(demoRun("after"));
    open(undefined);
    expect(fetch).not.toHaveBeenCalled();
    expect(localStorage.length).toBe(before.local);
    expect(sessionStorage.length).toBe(before.session);
  });

  it("62.1 every interactive element is reachable with Tab", () => {
    for (const model of [undefined, demoRun("before")]) {
      const container = open(model);
      const interactive = [
        ...container.querySelectorAll(
          "a[href], button, input, select, textarea, summary, [tabindex]",
        ),
      ] as HTMLElement[];
      expect(interactive.length).toBeGreaterThan(0);
      expect(interactive.filter((el) => el.tabIndex < 0)).toEqual([]);
      cleanup();
    }
  });

  it("56.4 the route change to the Bestiary sets the tab title at once", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("", { status: 404 })),
    );
    window.location.hash = "#/";
    render(<App />);
    await act(async () => {
      window.location.hash = "#/bestiary";
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    });
    expect(
      await screen.findByRole("heading", { level: 1, name: "Seven species, four states" }),
    ).toBeTruthy();
    expect(document.title).toBe("Bestiary - Trick or Test");
  });
});
