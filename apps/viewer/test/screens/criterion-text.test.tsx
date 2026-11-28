import { cleanup, render } from "@testing-library/react";
import { useEffect } from "react";
import type { Verdict } from "trick-or-test/report";
import { afterEach, describe, expect, it } from "vitest";
import { RunProvider, useRun } from "../../src/app/run-context.js";
import { joinRun } from "../../src/loader/join-run.js";
import { parseFile } from "../../src/loader/parse.js";
import { buildRunModel, type RunModel } from "../../src/loader/run-model.js";
import type { ParsedFile } from "../../src/loader/types.js";
import { Specimen } from "../../src/screens/Specimen.js";
import { SealGrid } from "../../src/screens/verdict/SealGrid.js";
import { readFixture } from "../fixtures/load.js";

afterEach(cleanup);

const run = (coverage: unknown[]): RunModel =>
  ({
    report: {},
    verdict: { coverage } as unknown as Verdict,
    history: [],
    ignoredVerdictEntryCount: 0,
    mutants: [],
  }) as unknown as RunModel;

describe("Criterion_Text call sites", () => {
  it("15.6 a Seal row shows backticks as code elements without delimiters", () => {
    const { container } = render(
      <SealGrid model={run([{ criterion: "1.1", status: "guarded", text: "Round `ceil` up" }])} />,
    );
    const text = container.querySelector(".seal__text");
    expect(text?.querySelector("code")?.textContent).toBe("ceil");
    expect(text?.textContent).toBe("Round ceil up");
  });

  it("15.7 the reason of a skipped Seal shows backticks as code elements", () => {
    const { container } = render(
      <SealGrid
        model={run([{ criterion: "2.2", status: "skipped", reason: "No export shows `log`" }])}
      />,
    );
    const reason = container.querySelector(".seal__reason");
    expect(reason?.querySelector("code")?.textContent).toBe("log");
    expect(reason?.textContent).toBe("No export shows log");
  });

  it("15.7 the reason of an unrecognised Seal stays plain", () => {
    const { container } = render(
      <SealGrid model={run([{ criterion: "2.3", status: "odd`x`", text: "t" }])} />,
    );
    const reason = container.querySelector(".seal__reason");
    expect(reason?.querySelector("code")).toBeNull();
    expect(reason?.textContent).toBe("odd`x`");
  });

  it("15.8 a Seal text with <b> shows the characters literally", () => {
    const { container } = render(
      <SealGrid model={run([{ criterion: "1.1", status: "guarded", text: "a <b>x</b>" }])} />,
    );
    expect(container.querySelector(".seal__text b")).toBeNull();
    expect(container.querySelector(".seal__text")?.textContent).toBe("a <b>x</b>");
  });
});

const parsed = (kind: "mutation-report" | "verdict", text: string, name: string): ParsedFile => {
  const result = parseFile(kind, text, name);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
};

function Loader({ text }: { text: string }) {
  const { applyLoad } = useRun();
  useEffect(() => {
    const verdict = JSON.parse(readFixture("verdict.json")) as {
      coverage: { criterion: string; text?: string }[];
    };
    const criterion = verdict.coverage.find((c) => c.criterion === "2.1");
    if (criterion !== undefined) criterion.text = text;
    const joined = joinRun([
      parsed("mutation-report", readFixture("report.json"), "report.json"),
      parsed("verdict", JSON.stringify(verdict), "verdict.json"),
    ]);
    if (!joined.ok) throw new Error(joined.error.message);
    applyLoad({ ok: true, value: buildRunModel(joined.value) });
  }, [applyLoad, text]);
  return null;
}

const openSpecimen = (text: string) =>
  render(
    <RunProvider>
      <Loader text={text} />
      <Specimen mutantId="m6" />
    </RunProvider>,
  );

describe("Specimen promise", () => {
  it("15.6 the promise shows backticks as code elements without delimiters", () => {
    const { container } = openSpecimen("WHEN n is `11`, THE cart SHALL ok.");
    const promise = container.querySelector(".specimen__promise");
    expect(promise?.querySelector("code")?.textContent).toBe("11");
    expect(promise?.textContent).toBe("WHEN n is 11, THE cart SHALL ok.");
  });

  it("15.8 a promise with <b> shows the characters literally", () => {
    const { container } = openSpecimen("WHEN <b>n</b> is 11");
    expect(container.querySelector(".specimen__promise b")).toBeNull();
    expect(container.querySelector(".specimen__promise")?.textContent).toBe("WHEN <b>n</b> is 11");
  });
});
