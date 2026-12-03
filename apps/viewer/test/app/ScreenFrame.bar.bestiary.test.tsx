import { act, cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { RunProvider, useRun } from "../../src/app/run-context.js";
import { ScreenFrame, type ScreenId } from "../../src/app/ScreenFrame.js";
import { joinRun } from "../../src/loader/join-run.js";
import { parseFile } from "../../src/loader/parse.js";
import { buildRunModel } from "../../src/loader/run-model.js";
import { readFixture } from "../fixtures/load.js";
import { parseRules, readStyleSheets } from "../styles/css-source.js";

const SCREENS: ScreenId[] = ["landing", "verdict", "specimen", "hunt", "plain", "bestiary"];

/** Loader helper: a button that opens the fixture Run through the context. */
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

const frame = (screenId: ScreenId, withRun: boolean, extra?: { eyebrow?: string }) => {
  const view = render(
    <RunProvider>
      <OpenRun />
      <ScreenFrame screen={screenId} title="A title" {...extra}>
        <a href="#/inside">inside</a>
      </ScreenFrame>
    </RunProvider>,
  );
  if (withRun) act(() => screen.getByRole("button", { name: "open run" }).click());
  return view;
};

const navLinks = (container: HTMLElement) =>
  [...container.querySelectorAll(".page__nav > a")] as HTMLAnchorElement[];

afterEach(() => {
  cleanup();
  document.title = "";
});

describe("the bar of every screen", () => {
  it.each(SCREENS)("13.1 %s with a Run shows four links as direct children of nav", (id) => {
    const { container } = frame(id, true);
    const nav = container.querySelector("nav");
    expect(nav?.children).toHaveLength(4);
    expect(navLinks(container).map((a) => a.textContent)).toEqual([
      "Verdict",
      "History",
      "Plain view",
      "Bestiary",
    ]);
    expect(navLinks(container).map((a) => a.getAttribute("href"))).toEqual([
      "#/verdict",
      "#/hunt",
      "#/plain",
      "#/bestiary",
    ]);
  });

  it("13.5 the link to #/hunt reads History", () => {
    const { container } = frame("verdict", true);
    const link = navLinks(container).find((a) => a.getAttribute("href") === "#/hunt");
    expect(link?.textContent).toBe("History");
  });

  it.each(SCREENS.filter((s) => s !== "landing"))(
    "13.6 the mark of %s is one link to #/ inside p.page__mark",
    (id) => {
      const { container } = frame(id, false);
      const mark = container.querySelector("p.page__mark");
      expect(mark?.querySelectorAll("a")).toHaveLength(1);
      expect(mark?.querySelector("a")?.getAttribute("href")).toBe("#/");
      expect(mark?.textContent).toBe("Trick or Test");
    },
  );

  it("13.6 the mark is text only on the Landing", () => {
    const { container } = frame("landing", false);
    const mark = container.querySelector("p.page__mark");
    expect(mark?.querySelector("a")).toBeNull();
    expect(mark?.textContent).toBe("Trick or Test");
  });

  it.each(SCREENS)("13.7 the header children of %s are mark, title, nav in order", (id) => {
    const { container } = frame(id, true);
    const classes = [...(container.querySelector(".page__header")?.children ?? [])].map(
      (k) => k.className,
    );
    expect(classes).toEqual(["page__mark", "page__title", "page__nav"]);
  });

  it("13.8 the frame renders with the five props only", () => {
    render(
      <RunProvider>
        <ScreenFrame screen="hunt" title="t" eyebrow={<p>e</p>} intro={<p>i</p>}>
          <p>body</p>
        </ScreenFrame>
      </RunProvider>,
    );
    expect(document.querySelectorAll(".page__header > *")).toHaveLength(5);
    expect(document.querySelector(".page__header")?.getAttribute("data-eyebrow")).toBe("true");
  });

  it("13.8 the header carries data-links 2 without a Run and 4 with one", () => {
    const { container } = frame("hunt", false);
    expect(container.querySelector(".page__header")?.getAttribute("data-links")).toBe("2");
    act(() => screen.getByRole("button", { name: "open run" }).click());
    expect(container.querySelector(".page__header")?.getAttribute("data-links")).toBe("4");
  });

  it("13.9 opening a Run changes the nav from two links to four with no route change", () => {
    window.location.hash = "#/plain";
    const { container } = frame("plain", false);
    expect(navLinks(container)).toHaveLength(2);
    act(() => screen.getByRole("button", { name: "open run" }).click());
    expect(navLinks(container)).toHaveLength(4);
    expect(window.location.hash).toBe("#/plain");
  });

  it("13.10 tab order is the mark link, the nav links, then the content", async () => {
    frame("verdict", true);
    const user = userEvent.setup();
    const order: (string | null)[] = [];
    for (let i = 0; i < 7; i += 1) {
      await user.tab();
      if (document.activeElement?.tagName === "A") order.push(document.activeElement.textContent);
    }
    expect(order).toEqual([
      "Trick or Test",
      "Verdict",
      "History",
      "Plain view",
      "Bestiary",
      "inside",
    ]);
  });

  it("bestiary-viewer 15.11 the Plain view link is the current page on the Plain_View", () => {
    const { container } = frame("plain", true);
    const current = [...container.querySelectorAll("[aria-current]")];
    expect(current.map((e) => e.textContent)).toEqual(["Plain view"]);
    expect(current[0]?.getAttribute("aria-current")).toBe("page");
  });

  it.each(["landing", "verdict", "specimen", "hunt", "bestiary"] as const)(
    "bestiary-viewer 15.11 the other screens give Plain view no current flag (%s)",
    (id) => {
      const { container } = frame(id, true);
      const plain = navLinks(container).find((a) => a.textContent === "Plain view");
      expect(plain?.hasAttribute("aria-current")).toBe(false);
    },
  );

  it("57.3 the Bestiary link is the current page on the Bestiary in both states", () => {
    for (const withRun of [false, true]) {
      const { container } = frame("bestiary", withRun);
      const current = [...container.querySelectorAll("[aria-current]")];
      expect(current.map((e) => e.textContent)).toEqual(["Bestiary"]);
      expect(current[0]?.getAttribute("aria-current")).toBe("page");
      expect(current[0]?.getAttribute("href")).toBe("#/bestiary");
      cleanup();
    }
  });
});

describe("the style sheets of the current link", () => {
  const rules = Object.values(readStyleSheets()).flatMap((css) => parseRules(css));

  it("bestiary-viewer 15.11 a style sheet marks the current link by a weight of at least 600 and a text-decoration-thickness", () => {
    const rule = rules.find((r) => r.selector === '.page__nav a[aria-current="page"]');
    expect(Number(rule?.declarations["font-weight"])).toBeGreaterThanOrEqual(600);
    expect(rule?.declarations["text-decoration-thickness"]).toBeDefined();
  });

  it("17.6 a style rule gives the current link a 2px bottom border", () => {
    const rule = rules.find(
      (r) =>
        r.selector.endsWith('.page__nav a[aria-current="page"]') &&
        r.declarations["border-bottom"] !== undefined,
    );
    expect(rule?.declarations["border-bottom"]).toBe("2px solid var(--bone)");
  });
});
