import { describe, expect, it } from "vitest";
import { runLineParts } from "../../../src/screens/verdict/run-line.js";
import { baselineTest, runModel } from "./model-fixtures.js";

const tests = (n: number) => Array.from({ length: n }, (_, i) => baselineTest(`t${i}`));

const full = {
  specName: "cart-pricing",
  gitCommit: "9045d26aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
  timestamp: "2026-11-27T04:03:00Z",
};

describe("runLineParts", () => {
  it("14.6 the four parts come in order separated by a middle dot", () => {
    const parts = runLineParts(runModel({ baselineTests: tests(47), metadata: full }).verdict);
    expect(parts).toEqual({
      specName: "cart-pricing",
      rest: ["47 tests", "commit 9045d26", "2026-11-27, 04:03 UTC"],
    });
    expect([parts?.specName, ...(parts?.rest ?? [])].join(" · ")).toBe(
      "cart-pricing · 47 tests · commit 9045d26 · 2026-11-27, 04:03 UTC",
    );
  });

  it("14.6 each part is omitted alone when the file lacks it", () => {
    const { specName, gitCommit, timestamp } = full;
    expect(
      runLineParts(
        runModel({ baselineTests: tests(2), metadata: { gitCommit, timestamp } }).verdict,
      ),
    ).toEqual({
      specName: undefined,
      rest: ["2 tests", "commit 9045d26", "2026-11-27, 04:03 UTC"],
    });
    expect(
      runLineParts(runModel({ baselineTests: tests(2), metadata: { specName, timestamp } }).verdict)
        ?.rest,
    ).toEqual(["2 tests", "2026-11-27, 04:03 UTC"]);
    expect(
      runLineParts(runModel({ baselineTests: tests(2), metadata: { specName, gitCommit } }).verdict)
        ?.rest,
    ).toEqual(["2 tests", "commit 9045d26"]);
    expect(runLineParts(runModel({ metadata: full }).verdict)?.rest).toEqual([
      "commit 9045d26",
      "2026-11-27, 04:03 UTC",
    ]);
  });

  it("14.6 one test reads 1 test", () => {
    expect(runLineParts(runModel({ baselineTests: tests(1) }).verdict)?.rest).toEqual(["1 test"]);
  });

  it("14.6 a commit shorter than 7 characters is printed whole", () => {
    expect(runLineParts(runModel({ metadata: { gitCommit: "abc12" } }).verdict)?.rest).toEqual([
      "commit abc12",
    ]);
    expect(runLineParts(runModel({ metadata: { gitCommit: "abc1234" } }).verdict)?.rest).toEqual([
      "commit abc1234",
    ]);
  });

  it("14.6 a timestamp of any other form gives no time part", () => {
    for (const timestamp of [
      "2026-11-27",
      "2026-11-27T04:03",
      "2026-11-27T04:03:00+01:00",
      "yesterday",
    ]) {
      expect(runLineParts(runModel({ metadata: { specName: "x", timestamp } }).verdict)).toEqual({
        specName: "x",
        rest: [],
      });
    }
  });

  it("14.6 seconds and a fraction are accepted and not shown", () => {
    const rest = (timestamp: string) =>
      runLineParts(runModel({ metadata: { timestamp } }).verdict)?.rest;
    expect(rest("2026-11-27T04:03Z")).toEqual(["2026-11-27, 04:03 UTC"]);
    expect(rest("2026-11-27T04:03:59Z")).toEqual(["2026-11-27, 04:03 UTC"]);
    expect(rest("2026-11-27T04:03:59.123456Z")).toEqual(["2026-11-27, 04:03 UTC"]);
  });

  it("14.6 no part gives no run line", () => {
    expect(runLineParts(runModel().verdict)).toBeUndefined();
    expect(runLineParts(undefined)).toBeUndefined();
  });
});
