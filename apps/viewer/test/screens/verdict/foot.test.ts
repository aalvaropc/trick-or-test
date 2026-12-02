import { describe, expect, it } from "vitest";
import { footLines, runFileLinks } from "../../../src/screens/verdict/foot.js";
import { runModel } from "./model-fixtures.js";

const SENTENCE =
  "A guarded promise means its planted bug was caught. It does not prove the promise.";

describe("foot", () => {
  it("16.26 the sentence appears when the coverage list holds a promise", () => {
    const withPromise = runModel({ coverage: [{ criterion: "1.1", status: "guarded" }] }).verdict;
    expect(footLines(withPromise).sentence).toBe(SENTENCE);
    expect(footLines(runModel({ coverage: [] }).verdict).sentence).toBeUndefined();
    expect(footLines(undefined)).toEqual({ sentence: undefined, tools: undefined });
  });

  it("16.26 the tools line holds the parts that exist, the seed 0 included, blank versions left out", () => {
    const meta = (m: object) => footLines(runModel({ metadata: m as never }).verdict).tools;
    expect(
      meta({
        engineVersion: "1.2.3",
        strykerVersion: "9.0.0",
        vitestVersion: "4.0.0",
        typescriptVersion: "7.0.0",
        nodeVersion: "26.0.0",
        seed: 0,
      }),
    ).toBe("engine 1.2.3 · stryker 9.0.0 · vitest 4.0.0 · typescript 7.0.0 · node 26.0.0 · seed 0");
    expect(meta({ engineVersion: "1.2.3", strykerVersion: "  ", vitestVersion: "", seed: 7 })).toBe(
      "engine 1.2.3 · seed 7",
    );
    expect(meta({ seed: 0 })).toBe("seed 0");
    expect(meta({})).toBeUndefined();
    expect(meta({ engineVersion: " " })).toBeUndefined();
  });

  it("21.5 the file links follow the order verdict.json, mutation-report.json, history.jsonl", () => {
    expect(runFileLinks("before", true, 2, "/app/").map((l) => l.label)).toEqual([
      "verdict.json",
      "mutation-report.json",
      "history.jsonl",
    ]);
  });

  it("21.5 verdict.json only when a Verdict_File exists and history.jsonl only when a record exists", () => {
    expect(runFileLinks("after", false, 0, "/").map((l) => l.label)).toEqual([
      "mutation-report.json",
    ]);
    expect(runFileLinks("after", false, 1, "/").map((l) => l.label)).toEqual([
      "mutation-report.json",
      "history.jsonl",
    ]);
    expect(runFileLinks("after", true, 0, "/").map((l) => l.label)).toEqual([
      "verdict.json",
      "mutation-report.json",
    ]);
  });

  it("21.5 the links are built from the base path and carry no http literal", () => {
    expect(runFileLinks("before", true, 1, "/trick/").map((l) => l.href)).toEqual([
      "/trick/demo/before/verdict.json",
      "/trick/demo/before/mutation-report.json",
      "/trick/demo/before/history.jsonl",
    ]);
    expect(runFileLinks("after", true, 0, "/trick")[0]?.href).toBe(
      "/trick/demo/after/verdict.json",
    );
    for (const l of runFileLinks("after", true, 1, "./")) expect(l.href).not.toMatch(/https?:/);
  });
});
