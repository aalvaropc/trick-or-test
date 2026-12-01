import { cleanup, render } from "@testing-library/react";
import type { ClaimCounts, StrykerCounts } from "trick-or-test/report";
import { afterEach, describe, expect, it } from "vitest";
import type { RunModel } from "../../../src/loader/run-model.js";
import { CoverageBlock } from "../../../src/screens/landing/CoverageBlock.js";
import type { Numbers, Star } from "../../../src/screens/landing-select-star.js";

const STAR: Star = {
  id: "oath-7.4-x",
  criterionId: "7.4",
  requirement: { requirement: 7, title: "Validation" },
  witness: undefined,
  file: "src/cart.ts",
  line: 12,
  original: "a",
  replacement: "b",
  killingTests: [],
};

const NUMBERS: Numbers = { baseline: 2, newTests: 1, killed: 1, guardedBefore: 1, guardedAfter: 2 };

const NEITHER = "Neither removes the guard.";

const CLAIMS: ClaimCounts = {
  total: 25,
  held: 20,
  notHeld: 4,
  notHeldOthersKilledAll: 1,
  notHeldOthersDidNot: 3,
} as unknown as ClaimCounts;

type CoverageRow = { criterion: string; status: string };

const stray = (replacement: string, status: string, line = 12) => ({
  id: `m-${replacement}`,
  mutatorName: "EqualityOperator",
  status,
  replacement,
  location: { start: { line, column: 1 }, end: { line, column: 5 } },
});

const run = (opts: {
  coverage: CoverageRow[];
  stryker?: StrykerCounts | undefined;
  claims?: ClaimCounts | undefined;
  tests: string[];
  strays?: ReturnType<typeof stray>[];
}): RunModel =>
  ({
    report: {
      files: { "src/cart.ts": { source: "", mutants: opts.strays ?? [stray(">", "Survived")] } },
    },
    verdict: {
      coverage: opts.coverage,
      baselineTests: opts.tests.map((id) => ({ id, kind: "example", claims: [] })),
      ...(opts.stryker === undefined ? {} : { strykerCounts: opts.stryker }),
      ...(opts.claims === undefined ? {} : { claimCounts: opts.claims }),
    },
    mutants: [],
    history: [],
    ignoredVerdictEntryCount: 0,
  }) as unknown as RunModel;

const COUNTS: StrykerCounts = { detected: 10, undetected: 5, total: 15 } as StrykerCounts;

const BEFORE_COVERAGE: CoverageRow[] = [
  { criterion: "2.1", status: "guarded" },
  { criterion: "1.2", status: "unguarded" },
  { criterion: "1.1", status: "unattacked" },
  { criterion: "3.1", status: "skipped" },
];
const AFTER_COVERAGE: CoverageRow[] = BEFORE_COVERAGE.map((c) =>
  c.criterion === "1.2" ? { ...c, status: "guarded" } : c,
);

const beforeRun = (o: Partial<Parameters<typeof run>[0]> = {}) =>
  run({
    coverage: BEFORE_COVERAGE,
    stryker: COUNTS,
    claims: CLAIMS,
    tests: ["a.test.ts::one", "a.test.ts::two"],
    ...o,
  });
const afterRun = (o: Partial<Parameters<typeof run>[0]> = {}) =>
  run({
    coverage: AFTER_COVERAGE,
    stryker: COUNTS,
    tests: ["a.test.ts::one", "a.test.ts::two", "b.test.ts::three"],
    ...o,
  });

const draw = (props: { before?: RunModel; after?: RunModel; neither?: string | undefined } = {}) =>
  render(
    <CoverageBlock
      before={props.before ?? beforeRun()}
      after={props.after ?? afterRun()}
      star={STAR}
      numbers={NUMBERS}
      promises={4}
      neitherRemovesGuard={"neither" in props ? props.neither : NEITHER}
    />,
  );

const factHeadings = (c: HTMLElement) =>
  [...c.querySelectorAll(".coverage__fact-heading")].map((h) => h.textContent);

afterEach(cleanup);

