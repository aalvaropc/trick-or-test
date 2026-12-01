import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { RunProvider } from "../../../src/app/run-context.js";
import { committedStory, type Story } from "../../../src/loader/story.js";
import { Landing } from "../../../src/screens/Landing.js";

const demoRoot = join(dirname(fileURLToPath(import.meta.url)), "../../../public/demo");
const REPOSITORY = "https://github.com/aalvaropc/trick-or-test/";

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

const entryOf = (story: Story) => {
  const entry = Object.values(story)[0];
  if (entry === undefined) throw new Error("the committed story has no entry");
  return entry;
};

const NONE: Story = {};
const OTHER_ID: Story = { "oath-0.0-another-mutant": entryOf(committedStory) };

/** Renders the Landing with a story and returns the page once the Replay is drawn. */
const drawn = async (story: Story): Promise<HTMLElement> => {
  serveDemo();
  const { container } = render(
    <RunProvider>
      <Landing story={story} />
    </RunProvider>,
  );
  await screen.findByRole("region", { name: "Replay" });
  return container;
};

const storyLinks = (): HTMLAnchorElement[] =>
  [...document.querySelectorAll<HTMLAnchorElement>("a")].filter((a) =>
    a.href.startsWith(REPOSITORY),
  );

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("Landing story prop", () => {
  it("7.6 with the committed story, every story sentence and story link is drawn", async () => {
    await drawn(committedStory);
    const entry = entryOf(committedStory);
    const text = document.body.textContent ?? "";
    expect(text).toContain(entry.plainWords);
    expect(text).toContain(entry.removed);
    expect(text).toContain(entry.testsSuffix);
    expect(text).toContain(entry.neitherRemovesGuard);
    expect(text).toContain("Kiro wrote the code, the test and the annotation.");
    expect(text).toContain("It only checks that no validation error is thrown.");
    expect(text).toContain(entry.builtInKiro.opening);
    expect(screen.getByRole("link", { name: "see the commit" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "the commit Kiro made" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "The example's spec" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "The hook" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Built inside Kiro." })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "1 · Broken" }));
    expect(screen.getByRole("heading", { name: entry.brokenHeading })).toBeTruthy();
    expect(storyLinks().length).toBeGreaterThan(0);
  });

  it("7.6 with no story, no story sentence and no story link is drawn and the rest of the page is unchanged", async () => {
    const withoutStory = await drawn(NONE);
    const entry = entryOf(committedStory);
    const text = document.body.textContent ?? "";
    for (const sentence of [
      entry.plainWords,
      entry.removed,
      entry.testsSuffix,
      entry.neitherRemovesGuard,
      entry.builtInKiro.opening,
    ]) {
      expect(text).not.toContain(sentence);
    }
    expect(storyLinks()).toHaveLength(0);
    expect(screen.queryByRole("heading", { name: "Built inside Kiro." })).toBeNull();
    // The page still draws its fixed parts.
    expect(screen.getByRole("region", { name: "Replay" })).toBeTruthy();
    expect(screen.getByRole("region", { name: "Coverage" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Load your own run." })).toBeTruthy();
    expect(withoutStory.querySelector(".replay__plate svg")).not.toBeNull();
  });

  it("7.6 with a story keyed by another id, the entry of that id is not drawn and the rest of the page is unchanged", async () => {
    const withoutStory = await drawn(NONE);
    const noStoryHtml = withoutStory.innerHTML;
    cleanup();

    const withOther = await drawn(OTHER_ID);
    const entry = entryOf(committedStory);
    expect(document.body.textContent).not.toContain(entry.plainWords);
    expect(document.body.textContent).not.toContain(entry.builtInKiro.opening);
    expect(storyLinks()).toHaveLength(0);
    expect(screen.queryByRole("heading", { name: "Built inside Kiro." })).toBeNull();
    expect(withOther.innerHTML).toBe(noStoryHtml);
  });

  it("7.7 no placeholder text is present in any of the three cases", async () => {
    for (const story of [committedStory, NONE, OTHER_ID]) {
      await drawn(story);
      // The licence texts are legal prose, not page copy, so they are left out of the scan.
      const page = document.body.cloneNode(true) as HTMLElement;
      for (const licences of page.querySelectorAll("details")) licences.remove();
      const text = page.textContent ?? "";
      expect(text).not.toMatch(/\{\{|\}\}/);
      expect(text).not.toMatch(/\b(undefined|null|NaN)\b/);
      expect(text).not.toMatch(/\b(TODO|TBD|lorem ipsum|placeholder)\b/i);
      cleanup();
    }
  });
});
