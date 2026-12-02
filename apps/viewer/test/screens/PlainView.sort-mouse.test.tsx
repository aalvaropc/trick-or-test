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

const header = (container: HTMLElement, index: number): HTMLElement =>
  container.querySelectorAll<HTMLElement>("thead th")[index] as HTMLElement;

const click = (container: HTMLElement, index: number): void => {
  fireEvent.click(header(container, index).querySelector("button") as HTMLElement);
};

const ids = (container: HTMLElement): (string | null | undefined)[] =>
  [...container.querySelectorAll("tbody tr")].map((r) => r.querySelector("td")?.textContent);

const buttonText = (container: HTMLElement, index: number): string | null | undefined =>
  header(container, index).querySelector("button")?.textContent;

afterEach(cleanup);

describe("Plain view sorting with the mouse", () => {
  it("33.7 a first click on Bug sorts ascending and shows the word ascending", () => {
    const { container } = open();
    click(container, 0);
    expect(ids(container)).toEqual(["m1", "m2", "m3", "m4", "m5", "m6", "m7"]);
    expect(header(container, 0).getAttribute("aria-sort")).toBe("ascending");
    expect(buttonText(container, 0)).toBe("Bug ascending");
  });

  it("33.7 a second click on the same header sorts descending", () => {
    const { container } = open();
    click(container, 0);
    click(container, 0);
    expect(ids(container)).toEqual(["m7", "m6", "m5", "m4", "m3", "m2", "m1"]);
    expect(buttonText(container, 0)).toBe("Bug descending");
  });

  it("33.7 a third click sorts ascending again", () => {
    const { container } = open();
    click(container, 0);
    click(container, 0);
    click(container, 0);
    expect(ids(container)).toEqual(["m1", "m2", "m3", "m4", "m5", "m6", "m7"]);
    expect(buttonText(container, 0)).toBe("Bug ascending");
  });

  it("33.7 a click on another header sorts that column ascending", () => {
    const { container } = open();
    click(container, 0);
    click(container, 0);
    click(container, 3);
    expect(buttonText(container, 3)).toBe("Status ascending");
    expect(buttonText(container, 0)).toBe("Bug");
    // Ignored, Killed, Killed, NoCoverage, Survived, Survived, Timeout.
    expect(ids(container)).toEqual(["m5", "m2", "m7", "m4", "m1", "m6", "m3"]);
  });

  it("33.7 two rows with equal keys are ordered by Mutant id ascending in both directions", () => {
    const { container } = open();
    click(container, 3);
    const up = ids(container);
    // Killed: m2 then m7. Survived: m1 then m6.
    expect(up.indexOf("m2")).toBeLessThan(up.indexOf("m7"));
    expect(up.indexOf("m1")).toBeLessThan(up.indexOf("m6"));
    click(container, 3);
    expect(buttonText(container, 3)).toBe("Status descending");
    expect(ids(container)).toEqual(["m3", "m1", "m6", "m4", "m2", "m7", "m5"]);
  });
});
