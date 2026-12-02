import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useHashRoute } from "../../src/app/run-context.js";

type Doc = { startViewTransition?: unknown };

beforeEach(async () => {
  // jsdom reports a hash change after a tick: let the one of the previous test pass first.
  await new Promise((resolve) => setTimeout(resolve, 0));
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  (window as unknown as { matchMedia: unknown }).matchMedia = () => ({ matches: false });
});

afterEach(() => {
  cleanup();
  delete (document as Doc).startViewTransition;
  document.body.innerHTML = "";
  window.location.hash = "";
  document.title = "";
  vi.unstubAllGlobals();
});

function stubTransition(): Array<() => void> {
  const pending: Array<() => void> = [];
  (document as Doc).startViewTransition = (callback: () => void) => {
    pending.push(callback);
    return {};
  };
  return pending;
}

function addLink(href: string): HTMLAnchorElement {
  const link = document.createElement("a");
  link.setAttribute("href", href);
  document.body.append(link);
  return link;
}

describe("route title", () => {
  it("50.10 the title is the new screen's title before the transition runs the update", () => {
    window.location.hash = "#/plain";
    const pending = stubTransition();
    const link = addLink("#/hunt");
    const { result } = renderHook(() => useHashRoute());
    document.title = "stale";
    act(() => {
      link.click();
      // jsdom applies the link's navigation later, so set the hash as a browser would.
      window.location.hash = "#/hunt";
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    });
    expect(pending).toHaveLength(1);
    expect(result.current).toEqual({ kind: "plain" });
    expect(document.title).toBe("History - Trick or Test");
    act(() => {
      for (const callback of pending) callback();
    });
    expect(result.current).toEqual({ kind: "hunt" });
  });

  it("50.11 a link activation starts the screen transition", () => {
    window.location.hash = "#/plain";
    const pending = stubTransition();
    const link = addLink("#/verdict");
    renderHook(() => useHashRoute());
    act(() => {
      link.click();
      window.location.hash = "#/verdict";
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    });
    expect(pending).toHaveLength(1);
  });

  it("50.11 a script that sets location.hash starts no transition and changes the route at once", () => {
    window.location.hash = "#/plain";
    const pending = stubTransition();
    const { result } = renderHook(() => useHashRoute());
    act(() => {
      window.location.hash = "#/verdict";
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    });
    expect(pending).toHaveLength(0);
    expect(result.current).toEqual({ kind: "verdict" });
    expect(document.title).toBe("Verdict - Trick or Test");
  });
});
