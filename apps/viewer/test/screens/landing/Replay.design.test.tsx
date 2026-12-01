import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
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

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("Replay design", () => {
  it("2.8 a rule scopes transition none and animation none to every element of the Replay", () => {
    const rule = /\.replay \*[^{]*\{([^}]*)\}/.exec(css("motion.css"));
    expect(rule?.[1]).toMatch(/transition:\s*none/);
    expect(rule?.[1]).toMatch(/animation:\s*none/);
  });

  it("10.5 no inline style attribute on any Step", async () => {
    const { container } = open();
    const user = userEvent.setup();
    for (const name of ["1 · Broken", "2 · Unnoticed", "3 · Caught"]) {
      await user.click(screen.getByRole("button", { name }));
      expect(container.querySelectorAll("[style]")).toHaveLength(0);
    }
  });

  it("10.7 the Replay CSS adds no colour literal", () => {
    const rules = css("screens.css")
      .split("}")
      .filter((r) => /\.replay__/.test(r))
      .join("}");
    expect(rules).not.toMatch(/#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/);
  });

  it("2.9 reduced motion shows the same Replay", () => {
    const normal = open();
    const plain = normal.container.innerHTML;
    normal.unmount();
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
    const reduced = open();
    expect(reduced.container.innerHTML).toBe(plain);
    expect(screen.getAllByRole("button")).toHaveLength(4);
  });
});
