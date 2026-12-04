import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { RunProvider } from "../../../src/app/run-context.js";
import { Landing } from "../../../src/screens/Landing.js";

const demoRoot = join(dirname(fileURLToPath(import.meta.url)), "../../../public/demo");
const read = (which: string, name: string): string =>
  readFileSync(join(demoRoot, which, name), "utf8");

const serveDemo = () =>
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: string | URL | Request) => {
      const parts = String(input).split("/");
      const name = parts.at(-1) ?? "";
      const which = parts.at(-2) ?? "";
      return new Response(read(which, name), { status: 200 });
    }),
  );

const failDemo = () =>
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response("nope", { status: 404 })),
  );

const open = () =>
  render(
    <RunProvider>
      <Landing />
    </RunProvider>,
  );

const baselineCount = (): number => JSON.parse(read("before", "verdict.json")).baselineTests.length;
const specName = (): string => JSON.parse(read("before", "verdict.json")).metadata.specName;

const hunt = () => screen.queryAllByRole("link", { name: /the hunt$/ });
const replay = () => screen.findByRole("region", { name: "Replay" });

/** Nothing of the old "Font licences" block is drawn, and nothing links the licence file. */
const expectNoLicences = (state: string): void => {
  expect(screen.queryByText("Font licences"), state).toBeNull();
  expect(document.querySelector("details"), state).toBeNull();
  expect(document.querySelector("[data-licence]"), state).toBeNull();
  expect(document.querySelector('a[href*="font-licenses"]'), state).toBeNull();
  expect(document.body.textContent ?? "", state).not.toMatch(/SIL Open Font License/i);
};

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("Landing demo links and page frame", () => {
  it("2.10 the no-data state shows the line Open the full report: with the two demo links, the error view, the eyebrow, the lede and Load your own run., and no font licences", async () => {
    failDemo();
    open();
    await screen.findByRole("alert");
    expect(screen.queryByRole("region", { name: "Replay" })).toBeNull();
    expect(screen.getByText(/Open the full report:/)).toBeTruthy();
    expect(screen.getByRole("link", { name: "before the hunt" }).getAttribute("href")).toBe(
      "#/demo/before",
    );
    expect(screen.getByRole("link", { name: "after the hunt" }).getAttribute("href")).toBe(
      "#/demo/after",
    );
    expect(screen.getByText("An audit for the tests your AI agent wrote")).toBeTruthy();
    expect(screen.getByText(/shows which promises no test is watching\.$/)).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Load your own run." })).toBeTruthy();
    expect(screen.queryByText("Font licences")).toBeNull();
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      "We planted a bug. All the tests still pass.",
    );
  });

  it("2.12 the eyebrow above the headline and the lede below it", async () => {
    serveDemo();
    open();
    await replay();
    const eyebrow = screen.getByText("An audit for the tests your AI agent wrote");
    const h1 = screen.getByRole("heading", { level: 1 });
    const lede = screen.getByText(/^Trick or Test plants one bug per promise/);
    const before = Node.DOCUMENT_POSITION_FOLLOWING;
    expect(eyebrow.compareDocumentPosition(h1) & before).toBeTruthy();
    expect(h1.compareDocumentPosition(lede) & before).toBeTruthy();
  });

  it("2.1 the h1 has the two lines and one colour", async () => {
    serveDemo();
    open();
    await replay();
    const h1 = screen.getByRole("heading", { level: 1 });
    expect(h1.textContent).toBe(`We planted a bug.All ${baselineCount()} tests still pass.`);
    expect([...h1.querySelectorAll("*")].map((e) => e.tagName)).toEqual(["BR"]);
  });

  it("1.4 one page header", async () => {
    serveDemo();
    open();
    await replay();
    expect(document.querySelectorAll(".page__header")).toHaveLength(1);
    expect(screen.getAllByRole("banner").length).toBeLessThanOrEqual(1);
  });

  it("1.5 the navigation holds exactly Plain view and Bestiary while no Run is loaded", async () => {
    serveDemo();
    open();
    await replay();
    const nav = screen.getByRole("navigation", { name: "Screens" });
    expect(
      within(nav)
        .getAllByRole("link")
        .map((a) => a.textContent),
    ).toEqual(["Plain view", "Bestiary"]);
  });

  it('10.3 the navigation links are direct children of nav[aria-label="Screens"]', async () => {
    serveDemo();
    open();
    await replay();
    const nav = document.querySelector('nav[aria-label="Screens"]');
    const links = nav?.querySelectorAll("a") ?? [];
    expect(links.length).toBeGreaterThan(0);
    for (const link of links) expect(link.parentElement).toBe(nav);
  });

  it("10.2 the page keeps .page[data-screen], one h1.page__title and .page__header in the same DOM order", async () => {
    serveDemo();
    open();
    await replay();
    const page = document.querySelector(".page[data-screen]");
    expect(page?.getAttribute("data-screen")).toBe("landing");
    const header = page?.querySelector(".page__header");
    expect(header?.parentElement).toBe(page);
    expect(page?.querySelectorAll("h1.page__title")).toHaveLength(1);
    expect(header?.contains(page?.querySelector("h1.page__title") ?? null)).toBe(true);
    expect(header?.nextElementSibling?.className).toBe("page__main");
  });

  it("3.12 exactly one link named before the hunt and one named after the hunt in every state, and no other link ending in the hunt", async () => {
    const names = () => hunt().map((a) => a.textContent);
    const expected = ["before the hunt", "after the hunt"];

    serveDemo();
    const ready = open();
    expect(names()).toEqual(expected);
    await replay();
    expect(names()).toEqual(expected);
    ready.unmount();

    failDemo();
    open();
    await screen.findByRole("alert");
    expect(names()).toEqual(expected);
  });

  it("2.10 the error view names the file and both demo links stay active, with no disabled state", async () => {
    failDemo();
    open();
    const alert = await screen.findByRole("alert");
    expect(within(alert).getByText("demo/before/mutation-report.json")).toBeTruthy();
    for (const link of hunt()) {
      expect(link.getAttribute("href")).toMatch(/^#\/demo\//);
      expect(link.getAttribute("aria-disabled")).toBeNull();
      expect(link.hasAttribute("disabled")).toBe(false);
    }
  });

  it("6.7 the line Every number on this page comes from two recorded runs of the spec name appears only when the Replay is drawn", async () => {
    const line = `Every number on this page comes from two recorded runs of ${specName()}.`;
    serveDemo();
    const ready = open();
    await replay();
    expect(screen.getByText(line)).toBeTruthy();
    ready.unmount();

    failDemo();
    open();
    await screen.findByRole("alert");
    expect(screen.queryByText(/Every number on this page/)).toBeNull();
  });

  it("8.4 no Font licences block, no licence text and no link to the licence file, with the Replay drawn and in the no-data state; 12.31 the end row is drawn only with its line", async () => {
    serveDemo();
    const ready = open();
    await replay();
    expectNoLicences("ready");
    expect(document.querySelectorAll(".landing__end-row")).toHaveLength(1);
    ready.unmount();

    failDemo();
    open();
    await screen.findByRole("alert");
    expectNoLicences("no data");
    expect(document.querySelector(".landing__end-row")).toBeNull();
  });
});
