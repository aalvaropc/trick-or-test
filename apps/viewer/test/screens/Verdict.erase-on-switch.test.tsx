import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../../src/App.js";

const here = dirname(fileURLToPath(import.meta.url));
const demoFile = (which: string, name: string): string =>
  readFileSync(join(here, "..", "..", "public", "demo", which, name), "utf8");

type Settle = { resolve: () => void; reject: () => void };
let settles: Settle[] = [];

/** Serves the two committed Demo_Runs. `hold` keeps the answers for one run pending. */
function stubFetch(options: { fail?: "after"; hold?: "after" } = {}) {
  const mock = vi.fn(async (input: string | URL | Request) => {
    const match = /demo\/(before|after)\/([\w.-]+)$/.exec(String(input));
    if (match === null) return new Response("", { status: 404 });
    const [, which = "", name = ""] = match;
    if (options.fail === which) return new Response("", { status: 404 });
    if (options.hold === which) return new Promise<Response>(() => undefined);
    return new Response(demoFile(which, name), { status: 200 });
  });
  vi.stubGlobal("fetch", mock);
  return mock;
}

/** `getAnimations` of Chromium, reduced to what the Viewer reads, on an erasing creature only. */
function stubAnimations(): void {
  settles = [];
  Object.defineProperty(Element.prototype, "getAnimations", {
    configurable: true,
    value(this: Element) {
      if (!this.classList.contains("creature--erasing")) return [];
      let settle: Settle = { resolve: () => undefined, reject: () => undefined };
      const finished = new Promise<void>((resolve, reject) => {
        settle = { resolve, reject };
      });
      settles.push(settle);
      return [{ animationName: "erase-to-bones", finished }];
    },
  });
}

function stubMatchMedia(reduce: boolean): void {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: reduce && query === "(prefers-reduced-motion: reduce)",
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
}

const current = () =>
  document.querySelector(".verdict__switch a[aria-current='true']")?.textContent ?? null;
const switchLink = (name: "before the hunt" | "after the hunt") =>
  screen.getByRole("link", { name }) as HTMLAnchorElement;
const erasing = () => [...document.querySelectorAll(".creature--erasing")];
const cardCreature = () => document.querySelector(".verdict__card .creature");
const afterFetched = (mock: ReturnType<typeof stubFetch>) =>
  mock.mock.calls.filter((call) => String(call[0]).includes("demo/after/")).length;

/** Every address the page took since the Verdict opened, in order. */
let hashes: string[] = [];
const record = () => hashes.push(window.location.hash);

async function open(which: "before" | "after") {
  window.location.hash = `#/demo/${which}`;
  render(<App />);
  await waitFor(() => expect(window.location.hash).toBe("#/verdict"));
  await waitFor(() => expect(current()).toBe(`${which} the hunt`));
  hashes = [];
}

const endErase = () =>
  act(async () => {
    for (const s of settles) s.resolve();
  });

beforeEach(() => {
  window.location.hash = "";
  hashes = [];
  window.addEventListener("hashchange", record);
  stubMatchMedia(false);
  stubAnimations();
});

afterEach(() => {
  window.removeEventListener("hashchange", record);
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(Element.prototype, "getAnimations");
});

