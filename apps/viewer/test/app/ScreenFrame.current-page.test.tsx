import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { RunProvider } from "../../src/app/run-context.js";
import { ScreenFrame, type ScreenId } from "../../src/app/ScreenFrame.js";
import { parseRules, readStyleSheets } from "../styles/css-source.js";

const OTHER_SCREENS: ScreenId[] = ["landing", "verdict", "specimen", "hunt"];

const renderFrame = (screenId: ScreenId) =>
  render(
    <RunProvider>
      <ScreenFrame screen={screenId} title="t">
        <p>body</p>
      </ScreenFrame>
    </RunProvider>,
  );

afterEach(cleanup);

describe("screen frame current page", () => {
  it("15.11 the Plain view entry is the current page on the Plain_View", () => {
    renderFrame("plain");
    const nav = screen.getByRole("navigation", { name: "Screens" });
    const link = within(nav).getByRole("link", { name: "Plain view" });
    expect(link.getAttribute("href")).toBe("#/plain");
    expect(link.getAttribute("aria-current")).toBe("page");
    expect(nav.querySelectorAll("[aria-current]")).toHaveLength(1);
  });

  it.each(OTHER_SCREENS)(
    "15.11 on %s the Plain view entry is a link without aria-current",
    (id) => {
      renderFrame(id);
      const nav = screen.getByRole("navigation", { name: "Screens" });
      const link = within(nav).getByRole("link", { name: "Plain view" });
      expect(link.getAttribute("href")).toBe("#/plain");
      expect(link.hasAttribute("aria-current")).toBe(false);
      expect(nav.querySelectorAll("[aria-current]")).toHaveLength(0);
    },
  );

  it("15.11 the style sheet marks the current entry with weight and a thicker underline", () => {
    const rules = Object.values(readStyleSheets())
      .flatMap((css) => parseRules(css))
      .filter((rule) => rule.selector === '.page__nav a[aria-current="page"]');
    expect(rules.length).toBeGreaterThan(0);
    const declarations = Object.assign({}, ...rules.map((rule) => rule.declarations));
    expect(Number(declarations["font-weight"])).toBeGreaterThanOrEqual(600);
    expect(declarations["text-decoration-thickness"]).toBeDefined();
  });
});
