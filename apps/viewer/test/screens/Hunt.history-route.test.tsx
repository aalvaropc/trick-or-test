import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../../src/App.js";
import { readFixture } from "../fixtures/load.js";

const fileOf = (url: string): string => url.slice(url.lastIndexOf("/") + 1);

const stubFetch = () => {
  const all: Record<string, string> = {
    "mutation-report.json": readFixture("report.json"),
    "verdict.json": readFixture("verdict.json"),
    "history.jsonl": readFixture("history.jsonl"),
  };
  vi.stubGlobal(
    "fetch",
    vi.fn(
      async (input: string | URL | Request) =>
        new Response(all[fileOf(String(input))] ?? "", { status: 200 }),
    ),
  );
};

const goto = async (hash: string) => {
  await act(async () => {
    window.location.hash = hash;
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  });
};

const heading = () => document.querySelector("[data-screen]")?.getAttribute("data-screen");

const openDemo = async () => {
  window.location.hash = "#/demo/before";
  const view = render(<App />);
  await waitFor(() => expect(window.location.hash).toBe("#/verdict"));
  await waitFor(() => expect(heading()).toBe("verdict"));
  return view;
};

const historyLink = () => screen.getByRole("link", { name: "History" });

beforeEach(() => {
  window.location.hash = "";
  document.title = "";
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("the History at #/history", () => {
  it("30.1 the hash #/history shows the screen with data-screen hunt", async () => {
    stubFetch();
    await openDemo();
    await goto("#/history");
    expect(heading()).toBe("hunt");
  });

  it("30.1 the document title for #/history is the one of #/hunt", async () => {
    stubFetch();
    await openDemo();
    await goto("#/hunt");
    const huntTitle = document.title;
    await goto("#/history");
    expect(document.title).toBe(huntTitle);
    expect(document.title).not.toBe("");
  });

  it("30.2 the link History carries aria-current page on #/history and on #/hunt", async () => {
    stubFetch();
    await openDemo();
    await goto("#/history");
    expect(historyLink().getAttribute("aria-current")).toBe("page");
    await goto("#/hunt");
    expect(historyLink().getAttribute("aria-current")).toBe("page");
  });

  it("30.1 the bar link History still points to #/hunt", async () => {
    stubFetch();
    await openDemo();
    await goto("#/history");
    expect(historyLink().getAttribute("href")).toBe("#/hunt");
  });

  it("30.1 with no Run open #/history does what #/hunt does", async () => {
    stubFetch();
    window.location.hash = "#/history";
    render(<App />);
    expect(heading()).toBe("landing");
    expect(screen.getByText(/no run is open/)).toBeTruthy();
  });
});
