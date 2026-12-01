import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { StoryEntry } from "../../../src/loader/story.js";
import { BuiltInKiro } from "../../../src/screens/landing/BuiltInKiro.js";
import { ENTRY } from "./replay-fixtures.js";

afterEach(cleanup);

const withBuilt = (builtInKiro: StoryEntry["builtInKiro"]): StoryEntry => ({
  ...ENTRY,
  builtInKiro,
});

const TWO = withBuilt({
  opening: "Kiro wrote the spec and the code.",
  entries: [
    {
      link: { text: "the cart spec", path: ".kiro/specs/cart-pricing/requirements.md" },
      description: "It holds the promises.",
    },
    {
      link: { text: "the floor test", path: "test/a.test.ts", line: 12, lineText: "x" },
      description: "One of {{promises}} promises.",
    },
  ],
});

describe("BuiltInKiro", () => {
  it("6.6 the block title, the opening text, and one link with one description line per usable entry", () => {
    render(<BuiltInKiro entry={TWO} promises={7} />);
    expect(screen.getByRole("heading", { name: "Built inside Kiro." })).toBeTruthy();
    expect(screen.getByText("Kiro wrote the spec and the code.")).toBeTruthy();
    const links = screen.getAllByRole("link");
    expect(links.map((a) => a.textContent)).toEqual(["the cart spec", "the floor test"]);
    expect(links[0]?.getAttribute("href")).toBe(
      "https://example.test/repo/blob/main/.kiro/specs/cart-pricing/requirements.md",
    );
    expect(screen.getByText("It holds the promises.")).toBeTruthy();
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
  });

  it("6.6 a description with the promise hole is filled with the Promise count", () => {
    render(<BuiltInKiro entry={TWO} promises={7} />);
    expect(screen.getByText("One of 7 promises.")).toBeTruthy();
  });

  it("6.6 a rejected link omits that entry alone", () => {
    const entry = withBuilt({
      opening: "Opening.",
      entries: [
        { link: { text: "bad", path: "../secret" }, description: "Rejected." },
        { link: { text: "good", path: "docs/a.md" }, description: "Kept." },
      ],
    });
    render(<BuiltInKiro entry={entry} promises={3} />);
    expect(screen.queryByText("Rejected.")).toBeNull();
    expect(screen.queryByText("bad")).toBeNull();
    expect(screen.getByText("Kept.")).toBeTruthy();
    expect(screen.getAllByRole("link")).toHaveLength(1);
  });

  it("6.6 no story entry, or no usable entry, omits the block with its title", () => {
    const { container, rerender } = render(<BuiltInKiro entry={undefined} promises={3} />);
    expect(container.textContent).toBe("");
    rerender(
      <BuiltInKiro
        entry={withBuilt({
          opening: "Opening.",
          entries: [{ link: { text: "bad", path: "/abs" }, description: "Nope." }],
        })}
        promises={3}
      />,
    );
    expect(container.textContent).toBe("");
    expect(screen.queryByText("Built inside Kiro.")).toBeNull();
  });

  it("7.5 the link of a path with no line has no line fragment", () => {
    render(<BuiltInKiro entry={TWO} promises={7} />);
    const [first, second] = screen.getAllByRole("link");
    expect(first?.getAttribute("href")).not.toContain("#");
    expect(second?.getAttribute("href")).toBe(
      "https://example.test/repo/blob/main/test/a.test.ts#L12",
    );
  });
});
