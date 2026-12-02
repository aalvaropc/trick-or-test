import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../../src/App.js";
import { readFixture } from "../fixtures/load.js";

const fileOf = (url: string): string => url.slice(url.lastIndexOf("/") + 1);
const bodies: Record<string, string> = {
  "mutation-report.json": readFixture("report.json"),
  "verdict.json": readFixture("verdict.json"),
  "history.jsonl": readFixture("history.jsonl"),
};
const stubFetch = (failFor?: string) =>
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: string | URL | Request) => {
      const url = String(input);
      if (failFor !== undefined && url.includes(`demo/${failFor}/`)) {
        return new Response("", { status: 404 });
      }
      return new Response(bodies[fileOf(url)] ?? "", { status: 200 });
    }),
  );
const goto = async (hash: string) => {
  await act(async () => {
    window.location.hash = hash;
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  });
};
const screenName = () => document.querySelector("[data-screen]")?.getAttribute("data-screen");
const current = () =>
  document.querySelector(".verdict__switch a[aria-current='true']")?.textContent ?? null;
const openDemo = async (which: "before" | "after") => {
  await goto(`#/demo/${which}`);
  await waitFor(() => expect(window.location.hash).toBe("#/verdict"));
  await waitFor(() => expect(screenName()).toBe("verdict"));
};

beforeEach(() => {
  window.location.hash = "";
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("21 the run origin in the app", () => {
  it("21.1 #/demo/before then #/demo/after switches the origin and replaces the Run", async () => {
    stubFetch();
    render(<App />);
    await openDemo("before");
    expect(current()).toBe("before the hunt");
    await openDemo("after");
    expect(current()).toBe("after the hunt");
  });

  it("21.1 a file dropped on the Landing clears the origin", async () => {
    stubFetch();
    render(<App />);
    await openDemo("before");
    await goto("#/");
    fireEvent.drop(screen.getByRole("region", { name: "Load a run" }), {
      dataTransfer: {
        files: [
          new File([bodies["mutation-report.json"] ?? ""], "mutation-report.json"),
          new File([bodies["verdict.json"] ?? ""], "verdict.json"),
        ],
      },
    });
    await waitFor(() => expect(window.location.hash).toBe("#/verdict"));
    await waitFor(() => expect(screenName()).toBe("verdict"));
    expect(document.querySelector(".verdict__switch")).toBeNull();
    expect(document.querySelector(".verdict__foot-files")).toBeNull();
  });

  it("21.1 a failed demo fetch keeps the previous Run and origin", async () => {
    stubFetch("after");
    render(<App />);
    await openDemo("before");
    await goto("#/demo/after");
    await screen.findByRole("alert");
    await goto("#/verdict");
    expect(screenName()).toBe("verdict");
    expect(current()).toBe("before the hunt");
  });

  it("21.2 nothing is written to storage or a cookie", async () => {
    stubFetch();
    localStorage.clear();
    sessionStorage.clear();
    const cookies = document.cookie;
    render(<App />);
    await openDemo("after");
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);
    expect(document.cookie).toBe(cookies);
  });
});
