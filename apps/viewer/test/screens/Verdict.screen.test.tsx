import { cleanup } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { demoRun, fixtureRun, renderVerdict } from "./verdict-harness.js";

afterEach(() => {
  cleanup();
  window.location.hash = "";
});

const runs = [
  ["the committed fixture", () => fixtureRun()],
  ["the demo run before", () => demoRun("before")],
  ["the demo run after", () => demoRun("after")],
] as const;

describe("Verdict screen", () => {
  it("18.6 the blocks follow run line, card, Lead, Figures, checks, promises, claims, strays, foot", () => {
    const { container } = renderVerdict(demoRun("before"));
    const order = [
      ".verdict__run-line",
      ".verdict__card",
      ".verdict__lead",
      ".verdict__figures",
      ".checks",
      ".promises",
      ".claims",
      ".strays",
      ".verdict__foot",
    ];
    const found = order.map((selector) => {
      const element = container.querySelector(selector);
      expect(element, selector).not.toBeNull();
      return element as Element;
    });
    for (let i = 1; i < found.length; i += 1) {
      const before = found[i - 1] as Element;
      const after = found[i] as Element;
      expect(
        before.compareDocumentPosition(after) & Node.DOCUMENT_POSITION_FOLLOWING,
        `${order[i - 1]} then ${order[i]}`,
      ).toBeGreaterThan(0);
    }
  });

  it("14.3 without a Verdict_File only the h1, the message and the strays are drawn", () => {
    const { container } = renderVerdict(fixtureRun(false));
    expect(container.querySelector("h1")?.textContent).toBe("Mutants that survived the tests");
    const main = container.querySelector("main");
    const children = Array.from(main?.children ?? []).map(
      (child) =>
        `${child.tagName.toLowerCase()}${child.className === "" ? "" : `.${child.className}`}`,
    );
    expect(children).toEqual(["p", "section.strays"]);
    expect(main?.querySelector("p")?.textContent).toBe("no verdict file was loaded");
    for (const selector of [
      ".verdict__run-line",
      ".verdict__card",
      ".verdict__lead",
      ".verdict__figures",
      ".checks",
      ".promises",
      ".claims",
      ".verdict__foot",
    ]) {
      expect(container.querySelector(selector), selector).toBeNull();
    }
  });

  for (const [name, make] of runs) {
    it(`19.11 every link, button and summary of the Verdict is reachable by Tab for ${name}`, () => {
      const { container } = renderVerdict(make());
      const interactive = Array.from(
        container.querySelectorAll<HTMLElement>(
          "a[href], button, input:not([type=hidden]), select, textarea, summary, [tabindex]",
        ),
      );
      expect(interactive.length).toBeGreaterThan(3);
      const unreachable = interactive
        .filter((element) => element.tabIndex < 0 || element.hasAttribute("disabled"))
        .map((element) => element.outerHTML.slice(0, 80));
      expect(unreachable).toEqual([]);
      expect(container.querySelectorAll("summary").length).toBeGreaterThan(0);
    });

    it(`19.1 the header has exactly one h1.page__title, one link Plain view and the nav links as direct children for ${name}`, () => {
      const { container } = renderVerdict(make());
      const header = container.querySelector("header.page__header");
      expect(header).not.toBeNull();
      expect(header?.querySelectorAll("h1")).toHaveLength(1);
      expect(header?.querySelectorAll(":scope > h1.page__title")).toHaveLength(1);
      const nav = header?.querySelector('nav[aria-label="Screens"]');
      expect(nav).not.toBeNull();
      const children = Array.from(nav?.children ?? []);
      expect(children.length).toBeGreaterThan(0);
      expect(children.every((child) => child.tagName === "A")).toBe(true);
      const plain = children.filter((child) => child.textContent === "Plain view");
      expect(plain).toHaveLength(1);
      expect(plain[0]?.getAttribute("href")).toBe("#/plain");
    });
  }
});
