import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  hiddenTitle,
  TAB_ICONS,
  tabIconHref,
  unguardedCount,
  watchTab,
} from "../../src/app/tab-verdict.js";
import type { RunModel } from "../../src/loader/run-model.js";
import { buildFigures } from "../../src/screens/verdict/figures.js";
import { demoRun, fixtureRun } from "../screens/verdict-harness.js";

const APP = "Trick or Test";
const VISIBLE = "Verdict - Trick or Test";

let visibility: DocumentVisibilityState = "visible";

/** Overrides `document.visibilityState` on the document itself, as a browser tab would change it. */
function setVisibility(state: DocumentVisibilityState, dispatch = true): void {
  visibility = state;
  if (dispatch) document.dispatchEvent(new Event("visibilitychange"));
}

function addIcon(href = "/src/assets/favicon.svg"): HTMLLinkElement {
  const link = document.createElement("link");
  link.setAttribute("rel", "icon");
  link.setAttribute("type", "image/svg+xml");
  link.setAttribute("href", href);
  document.head.append(link);
  return link;
}

/** The "unguarded" value of the Verdict's "Promises" figure, as the screen shows it. */
function figureUnguarded(run: RunModel): number | undefined {
  const promises = buildFigures(run).find((entry) => entry.id === "promises");
  const value = promises?.values.find((v) => v.caption === "unguarded");
  return value === undefined ? undefined : Number(value.text);
}

beforeEach(() => {
  visibility = "visible";
  Object.defineProperty(document, "visibilityState", {
    configurable: true,
    get: () => visibility,
  });
});

afterEach(() => {
  delete (document as { visibilityState?: unknown }).visibilityState;
  document.head.innerHTML = "";
  document.title = "";
});

describe("the choice of icon (haunted-tab 1)", () => {
  it("1.1 one or more unguarded promises give the survivor", () => {
    expect(tabIconHref(1)).toBe(TAB_ICONS.survivor);
    expect(tabIconHref(2)).toBe(TAB_ICONS.survivor);
    expect(tabIconHref(47)).toBe(TAB_ICONS.survivor);
  });

  it("1.2 no unguarded promise gives the bones", () => {
    expect(tabIconHref(0)).toBe(TAB_ICONS.bones);
  });

  it("1.3 no shown Run gives today's favicon", () => {
    expect(tabIconHref(undefined)).toBe(TAB_ICONS.plain);
  });

  it("1.3 the three icons are three different files", () => {
    expect(new Set([TAB_ICONS.plain, TAB_ICONS.survivor, TAB_ICONS.bones]).size).toBe(3);
    expect(TAB_ICONS.plain).toMatch(/favicon\.svg$/);
    expect(TAB_ICONS.survivor).toMatch(/favicon-survivor\.svg$/);
    expect(TAB_ICONS.bones).toMatch(/favicon-bones\.svg$/);
  });
});

describe("the unguarded count (haunted-tab 1.5)", () => {
  it("1.5 the count is the 'unguarded' value of the Promises figure of the before demo run", () => {
    const run = demoRun("before");
    expect(unguardedCount(run)).toBe(figureUnguarded(run));
    expect(unguardedCount(run)).toBe(1);
  });

  it("1.5 the count is the 'unguarded' value of the Promises figure of the after demo run", () => {
    const run = demoRun("after");
    expect(unguardedCount(run)).toBe(figureUnguarded(run));
    expect(unguardedCount(run)).toBe(0);
  });

  it("1.5 the count is the 'unguarded' value of the Promises figure of the fixture run", () => {
    const run = fixtureRun();
    expect(figureUnguarded(run)).toBeDefined();
    expect(unguardedCount(run)).toBe(figureUnguarded(run));
  });

  it("1.3 no Run and a Run with no Verdict_File have no count", () => {
    expect(unguardedCount(undefined)).toBeUndefined();
    expect(unguardedCount(fixtureRun(false))).toBeUndefined();
    expect(tabIconHref(unguardedCount(fixtureRun(false)))).toBe(TAB_ICONS.plain);
  });
});

describe("the hidden title (haunted-tab 2)", () => {
  it("2.1 one unguarded promise reads in the singular", () => {
    expect(hiddenTitle(1, APP)).toBe("1 promise unguarded · Trick or Test");
  });

  it("2.2 two or more unguarded promises read in the plural, with the number in digits", () => {
    expect(hiddenTitle(2, APP)).toBe("2 promises unguarded · Trick or Test");
    expect(hiddenTitle(47, APP)).toBe("47 promises unguarded · Trick or Test");
  });

  it("2.4 no unguarded promise and no shown Run give no hidden title", () => {
    expect(hiddenTitle(0, APP)).toBeUndefined();
    expect(hiddenTitle(undefined, APP)).toBeUndefined();
  });

  it("2.7 the hidden title holds no exclamation mark", () => {
    for (const n of [1, 2, 10]) expect(hiddenTitle(n, APP)).not.toContain("!");
  });
});

