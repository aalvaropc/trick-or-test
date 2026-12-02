import { cleanup, render } from "@testing-library/react";
import { useEffect } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { RunProvider, useRun } from "../../src/app/run-context.js";
import type { RunModel } from "../../src/loader/run-model.js";
import { Specimen } from "../../src/screens/Specimen.js";
import { fixtureRun } from "./verdict-harness.js";

afterEach(cleanup);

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

const TEXT = "WHEN n is `11`, THE cart SHALL ok.";

/** The fixture with the text and the requirement title of promise 2.1. */
const withText = (run: RunModel, text: string | null = TEXT): RunModel =>
  ({
    ...run,
    verdict: run.verdict && {
      ...run.verdict,
      requirements: [{ requirement: 2, title: "Shipping" }],
      coverage: run.verdict.coverage.map((c) =>
        c.criterion === "2.1" ? { ...c, ...(text === null ? {} : { text }) } : c,
      ),
    },
  }) as RunModel;

const section = (container: HTMLElement): HTMLElement | null =>
  [...container.querySelectorAll<HTMLElement>("section.specimen__section")].find(
    (s) => s.querySelector("h2")?.textContent === "The promise",
  ) ?? null;

describe("Specimen promise", () => {
  it("23.6 the section The promise holds the line and one blockquote.specimen__promise whose whole text is the Criterion_Text", () => {
    const { container } = open("m6", withText(fixtureRun()));
    const el = section(container) as HTMLElement;
    expect(el.getAttribute("aria-labelledby")).toBe(el.querySelector("h2")?.id);
    expect(el.querySelectorAll("blockquote.specimen__promise").length).toBe(1);
    expect(el.querySelector("blockquote")?.textContent).toBe("WHEN n is 11, THE cart SHALL ok.");
    expect(el.querySelector("blockquote code")?.textContent).toBe("11");
    expect(el.textContent).toContain("2.1 · Requirement 2, Shipping");
  });

  it("23.6 the id stands alone in its own element", () => {
    const { container } = open("m6", withText(fixtureRun()));
    const el = section(container) as HTMLElement;
    const ids = [...el.querySelectorAll("*")].filter((n) => n.textContent === "2.1");
    expect(ids.length).toBe(1);
  });

  it("23.6 the section is absent without a coverage entry or without text, and the other sections stay", () => {
    const noText = open("m6", withText(fixtureRun(), null));
    expect(section(noText.container)).toBeNull();
    expect(noText.container.querySelector(".specimen__plate")).not.toBeNull();
    cleanup();
    const other = open("m1", withText(fixtureRun()));
    expect(section(other.container)).toBeNull();
    expect(other.container.querySelector(".specimen__plate")).not.toBeNull();
    cleanup();
    const unknownCriterion = open("m7", withText(fixtureRun()));
    expect(section(unknownCriterion.container)).toBeNull();
    expect(unknownCriterion.container.querySelector(".specimen__plate")).not.toBeNull();
  });
});
