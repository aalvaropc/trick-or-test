import { cleanup, render } from "@testing-library/react";
import type { BaselineTest } from "trick-or-test/report";
import { afterEach, describe, expect, it } from "vitest";
import { MarksPanel } from "../../../src/screens/landing/MarksPanel.js";
import { replayRuns } from "./replay-fixtures.js";

afterEach(cleanup);

const example = (id: string): BaselineTest => ({ id, kind: "example" }) as BaselineTest;

/** Renders MarksPanel on Caught with the baseline of the fixture plus the given New tests. */
function caught(newTests: readonly BaselineTest[]) {
  const runs = replayRuns();
  const before = runs.before.verdict?.baselineTests ?? [];
  return render(
    <MarksPanel
      step="caught"
      star={runs.star}
      numbers={{ ...runs.numbers, newTests: newTests.length }}
      beforeTests={before}
      afterTests={[...before, ...newTests]}
    />,
  );
}

const texts = (container: HTMLElement, selector: string): (string | null)[] =>
  [...container.querySelectorAll(selector)].map((el) => el.textContent);

describe("MarksPanel on Caught", () => {
  it("12.19 one file of New tests: the file name is in the new-tests label and the group has no label", () => {
    const { container } = caught([
      example("test/guard-7.4.test.ts::g1"),
      example("test/guard-7.4.test.ts::g2"),
    ]);
    expect(texts(container, ".replay__new-label")).toEqual(["guard-7.4.test.ts · 2 new tests"]);
    expect(texts(container, ".replay__group-label")).not.toContain("guard-7.4");
    expect(container.textContent?.split("guard-7.4").length).toBe(2);
    expect(container.querySelectorAll(".replay__group")).toHaveLength(3);
  });

  it("12.19 several files of New tests: each group has its label", () => {
    const { container } = caught([
      example("test/guard-7.4.test.ts::g1"),
      example("test/other-7.4.test.ts::g2"),
    ]);
    expect(texts(container, ".replay__new-label")).toEqual(["2 new tests"]);
    expect(texts(container, ".replay__group-label")).toEqual(["a", "b", "guard-7.4", "other-7.4"]);
  });

  it("12.19 the baseline groups keep their labels in both cases", () => {
    const one = caught([example("test/guard-7.4.test.ts::g1")]);
    expect(texts(one.container, ".replay__group-label")).toEqual(["a", "b"]);
    cleanup();
    const several = caught([example("test/x.test.ts::g1"), example("test/y.test.ts::g2")]);
    expect(texts(several.container, ".replay__group-label").slice(0, 2)).toEqual(["a", "b"]);
  });
});
