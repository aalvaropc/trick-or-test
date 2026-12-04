import { cleanup, render } from "@testing-library/react";
import { useEffect } from "react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { RunProvider, useRun } from "../../src/app/run-context.js";
import { ScreenFrame, type ScreenId } from "../../src/app/ScreenFrame.js";
import { TAB_ICONS } from "../../src/app/tab-verdict.js";
import type { RunModel } from "../../src/loader/run-model.js";
import { demoRun, fixtureRun } from "../screens/verdict-harness.js";

const TODAY = "/src/assets/favicon.svg";

let visibility: DocumentVisibilityState = "visible";

function setVisibility(state: DocumentVisibilityState): void {
  visibility = state;
  document.dispatchEvent(new Event("visibilitychange"));
}

function Loader({ model }: { model: RunModel | undefined }) {
  const { applyLoad } = useRun();
  useEffect(() => {
    if (model !== undefined) applyLoad({ ok: true, value: model });
  }, [applyLoad, model]);
  return null;
}

const tree = (screen: ScreenId, model: RunModel | undefined) => (
  <RunProvider>
    <Loader model={model} />
    <ScreenFrame screen={screen} title="t">
      <p>body</p>
    </ScreenFrame>
  </RunProvider>
);

const frame = (screen: ScreenId, model: RunModel | undefined) => render(tree(screen, model));

const icon = (): HTMLLinkElement => {
  const link = document.head.querySelector<HTMLLinkElement>('link[rel="icon"]');
  if (link === null) throw new Error("no icon link");
  return link;
};

beforeEach(() => {
  visibility = "visible";
  Object.defineProperty(document, "visibilityState", {
    configurable: true,
    get: () => visibility,
  });
  const link = document.createElement("link");
  link.setAttribute("rel", "icon");
  link.setAttribute("type", "image/svg+xml");
  link.setAttribute("href", TODAY);
  document.head.append(link);
});

afterEach(() => {
  cleanup();
  delete (document as { visibilityState?: unknown }).visibilityState;
  document.head.innerHTML = "";
  document.title = "";
});

describe("the tab icon follows the shown Run (haunted-tab 1)", () => {
  it("1.1 the Verdict of the before demo run, one promise unguarded, shows the survivor", () => {
    frame("verdict", demoRun("before"));
    expect(icon().getAttribute("href")).toBe(TAB_ICONS.survivor);
  });

  it("1.2 the Verdict of the after demo run, every promise guarded, shows the bones", () => {
    frame("verdict", demoRun("after"));
    expect(icon().getAttribute("href")).toBe(TAB_ICONS.bones);
  });

  it.each(["specimen", "hunt", "plain", "bestiary"] as const)(
    "1.1 the %s screen with the before demo run open shows the survivor",
    (screen) => {
      frame(screen, demoRun("before"));
      expect(icon().getAttribute("href")).toBe(TAB_ICONS.survivor);
    },
  );

  it("1.3 with no Run open the icon is today's favicon", () => {
    // Start from another icon, so that the frame must set today's favicon itself.
    icon().setAttribute("href", TAB_ICONS.survivor);
    frame("bestiary", undefined);
    expect(icon().getAttribute("href")).toBe(TAB_ICONS.plain);
    expect(TAB_ICONS.plain).toBe(TODAY);
  });

  it("1.3 the Landing shows no Run, so a Run open behind it keeps today's favicon", () => {
    icon().setAttribute("href", TAB_ICONS.survivor);
    frame("landing", demoRun("before"));
    expect(icon().getAttribute("href")).toBe(TAB_ICONS.plain);
  });

  it("1.3 a Run with no Verdict_File has no Promises figure and keeps today's favicon", () => {
    icon().setAttribute("href", TAB_ICONS.bones);
    frame("verdict", fixtureRun(false));
    expect(icon().getAttribute("href")).toBe(TAB_ICONS.plain);
  });

  it("1.4 the ScreenFrame changes the one icon link and adds or removes none", () => {
    const link = icon();
    frame("verdict", demoRun("before"));
    expect(document.head.querySelectorAll("link")).toHaveLength(1);
    expect(icon()).toBe(link);
  });

  it("1.6 when the open Run changes the icon follows it", () => {
    const view = frame("verdict", demoRun("before"));
    expect(icon().getAttribute("href")).toBe(TAB_ICONS.survivor);
    view.rerender(tree("verdict", demoRun("after")));
    expect(icon().getAttribute("href")).toBe(TAB_ICONS.bones);
  });

  it("1.6 when the shown screen changes to the Landing the icon is today's again", () => {
    const run = demoRun("before");
    const view = frame("verdict", run);
    expect(icon().getAttribute("href")).toBe(TAB_ICONS.survivor);
    view.rerender(tree("landing", run));
    expect(icon().getAttribute("href")).toBe(TAB_ICONS.plain);
  });
});

describe("a hidden tab calls you back (haunted-tab 2)", () => {
  it("2.1 hiding the Verdict of the before demo run names the one unguarded promise", () => {
    frame("verdict", demoRun("before"));
    expect(document.title).toBe("Verdict - Trick or Test");
    setVisibility("hidden");
    expect(document.title).toBe("1 promise unguarded · Trick or Test");
  });

  it("2.3 showing the page again brings back the Verdict's title exactly", () => {
    frame("verdict", demoRun("before"));
    setVisibility("hidden");
    setVisibility("visible");
    expect(document.title).toBe("Verdict - Trick or Test");
  });

  it("2.3 on the History the title that comes back is the History's", () => {
    frame("hunt", demoRun("before"));
    setVisibility("hidden");
    expect(document.title).toBe("1 promise unguarded · Trick or Test");
    setVisibility("visible");
    expect(document.title).toBe("History - Trick or Test");
  });

  it("2.4 hiding the Verdict of the after demo run, none unguarded, leaves the title alone", () => {
    frame("verdict", demoRun("after"));
    setVisibility("hidden");
    expect(document.title).toBe("Verdict - Trick or Test");
    setVisibility("visible");
    expect(document.title).toBe("Verdict - Trick or Test");
  });

  it("2.4 hiding a screen with no Run open leaves the title alone", () => {
    frame("bestiary", undefined);
    setVisibility("hidden");
    expect(document.title).toBe("Bestiary - Trick or Test");
  });

  it("2.4 hiding the Landing with the before demo run open leaves the title alone", () => {
    frame("landing", demoRun("before"));
    setVisibility("hidden");
    expect(document.title).toBe("Landing - Trick or Test");
  });

  it("2.6 once the screen is gone its listener is gone too", () => {
    const view = frame("verdict", demoRun("before"));
    view.unmount();
    document.title = "Verdict - Trick or Test";
    setVisibility("hidden");
    expect(document.title).toBe("Verdict - Trick or Test");
  });
});
