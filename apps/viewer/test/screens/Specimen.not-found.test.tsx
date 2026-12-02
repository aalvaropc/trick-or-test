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

const open = (mutantId: string, model: RunModel | undefined) =>
  render(
    <RunProvider>
      {model === undefined ? null : <Loader model={model} />}
      <Specimen mutantId={mutantId} />
    </RunProvider>,
  );

const foot = (container: HTMLElement) =>
  [...container.querySelectorAll("a")].filter((a) => a.textContent === "Back to the verdict");

describe("Specimen not found", () => {
  it('22.7 an unknown id shows the h1 Bug not found., the paragraph No bug with the id "<id>" is in this run., the foot link, and no breadcrumb, run line, plate or section', () => {
    const { container } = open("nope", fixtureRun());
    const h1s = container.querySelectorAll("h1");
    expect(h1s.length).toBe(1);
    expect(h1s[0]?.textContent).toBe("Bug not found.");
    const paragraphs = [...container.querySelectorAll("main p")].map((p) => p.textContent);
    expect(paragraphs).toContain('No bug with the id "nope" is in this run.');
    expect(foot(container).length).toBe(1);
    expect(container.querySelector(".specimen__breadcrumb")).toBeNull();
    expect(container.querySelector(".verdict__run-line")).toBeNull();
    expect(container.querySelector(".specimen__plate")).toBeNull();
    expect(container.querySelector(".specimen__section")).toBeNull();
  });

  it("22.8 no Run shows the h1 Bug not found., the paragraph no run is loaded. and the foot link", () => {
    const { container } = open("m1", undefined);
    expect(container.querySelector("h1")?.textContent).toBe("Bug not found.");
    const paragraphs = [...container.querySelectorAll("main p")].map((p) => p.textContent);
    expect(paragraphs).toContain("no run is loaded.");
    expect(foot(container).length).toBe(1);
    expect(container.querySelector(".specimen__plate")).toBeNull();
  });

  it("26.10 the foot link Back to the verdict points to #/verdict in every state", () => {
    for (const [id, model] of [
      ["m6", fixtureRun()],
      ["m1", fixtureRun(false)],
      ["nope", fixtureRun()],
      ["m1", undefined],
    ] as const) {
      const { container, unmount } = open(id, model);
      const links = foot(container);
      expect(links.length).toBe(1);
      expect(links[0]?.getAttribute("href")).toBe("#/verdict");
      unmount();
    }
  });
});
