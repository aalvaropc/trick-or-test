import { cleanup, render } from "@testing-library/react";
import { useEffect } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { RunProvider, useRun } from "../../src/app/run-context.js";
import type { RunModel } from "../../src/loader/run-model.js";
import { Specimen } from "../../src/screens/Specimen.js";
import { fixtureRun } from "./verdict-harness.js";

function Loader({ model }: { model: RunModel }) {
  const { applyLoad } = useRun();
  useEffect(() => {
    applyLoad({ ok: true, value: model });
  }, [applyLoad, model]);
  return null;
}

const open = (mutantId: string, model: RunModel) =>
  render(
    <RunProvider>
      <Loader model={model} />
      <Specimen mutantId={mutantId} />
    </RunProvider>,
  );

const ownText = (container: HTMLElement, text: string): Element[] =>
  [...container.querySelectorAll("*")].filter(
    (el) =>
      [...el.childNodes]
        .filter((n) => n.nodeType === Node.TEXT_NODE)
        .map((n) => n.textContent)
        .join("") === text,
  );

/** The fixture with three Baseline tests, so the count of the plate is drawn. */
const withBaseline = (run: RunModel): RunModel =>
  ({
    ...run,
    verdict: run.verdict && {
      ...run.verdict,
      baselineTests: [
        { id: "a.test.ts::one", kind: "example" },
        { id: "t1", kind: "example" },
        { id: "a.test.ts::three", kind: "property" },
      ],
    },
  }) as RunModel;

const notCounted = (run: RunModel, id: string): RunModel => ({
  ...run,
  mutants: run.mutants.map((m) => (m.id === id ? { ...m, state: "not-counted" as const } : m)),
});

const preferReducedMotion = () => {
  vi.stubGlobal("matchMedia", (media: string) => ({
    matches: true,
    media,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
};

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("Specimen plate", () => {
  it("23.1 the creature is inside .specimen__plate at the specimenPlate size, and a not-counted bug draws none", () => {
    const { container } = open("m6", fixtureRun());
    const svg = container.querySelector('.specimen__plate .specimen__creature svg[role="img"]');
    expect(svg?.getAttribute("width")).toBe("320");
    expect(svg?.getAttribute("height")).toBe("320");
    cleanup();
    const none = open("m6", notCounted(fixtureRun(), "m6"));
    expect(none.container.querySelector('.specimen__creature svg[role="img"]')).toBeNull();
  });

  it("23.2 the caption is one element reading <Species> · <State label>", () => {
    const { container } = open("m6", fixtureRun());
    const found = ownText(container, "Oathbreaker · survived");
    expect(found.length).toBe(1);
    expect(found[0]?.classList.contains("specimen__caption")).toBe(true);
    cleanup();
    const dark = open("m4", fixtureRun());
    expect(ownText(dark.container, "Hollow · no test runs this code").length).toBe(1);
  });

  it("23.3 the Seal has class seal__drawing and 64 by 64, and its text is one element", () => {
    const { container } = open("m6", fixtureRun());
    const seal = container.querySelector(".specimen__plate svg.seal__drawing");
    expect(seal?.getAttribute("width")).toBe("64");
    expect(seal?.getAttribute("height")).toBe("64");
    const found = ownText(container, "2.1 unguarded");
    expect(found.length).toBe(1);
  });

  it("23.3 an other bug draws no Seal", () => {
    const { container } = open("m1", fixtureRun());
    expect(container.querySelector(".specimen__plate svg.seal__drawing")).toBeNull();
    expect(container.querySelector(".specimen__seal-text")).toBeNull();
  });

  it("23.4 the count K of N tests failed is one element", () => {
    const { container } = open("m7", withBaseline(fixtureRun()));
    const found = ownText(container, "1 of 3 tests failed");
    expect(found.length).toBe(1);
    expect(found[0]?.classList.contains("specimen__failed-count")).toBe(true);
    cleanup();
    const without = open("m7", fixtureRun());
    expect(without.container.querySelector(".specimen__failed-count")).toBeNull();
  });

  it("23.7 caption, Seal text and count are each one text in one element", () => {
    const { container } = open("m6", withBaseline(fixtureRun()));
    for (const text of ["Oathbreaker · survived", "2.1 unguarded", "0 of 3 tests failed"]) {
      expect(ownText(container, text).length).toBe(1);
    }
    for (const selector of [
      ".specimen__caption",
      ".specimen__seal-text",
      ".specimen__failed-count",
    ]) {
      const el = container.querySelector(selector) as HTMLElement;
      expect(el.childElementCount).toBe(0);
    }
  });

  it("23.5 the eyes keep following the pointer", () => {
    const { container } = open("m6", fixtureRun());
    const eyes = container.querySelectorAll('[data-kind="eye"]');
    expect(eyes.length).toBeGreaterThan(0);
    window.dispatchEvent(new MouseEvent("pointermove", { clientX: 100, clientY: 0 }));
    for (const eye of container.querySelectorAll('[data-kind="eye"]')) {
      expect(eye.getAttribute("transform")).toBe("translate(3 0)");
    }
  });

  it("23.5 no listener is added under reduced motion", () => {
    preferReducedMotion();
    const add = vi.spyOn(window, "addEventListener");
    open("m6", fixtureRun());
    expect(add.mock.calls.some(([type]) => type === "pointermove")).toBe(false);
  });
});
