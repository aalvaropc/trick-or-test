import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Replay } from "../../../src/screens/landing/Replay.js";
import { replayRuns } from "./replay-fixtures.js";

const css = (name: string): string =>
  readFileSync(resolve(import.meta.dirname, "../../../src/styles", name), "utf8");

const open = () => {
  const runs = replayRuns();
  return render(
    <Replay before={runs.before} after={runs.after} star={runs.star} numbers={runs.numbers} />,
  );
};

beforeEach(() => {
  // jsdom loads no style sheet: give the root the duration that motion.css gives it.
  document.documentElement.style.setProperty("--motion-step", "540ms");
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  document.documentElement.style.removeProperty("--motion-step");
});

describe("Replay design with motion", () => {
  it("2.8 a rule scopes transition none and animation none to every element of the Replay", () => {
    const sheet = css("motion.css");
    const rule = /\.replay \*[^{]*\{([^}]*)\}/.exec(sheet);
    expect(rule?.[1]).toMatch(/transition:\s*none/);
    expect(rule?.[1]).toMatch(/animation:\s*none/);

    // Every motion rule that names a Replay element sits under `.replay`.
    const selectors = Array.from(sheet.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{}]+)\{/g))
      .map((m) => m[1] ?? "")
      .flatMap((s) => s.split(","))
      .map((s) => s.trim())
      .filter((s) => /\.creature--(appear|wake-|decay-)/.test(s));
    expect(selectors.length).toBeGreaterThanOrEqual(5);
    for (const selector of selectors) expect(selector).toMatch(/^\.replay /);
  });

  it("10.5 no inline style attribute on any Step", async () => {
    const { container } = open();
    const user = userEvent.setup();
    for (const name of ["1 · Broken", "2 · Unnoticed", "3 · Caught"]) {
      await user.click(screen.getByRole("button", { name }));
      expect(container.querySelectorAll("[style]")).toHaveLength(0);
    }
    // While a change runs the plate holds the Outgoing drawing too.
    await user.click(screen.getByRole("button", { name: "1 · Broken" }));
    await user.click(screen.getByRole("button", { name: "2 · Unnoticed" }));
    expect(container.querySelectorAll(".replay__plate svg").length).toBe(2);
    expect(container.querySelectorAll("[style]")).toHaveLength(0);
  });

  it("10.7 the Replay CSS adds no colour literal", () => {
    const literal = /#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/;
    const rules = css("screens.css")
      .split("}")
      .filter((r) => /\.replay__/.test(r))
      .join("}");
    expect(rules).not.toMatch(literal);
    expect(css("motion.css")).not.toMatch(literal);
  });

  it("2.9 reduced motion shows the same Replay", async () => {
    const renderFresh = async () => {
      vi.resetModules();
      const rtl = await import("@testing-library/react");
      const { Replay: Fresh } = await import("../../../src/screens/landing/Replay.js");
      const runs = replayRuns();
      return {
        rtl,
        view: rtl.render(
          <Fresh before={runs.before} after={runs.after} star={runs.star} numbers={runs.numbers} />,
        ),
      };
    };
    const normal = await renderFresh();
    const plain = normal.view.container.innerHTML;
    normal.view.unmount();
    vi.stubGlobal("matchMedia", (query: string) => ({
      matches: query.includes("prefers-reduced-motion"),
      media: query,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      addListener: () => undefined,
      removeListener: () => undefined,
      dispatchEvent: () => false,
      onchange: null,
    }));
    const reduced = await renderFresh();
    expect(reduced.view.container.innerHTML).toBe(plain);
    expect(reduced.rtl.screen.getAllByRole("button")).toHaveLength(4);
    reduced.rtl.cleanup();
  });
});