describe("erase-on-switch: the death is shown", () => {
  it("1.1 activating after the hunt keeps the address and loads the after run first", async () => {
    const mock = stubFetch();
    await open("before");
    const before = afterFetched(mock);
    expect(fireEvent.click(switchLink("after the hunt")), "the activation is held").toBe(false);
    expect(window.location.hash).toBe("#/verdict");
    await waitFor(() => expect(afterFetched(mock)).toBeGreaterThan(before));
    expect(window.location.hash).toBe("#/verdict");
    expect(current()).toBe("before the hunt");
  });

  it("1.2 when the after run has loaded, the Card's survivor gets the erasing class and nothing else changes", async () => {
    stubFetch();
    await open("before");
    const card = document.querySelector(".verdict__card")?.textContent;
    fireEvent.click(switchLink("after the hunt"));
    await waitFor(() => expect(erasing()).toHaveLength(1));
    expect(cardCreature()?.className).toBe("creature creature--erasing");
    expect(cardCreature()?.querySelector("svg title")?.textContent).toContain("survivor");
    expect(document.querySelector(".verdict__card")?.textContent).toBe(card);
    expect(window.location.hash).toBe("#/verdict");
  });

  it("1.7 only the Card's creature erases, not the other drawings of the page", async () => {
    stubFetch();
    await open("before");
    expect(document.querySelectorAll(".creature").length).toBeGreaterThan(1);
    fireEvent.click(switchLink("after the hunt"));
    await waitFor(() => expect(erasing()).toHaveLength(1));
    expect(erasing()[0]).toBe(cardCreature());
  });

  it("1.3 when the erase ends, the same link is followed and the after run opens", async () => {
    stubFetch();
    await open("before");
    fireEvent.click(switchLink("after the hunt"));
    await waitFor(() => expect(erasing()).toHaveLength(1));
    expect(hashes).toEqual([]);
    await endErase();
    await waitFor(() => expect(current()).toBe("after the hunt"));
    expect(window.location.hash).toBe("#/verdict");
    expect(hashes).toEqual(["#/demo/after", "#/verdict"]);
    expect(cardCreature()?.querySelector("svg title")?.textContent).toContain("killed");
    expect(erasing()).toHaveLength(0);
  });

  it("1.4 the erased creature keeps the erasing class until the switch", async () => {
    stubFetch();
    await open("before");
    fireEvent.click(switchLink("after the hunt"));
    await waitFor(() => expect(erasing()).toHaveLength(1));
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 700));
    });
    expect(cardCreature()?.className).toBe("creature creature--erasing");
  });

  it("1.1 1.3 Enter on the focused link holds and then follows like a click", async () => {
    stubFetch();
    await open("before");
    const user = userEvent.setup();
    switchLink("after the hunt").focus();
    await user.keyboard("{Enter}");
    await waitFor(() => expect(erasing()).toHaveLength(1));
    expect(window.location.hash).toBe("#/verdict");
    await endErase();
    await waitFor(() => expect(current()).toBe("after the hunt"));
  });

  it("1.9 under reduced motion the address changes at once and nothing erases", async () => {
    stubMatchMedia(true);
    const mock = stubFetch();
    await open("before");
    const before = afterFetched(mock);
    expect(fireEvent.click(switchLink("after the hunt")), "the activation is not held").toBe(true);
    expect(afterFetched(mock)).toBe(before);
    expect(erasing()).toHaveLength(0);
    await waitFor(() => expect(window.location.hash).toBe("#/demo/after"));
    await waitFor(() => expect(current()).toBe("after the hunt"));
    expect(erasing()).toHaveLength(0);
  });

  it("1.10 from after the hunt to before the hunt nothing erases and the address changes at once", async () => {
    stubFetch();
    await open("after");
    expect(cardCreature()?.querySelector("svg title")?.textContent).toContain("killed");
    const mock = vi.mocked(fetch);
    const fetched = mock.mock.calls.length;
    expect(fireEvent.click(switchLink("before the hunt")), "the activation is not held").toBe(true);
    expect(erasing()).toHaveLength(0);
    expect(mock.mock.calls.length).toBe(fetched);
    await waitFor(() => expect(current()).toBe("before the hunt"));
    expect(hashes).toEqual(["#/demo/before", "#/verdict"]);
    expect(erasing()).toHaveLength(0);
  });

  it("1.11 a second activation of after the hunt during the erase is followed at once", async () => {
    stubFetch();
    await open("before");
    fireEvent.click(switchLink("after the hunt"));
    await waitFor(() => expect(erasing()).toHaveLength(1));
    expect(fireEvent.click(switchLink("after the hunt")), "the second one is not held").toBe(true);
    await waitFor(() => expect(current()).toBe("after the hunt"));
    expect(hashes).toEqual(["#/demo/after", "#/verdict"]);
    await endErase();
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50));
    });
    expect(hashes).toEqual(["#/demo/after", "#/verdict"]);
  });

  it("1.11 before the hunt activated during the erase is followed and the held switch never runs", async () => {
    stubFetch();
    await open("before");
    fireEvent.click(switchLink("after the hunt"));
    await waitFor(() => expect(erasing()).toHaveLength(1));
    expect(fireEvent.click(switchLink("before the hunt")), "the second one is not held").toBe(true);
    await waitFor(() => expect(hashes).toEqual(["#/demo/before", "#/verdict"]));
    await waitFor(() => expect(current()).toBe("before the hunt"));
    await endErase();
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50));
    });
    expect(current()).toBe("before the hunt");
    expect(hashes).toEqual(["#/demo/before", "#/verdict"]);
  });

  it("1.11 another link activated while the after run loads is followed and the held switch never runs", async () => {
    stubFetch({ hold: "after" });
    await open("before");
    fireEvent.click(switchLink("after the hunt"));
    const autopsy = screen.getByRole("link", { name: "Open the autopsy" });
    const target = autopsy.getAttribute("href") ?? "";
    expect(fireEvent.click(autopsy)).toBe(true);
    await waitFor(() => expect(window.location.hash).toBe(target));
    await waitFor(() =>
      expect(document.querySelector("[data-screen]")?.getAttribute("data-screen")).toBe("specimen"),
    );
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 1600));
    });
    expect(window.location.hash).toBe(target);
  });

  it("1.12 a click with a modifier key is left as it is and starts no erase", async () => {
    const mock = stubFetch();
    await open("before");
    const before = afterFetched(mock);
    expect(fireEvent.click(switchLink("after the hunt"), { ctrlKey: true })).toBe(true);
    expect(afterFetched(mock)).toBe(before);
    expect(erasing()).toHaveLength(0);
    // jsdom follows the link in the same page; let that change end before the next test.
    await waitFor(() => expect(current()).toBe("after the hunt"));
    expect(erasing()).toHaveLength(0);
  });

  it("1.6 when the after run fails to load, the link is followed at once and its error shows as before", async () => {
    stubFetch({ fail: "after" });
    await open("before");
    fireEvent.click(switchLink("after the hunt"));
    await waitFor(() => expect(window.location.hash).toBe("#/demo/after"));
    expect(erasing()).toHaveLength(0);
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("demo/after/mutation-report.json");
  });

  it("1.6 when the after run has not loaded within 1500 ms, the link is followed with no erase", async () => {
    stubFetch({ hold: "after" });
    await open("before");
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    fireEvent.click(switchLink("after the hunt"));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1499);
    });
    expect(window.location.hash).toBe("#/verdict");
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });
    vi.useRealTimers();
    await waitFor(() => expect(window.location.hash).toBe("#/demo/after"));
    expect(erasing()).toHaveLength(0);
  });
});
