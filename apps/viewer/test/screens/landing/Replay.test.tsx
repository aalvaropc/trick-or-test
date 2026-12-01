import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { StoryEntry } from "../../../src/loader/story.js";
import { Replay } from "../../../src/screens/landing/Replay.js";
import { ENTRY, GUARD_TESTS, replayRuns } from "./replay-fixtures.js";

const open = (entry?: StoryEntry) => {
  const runs = replayRuns();
  return render(
    <Replay
      before={runs.before}
      after={runs.after}
      star={runs.star}
      numbers={runs.numbers}
      {...(entry === undefined ? {} : { entry })}
    />,
  );
};

const toggle = (name: string) => screen.getByRole("button", { name });
const heading = () => screen.getByRole("heading", { level: 2 }).textContent;

const UNNOTICED = "3 of 3 tests pass with the bug in place. Nobody noticed.";
const CAUGHT = "1 of 2 new tests catches the bug: it fails while it is in place.";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("Replay", () => {
  it("2.2 three Steps and Unnoticed shown first", () => {
    open();
    expect(heading()).toBe(UNNOTICED);
    expect(toggle("2 · Unnoticed").getAttribute("aria-pressed")).toBe("true");
  });

  it("2.3 three toggles with aria-pressed and the exact labels, and one main button with the label of each Step", async () => {
    open();
    const user = userEvent.setup();
    const toggles = ["1 · Broken", "2 · Unnoticed", "3 · Caught"].map(toggle);
    expect(toggles.map((b) => b.getAttribute("aria-pressed"))).toEqual(["false", "true", "false"]);
    expect(screen.getAllByRole("button")).toHaveLength(4);
    expect(toggle("Add the missing test")).toBeTruthy();
    await user.click(toggles[0] as HTMLElement);
    expect(toggle("Run the 3 tests")).toBeTruthy();
    await user.click(toggles[2] as HTMLElement);
    expect(toggle("Replay from step 1")).toBeTruthy();
    expect(toggles.map((b) => b.getAttribute("aria-pressed"))).toEqual(["false", "false", "true"]);
  });

  it("2.4 the main button moves Broken to Unnoticed to Caught to Broken", async () => {
    open();
    const user = userEvent.setup();
    await user.click(toggle("1 · Broken"));
    await user.click(toggle("Run the 3 tests"));
    expect(heading()).toBe(UNNOTICED);
    await user.click(toggle("Add the missing test"));
    expect(heading()).toBe(CAUGHT);
    await user.click(toggle("Replay from step 1"));
    expect(heading()).toBe("We planted one bug.");
  });

  it("2.5 a toggle shows its own Step and the active toggle changes nothing", async () => {
    open();
    const user = userEvent.setup();
    await user.click(toggle("3 · Caught"));
    expect(heading()).toBe(CAUGHT);
    await user.click(toggle("1 · Broken"));
    expect(heading()).toBe("We planted one bug.");
    const html = document.body.innerHTML;
    await user.click(toggle("1 · Broken"));
    expect(document.body.innerHTML).toBe(html);
  });

  it("2.6 the live region announces the heading once per change and nothing on first render or on a repeat", async () => {
    open();
    const user = userEvent.setup();
    const live = screen.getByRole("status");
    expect(live.textContent).toBe("");
    await user.click(toggle("3 · Caught"));
    expect(live.textContent).toBe(CAUGHT);
    expect(live.childNodes).toHaveLength(1);
    const node = live.firstChild;
    await user.click(toggle("3 · Caught"));
    expect(live.firstChild).toBe(node);
    expect(live.textContent).toBe(CAUGHT);
    await user.click(toggle("2 · Unnoticed"));
    expect(live.textContent).toBe(UNNOTICED);
  });

  it("2.7 no key handler is attached to document or window", () => {
    const onDocument = vi.spyOn(document, "addEventListener");
    const onWindow = vi.spyOn(window, "addEventListener");
    open();
    const keys = (spy: typeof onDocument) =>
      spy.mock.calls.filter(([type]) => /^key/.test(String(type)));
    expect(keys(onDocument)).toHaveLength(0);
    expect(keys(onWindow as unknown as typeof onDocument)).toHaveLength(0);
  });

  it("2.11 tab order is the three toggles, then the main button, and focus stays on the activated button", async () => {
    open();
    const user = userEvent.setup();
    await user.tab();
    expect(document.activeElement).toBe(toggle("1 · Broken"));
    await user.tab();
    expect(document.activeElement).toBe(toggle("2 · Unnoticed"));
    await user.tab();
    expect(document.activeElement).toBe(toggle("3 · Caught"));
    await user.tab();
    const main = toggle("Add the missing test");
    expect(document.activeElement).toBe(main);
    await user.keyboard("{Enter}");
    expect(heading()).toBe(CAUGHT);
    expect(document.activeElement).toBe(toggle("Replay from step 1"));
    await user.keyboard(" ");
    expect(heading()).toBe("We planted one bug.");
    expect(document.activeElement).toBe(toggle("Run the 3 tests"));
  });

  it("3.2 and 3.4 the text of each Step", async () => {
    open();
    const user = userEvent.setup();
    await user.click(toggle("1 · Broken"));
    expect(screen.getByText("The 3 tests have not run against it yet.")).toBeTruthy();
    expect(screen.getByText("bug planted")).toBeTruthy();
    expect(screen.getByText("no test has run yet")).toBeTruthy();
    await user.click(toggle("2 · Unnoticed"));
    expect(screen.getByText("The bug is still in the code. It is a survivor.")).toBeTruthy();
    expect(screen.getByText("7.4 unguarded")).toBeTruthy();
    expect(screen.getByText("survived 3 tests")).toBeTruthy();
    await user.click(toggle("3 · Caught"));
    expect(screen.getByText("Promises guarded 1 → 2.")).toBeTruthy();
    expect(screen.getByText("7.4 guarded")).toBeTruthy();
    expect(screen.getByText("killed by 1 new test")).toBeTruthy();
  });

  it("3.5 the promise block and the struck-through source line", () => {
    const { container } = open();
    expect(screen.getByText("The promise · Requirement 7, Tax and Total")).toBeTruthy();
    expect(screen.getByText("7.4")).toBeTruthy();
    expect(screen.getByText("The discount never makes the total negative.")).toBeTruthy();
    expect(screen.getByText("src/a.ts · line 3")).toBeTruthy();
    const code = container.querySelector(".replay__code");
    const parts = [...(code?.querySelectorAll("span, del, ins") ?? [])].map((el) => [
      el.tagName.toLowerCase(),
      el.textContent,
    ]);
    expect(parts).toEqual([
      ["span", "  return"],
      ["del", " Math.max(0,"],
      ["span", " Math.min(raw, subtotal)"],
      ["del", ")"],
      ["span", ";"],
    ]);
    expect(code?.querySelectorAll("ins")).toHaveLength(0);
  });

  it("3.14 the In plain words and Removed sentences come from the story entry and are omitted alone without it", () => {
    const withEntry = open(ENTRY);
    expect(screen.getByText("In plain words: one promise of 2 is broken.")).toBeTruthy();
    expect(screen.getByText("Removed: the floor at zero.")).toBeTruthy();
    withEntry.unmount();
    open();
    expect(screen.queryByText(/In plain words:/)).toBeNull();
    expect(screen.queryByText(/Removed:/)).toBeNull();
    cleanup();
    open({ ...ENTRY, plainWords: "In plain words: {{input.0}}" });
    expect(screen.queryByText(/In plain words:/)).toBeNull();
    expect(screen.getByText("Removed: the floor at zero.")).toBeTruthy();
  });

  it("3.15 the N tests label with and without the story part", () => {
    const without = open();
    expect(without.container.querySelector(".replay__tests-label")?.textContent).toBe("3 tests");
    without.unmount();
    const { container } = open(ENTRY);
    const label = container.querySelector(".replay__tests-label");
    expect(label?.textContent).toBe("3 tests, written by Kiro · see the commit");
    expect(
      within(label as HTMLElement)
        .getByRole("link")
        .getAttribute("href"),
    ).toBe(`https://example.test/repo/commit/${"a".repeat(40)}`);
  });

  it("3.7, 3.8 and 3.9 the marks, rings, crosses, legend and accessible names", async () => {
    const { container } = open();
    const user = userEvent.setup();
    const names = () =>
      [...container.querySelectorAll(".replay__mark")].map((m) => m.getAttribute("aria-label"));
    expect(names()).toEqual([
      "test/a.test.ts::one",
      "test/a.test.ts::two",
      "test/b.test.ts::three",
    ]);
    const groups = [...container.querySelectorAll(".replay__group-label")].map(
      (g) => g.textContent,
    );
    expect(groups).toEqual(["a", "b"]);
    const kinds = [...container.querySelectorAll(".replay__mark")].map((m) =>
      m.getAttribute("data-kind"),
    );
    expect(kinds).toEqual(["example", "property", "example"]);
    const ringed = [...container.querySelectorAll(".replay__mark")].map((m) =>
      m.getAttribute("data-ringed"),
    );
    expect(ringed).toEqual(["true", "false", "false"]);
    expect(container.querySelectorAll(".replay__mark[data-filled='true']")).toHaveLength(3);
    expect(screen.getByText("The ringed test is annotated for 7.4. It passed too.")).toBeTruthy();
    expect(screen.getByText(/^Diamond: property test\./).textContent).not.toContain("Cross");

    await user.click(toggle("1 · Broken"));
    expect(container.querySelectorAll(".replay__mark[data-filled='true']")).toHaveLength(0);
    expect(screen.getByText("Not run yet.")).toBeTruthy();
    expect(container.querySelectorAll("[data-crossed]")).toHaveLength(0);

    await user.click(toggle("3 · Caught"));
    expect(names()).toEqual([
      "test/a.test.ts::one",
      "test/a.test.ts::two",
      "test/b.test.ts::three",
      ...GUARD_TESTS,
    ]);
    expect(screen.getByText("guard-7.4.test.ts · 2 new tests")).toBeTruthy();
    const crossed = [...container.querySelectorAll(".replay__mark[data-crossed='true']")];
    expect(crossed.map((m) => m.getAttribute("aria-label"))).toEqual([GUARD_TESTS[0]]);
    expect(screen.getByText(/Cross: fails with the bug in place\.$/)).toBeTruthy();
  });

  it("3.10 the footer line and the two links", () => {
    const { container } = open();
    const footer = container.querySelector(".replay__footer");
    expect(footer?.textContent).toContain(
      "Replay of two recorded runs · cart-pricing · commit 0123456",
    );
    expect(footer?.textContent).toContain("Open the full report:");
    const links = within(footer as HTMLElement).getAllByRole("link");
    expect(links.map((a) => [a.textContent, a.getAttribute("href")])).toEqual([
      ["before the hunt", "#/demo/before"],
      ["after the hunt", "#/demo/after"],
    ]);
  });
});