describe("watchTab (haunted-tab 1.4, 2)", () => {
  const tab = (unguarded: number | undefined) => ({
    iconHref: tabIconHref(unguarded),
    visibleTitle: VISIBLE,
    hiddenTitle: hiddenTitle(unguarded, APP),
  });

  it("1.4 it sets the href of the existing icon link and creates or removes none", () => {
    const link = addIcon();
    const stop = watchTab(document, tab(1));
    expect(document.head.querySelectorAll("link")).toHaveLength(1);
    expect(document.head.querySelector("link")).toBe(link);
    expect(link.getAttribute("href")).toBe(TAB_ICONS.survivor);
    stop();
    const next = watchTab(document, tab(0));
    expect(link.getAttribute("href")).toBe(TAB_ICONS.bones);
    next();
    const last = watchTab(document, tab(undefined));
    expect(link.getAttribute("href")).toBe(TAB_ICONS.plain);
    last();
    expect(document.head.querySelectorAll("link")).toHaveLength(1);
  });

  it("1.4 with no icon link it adds none", () => {
    const stop = watchTab(document, tab(1));
    expect(document.querySelectorAll("link")).toHaveLength(0);
    stop();
  });

  it("2.1 hiding the page with one unguarded promise sets the singular title", () => {
    document.title = VISIBLE;
    const stop = watchTab(document, tab(1));
    expect(document.title).toBe(VISIBLE);
    setVisibility("hidden");
    expect(document.title).toBe("1 promise unguarded · Trick or Test");
    stop();
  });

  it("2.2 hiding the page with three unguarded promises sets the plural title", () => {
    document.title = VISIBLE;
    const stop = watchTab(document, tab(3));
    setVisibility("hidden");
    expect(document.title).toBe("3 promises unguarded · Trick or Test");
    stop();
  });

  it("2.3 showing the page again brings back the screen's title exactly", () => {
    document.title = VISIBLE;
    const stop = watchTab(document, tab(1));
    setVisibility("hidden");
    setVisibility("visible");
    expect(document.title).toBe(VISIBLE);
    setVisibility("hidden");
    expect(document.title).toBe("1 promise unguarded · Trick or Test");
    setVisibility("visible");
    expect(document.title).toBe(VISIBLE);
    stop();
  });

  it("2.4 with no unguarded promise, hiding and showing the page leave the title alone", () => {
    document.title = VISIBLE;
    const stop = watchTab(document, tab(0));
    setVisibility("hidden");
    expect(document.title).toBe(VISIBLE);
    setVisibility("visible");
    expect(document.title).toBe(VISIBLE);
    stop();
  });

  it("2.4 with no shown Run, hiding and showing the page leave the title alone", () => {
    document.title = "Landing - Trick or Test";
    const stop = watchTab(document, tab(undefined));
    setVisibility("hidden");
    expect(document.title).toBe("Landing - Trick or Test");
    setVisibility("visible");
    expect(document.title).toBe("Landing - Trick or Test");
    stop();
  });

  it("2.5 a screen shown while the page is already hidden sets the hidden title at once", () => {
    document.title = VISIBLE;
    setVisibility("hidden");
    const stop = watchTab(document, tab(2));
    expect(document.title).toBe("2 promises unguarded · Trick or Test");
    setVisibility("visible");
    expect(document.title).toBe(VISIBLE);
    stop();
  });

  it("2.6 after the cleanup a change of visibility changes nothing", () => {
    document.title = VISIBLE;
    const stop = watchTab(document, tab(1));
    stop();
    setVisibility("hidden");
    expect(document.title).toBe(VISIBLE);
    setVisibility("visible");
    expect(document.title).toBe(VISIBLE);
  });

  it("2.6 the cleanup removes the very listener it added", () => {
    const added: EventListenerOrEventListenerObject[] = [];
    const removed: EventListenerOrEventListenerObject[] = [];
    const doc = {
      visibilityState: "visible",
      title: VISIBLE,
      querySelector: () => null,
      addEventListener: (type: string, listener: EventListenerOrEventListenerObject) => {
        if (type === "visibilitychange") added.push(listener);
      },
      removeEventListener: (type: string, listener: EventListenerOrEventListenerObject) => {
        if (type === "visibilitychange") removed.push(listener);
      },
    } as unknown as Document;
    const stop = watchTab(doc, tab(1));
    expect(added).toHaveLength(1);
    expect(removed).toHaveLength(0);
    stop();
    expect(removed).toEqual(added);
  });

  it("2.6 a cleanup while hidden puts back the screen's title for the next screen", () => {
    document.title = VISIBLE;
    const stop = watchTab(document, tab(1));
    setVisibility("hidden");
    stop();
    expect(document.title).toBe(VISIBLE);
    const next = watchTab(document, tab(0));
    expect(document.title).toBe(VISIBLE);
    next();
  });
});
