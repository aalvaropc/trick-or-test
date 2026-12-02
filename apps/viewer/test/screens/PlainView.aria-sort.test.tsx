import { cleanup, fireEvent, render } from "@testing-library/react";
import { useEffect } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { RunProvider, useRun } from "../../src/app/run-context.js";
import type { RunModel } from "../../src/loader/run-model.js";
import { PlainView } from "../../src/screens/PlainView.js";
import { fixtureRun } from "./verdict-harness.js";

function Loader({ value }: { value: RunModel }) {
  const { applyLoad } = useRun();
  useEffect(() => {
    applyLoad({ ok: true, value });
  }, [applyLoad, value]);
  return null;
}

const open = () =>
  render(
    <RunProvider>
      <Loader value={fixtureRun()} />
      <PlainView />
    </RunProvider>,
  );

const headers = (container: HTMLElement): HTMLElement[] => [
  ...container.querySelectorAll<HTMLElement>("thead th"),
];

const click = (container: HTMLElement, index: number): void => {
  fireEvent.click(headers(container)[index]?.querySelector("button") as HTMLElement);
};

afterEach(cleanup);

describe("Plain view aria-sort", () => {
  it("33.8 aria-sort moves to the clicked header and leaves every other header without it", () => {
    const { container } = open();
    click(container, 5);
    const sorted = headers(container).map((th) => th.getAttribute("aria-sort"));
    expect(sorted).toEqual([null, null, null, null, null, "ascending", null]);
    click(container, 1);
    const moved = headers(container).map((th) => th.getAttribute("aria-sort"));
    expect(moved).toEqual([null, "ascending", null, null, null, null, null]);
  });

  it("33.8 the direction word follows the sort", () => {
    const { container } = open();
    const word = (index: number) => headers(container)[index]?.querySelector("button")?.textContent;
    expect(word(2)).toBe("Result descending");
    click(container, 2);
    expect(word(2)).toBe("Result ascending");
    click(container, 2);
    expect(word(2)).toBe("Result descending");
    click(container, 6);
    expect(word(2)).toBe("Result");
    expect(word(6)).toBe("Caught by ascending");
  });
});