describe("CoverageBlock", () => {
  it("6.1 heading and line", () => {
    const { container } = draw();
    expect(container.querySelector(".coverage__heading")?.textContent).toBe(
      "Same score. One more promise guarded.",
    );
    expect(container.querySelector(".coverage__line")?.textContent).toBe(
      "1 new test in a new file. Promises guarded 1 → 2. The mutation score did not move.",
    );
  });

  it("6.2 equal strykerCounts show the Same score heading and the did-not-move line, different counts show the score-moved heading", () => {
    const moved = draw({
      after: afterRun({ stryker: { detected: 11, undetected: 4, total: 15 } as StrykerCounts }),
    });
    expect(moved.container.querySelector(".coverage__heading")?.textContent).toBe(
      "The score moved. One more promise guarded.",
    );
    expect(moved.container.querySelector(".coverage__line")?.textContent).toBe(
      "1 new test in a new file. Promises guarded 1 → 2.",
    );
  });

  it("6.3 Before and After seal rows grouped by requirement number, one seal per criterion, each in the kind of its Coverage_Status", () => {
    const { container } = draw();
    const rows = [...container.querySelectorAll(".coverage__row")];
    expect(rows.map((r) => r.querySelector(".coverage__row-label")?.textContent)).toEqual([
      "Before",
      "After",
    ]);
    const groups = [...(rows[0]?.querySelectorAll(".coverage__group") ?? [])];
    expect(groups.map((g) => g.querySelector(".coverage__requirement")?.textContent)).toEqual([
      "1",
      "2",
      "3",
    ]);
    const seals = [...(rows[0]?.querySelectorAll(".coverage__seal") ?? [])];
    expect(
      seals.map((s) => [s.getAttribute("data-criterion"), s.getAttribute("data-seal")]),
    ).toEqual([
      ["1.2", "cracked"],
      ["1.1", "empty"],
      ["2.1", "closed"],
      ["3.1", "skipped"],
    ]);
    const afterSeals = [...(rows[1]?.querySelectorAll(".coverage__seal") ?? [])];
    expect(afterSeals.map((s) => s.getAttribute("data-seal"))).toEqual([
      "closed",
      "empty",
      "closed",
      "skipped",
    ]);
    expect(seals.every((s) => s.querySelectorAll("svg").length === 1)).toBe(true);
  });

  it("6.4 the facts appear in the order fact 1, fact 2, fact 3 and a fact without a source is omitted whole", () => {
    const { container } = draw();
    expect(factHeadings(container)).toEqual([
      "10 of 15, before and after.",
      "Line 12 was changed once.",
      "24 claims checked. 20 held.",
    ]);
    cleanup();
    const bare = draw({
      before: beforeRun({ claims: undefined, strays: [stray(">", "Survived", 99)] }),
    });
    expect(factHeadings(bare.container)).toEqual(["10 of 15, before and after."]);
  });

  it("6.5 fact 1 in the equal and in the different case, and D of T appears once on the page", () => {
    const equal = draw();
    expect(equal.container.querySelector(".coverage__fact-line")?.textContent).toBe(
      "StrykerJS caught the same share of its own changes in both runs. Its score did not move.",
    );
    expect(equal.container.textContent?.split("10 of 15, before and after.").length).toBe(2);
    cleanup();
    const different = draw({
      after: afterRun({ stryker: { detected: 11, undetected: 4, total: 15 } as StrykerCounts }),
    });
    const [first] = [...different.container.querySelectorAll(".coverage__fact")];
    expect(first?.querySelector(".coverage__fact-heading")?.textContent).toBe(
      "10 of 15 before. 11 of 15 after.",
    );
    expect(first?.querySelector(".coverage__fact-line")).toBeNull();
    expect(different.container.textContent).not.toContain("before and after.");
  });

  it("6.8 the caption names the Promise count", () => {
    const { container } = draw();
    expect(container.querySelector(".coverage__caption")?.textContent).toBe(
      "4 promises, grouped by requirement, one seal each. Filled: its planted bug was caught. Cracked: it survived. Barred: set aside, with the reason written down.",
    );
  });

  it("6.11 fact 2 heading and line for X of 1, 2 and 3", () => {
    const one = draw();
    const fact = one.container.querySelectorAll(".coverage__fact")[1];
    expect(fact?.querySelector(".coverage__fact-heading")?.textContent).toBe(
      "Line 12 was changed once.",
    );
    expect(fact?.querySelector(".coverage__fact-line")?.textContent).toBe(
      `StrykerJS made one change on this line. ${NEITHER}`,
    );
    cleanup();
    const two = draw({
      before: beforeRun({ strays: [stray(">", "Killed"), stray("<", "Killed")] }),
    });
    const f2 = two.container.querySelectorAll(".coverage__fact")[1];
    expect(f2?.querySelector(".coverage__fact-heading")?.textContent).toBe(
      "Line 12 was changed twice.",
    );
    expect(f2?.textContent).toContain("StrykerJS made two changes on this line.");
    expect(f2?.textContent).toContain("The tests caught both.");
    expect([...(f2?.querySelectorAll("code") ?? [])].map((c) => c.textContent)).toEqual([">", "<"]);
    cleanup();
    const three = draw({
      before: beforeRun({
        strays: [stray(">", "Killed"), stray("<", "Survived"), stray("!==", "Survived")],
      }),
    });
    const f3 = three.container.querySelectorAll(".coverage__fact")[1];
    expect(f3?.querySelector(".coverage__fact-heading")?.textContent).toBe(
      "Line 12 was changed 3 times.",
    );
    expect(f3?.textContent).toContain("StrykerJS made 3 changes on this line.");
    expect(f3?.textContent).toContain("The tests caught 1 of 3.");
  });

  it("6.11 the Neither removes the guard sentence comes from the story entry and is omitted without it", () => {
    const withEntry = draw();
    expect(withEntry.container.querySelectorAll(".coverage__fact")[1]?.textContent).toContain(
      NEITHER,
    );
    cleanup();
    const without = draw({ neither: undefined });
    expect(without.container.textContent).not.toContain(NEITHER);
  });

  it("6.12 fact 3 heading and sentences, with a zero-number sentence not drawn", () => {
    const full = draw();
    const fact = full.container.querySelectorAll(".coverage__fact")[2];
    expect(fact?.querySelector(".coverage__fact-heading")?.textContent).toBe(
      "24 claims checked. 20 held.",
    );
    expect(fact?.querySelector(".coverage__fact-line")?.textContent).toBe(
      "A claim is a test annotated as validating a promise. In 4, that test missed the planted bug. Other tests caught 1 of them. None caught 3.",
    );
    cleanup();
    const zero = draw({
      before: beforeRun({
        claims: {
          total: 5,
          held: 5,
          notHeld: 0,
          notHeldOthersKilledAll: 0,
          notHeldOthersDidNot: 0,
        } as unknown as ClaimCounts,
      }),
    });
    const f = zero.container.querySelectorAll(".coverage__fact")[2];
    expect(f?.querySelector(".coverage__fact-line")?.textContent).toBe(
      "A claim is a test annotated as validating a promise.",
    );
  });
});
