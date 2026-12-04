import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { RunProvider } from "../../../src/app/run-context.js";
import { Landing } from "../../../src/screens/Landing.js";

const demoRoot = join(dirname(fileURLToPath(import.meta.url)), "../../../public/demo");

const serveDemo = () =>
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: string | URL | Request) => {
      const parts = String(input).split("/");
      const name = parts.at(-1) ?? "";
      const which = parts.at(-2) ?? "";
      return new Response(readFileSync(join(demoRoot, which, name), "utf8"), { status: 200 });
    }),
  );

const open = async () => {
  serveDemo();
  const view = render(
    <RunProvider>
      <Landing />
    </RunProvider>,
  );
  await screen.findByRole("region", { name: "Replay" });
  return view;
};

const required = (element: Element | null, name: string): Element => {
  if (element === null) throw new Error(`${name} is not drawn`);
  return element;
};

/** Asserts that every element comes before the next one in document order. */
const expectOrder = (elements: [string, Element][]): void => {
  for (let i = 1; i < elements.length; i++) {
    const [previousName, previous] = elements[i - 1] as [string, Element];
    const [name, current] = elements[i] as [string, Element];
    const following = previous.compareDocumentPosition(current) & Node.DOCUMENT_POSITION_FOLLOWING;
    expect(following !== 0, `${previousName} comes before ${name}`).toBe(true);
  }
};

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("Landing block order", () => {
  it("6.10 the blocks follow the order page header, eyebrow, headline and lede, Replay, One input two answers, coverage block, Built inside Kiro, Load your own run, the every-number line, and the every-number line ends the page with no font licences after it", async () => {
    await open();
    const line = screen.getByText(/^Every number on this page comes from/);
    expectOrder([
      ["page header", required(document.querySelector(".page__header"), "page header")],
      ["eyebrow", screen.getByText("An audit for the tests your AI agent wrote")],
      ["headline", screen.getByRole("heading", { level: 1 })],
      ["lede", screen.getByText(/^Trick or Test plants one bug per promise/)],
      ["Replay", screen.getByRole("region", { name: "Replay" })],
      ["One input, two answers", screen.getByRole("region", { name: "One input, two answers" })],
      ["coverage block", screen.getByRole("region", { name: "Coverage" })],
      ["Built inside Kiro", screen.getByRole("heading", { name: "Built inside Kiro." })],
      ["Load your own run", screen.getByRole("heading", { name: "Load your own run." })],
      ["every-number line", line],
    ]);
    const main = required(document.querySelector(".page__main"), "main");
    const endRow = required(line.closest(".landing__end-row"), "end row");
    expect(main.lastElementChild).toBe(endRow);
    expect(endRow.children).toHaveLength(1);
    expect(screen.queryByText("Font licences")).toBeNull();
    expect(document.querySelector("details")).toBeNull();
  });

  it("3.11 the DOM order is controls, plate with caption, heading and line, promise, marks", async () => {
    await open();
    const replay = screen.getByRole("region", { name: "Replay" });
    const find = (selector: string): Element => required(replay.querySelector(selector), selector);
    const plate = find(".replay__plate");
    expect(plate.querySelector("figcaption")).not.toBeNull();
    expectOrder([
      ["controls", find(".replay__controls")],
      ["plate", plate],
      ["plate caption", required(plate.querySelector("figcaption"), "caption")],
      ["heading", find(".replay__heading")],
      ["line", find(".replay__line")],
      ["promise", find(".replay__promise")],
      ["marks", find(".replay__marks-panel")],
    ]);
  });
});
