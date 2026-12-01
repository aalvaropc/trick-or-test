import type {
  BaselineTest,
  ClaimCounts,
  CriterionCoverage,
  MutationTestingReport,
  StrykerCounts,
} from "trick-or-test/report";
import { describe, expect, it } from "vitest";
import {
  claimFact,
  lineFact,
  scoreFact,
  scoreView,
  sealRows,
} from "../../../src/screens/landing-coverage.js";
import { newTestsPhrase } from "../../../src/screens/landing-marks.js";
import type { Numbers, Star } from "../../../src/screens/landing-select-star.js";
import {
  coverageCaption,
  coverageHeading,
  coverageLine,
} from "../../../src/screens/landing-text.js";

const counts = (detected: number, undetected: number, total: number): StrykerCounts => ({
  detected,
  undetected,
  total,
});
const nums = (guardedBefore: number, guardedAfter: number): Numbers => ({
  baseline: 10,
  newTests: 2,
  killed: 1,
  guardedBefore,
  guardedAfter,
});
const same = scoreView(counts(5, 2, 8), counts(5, 2, 8));
const moved = scoreView(counts(5, 2, 8), counts(6, 1, 8));
const t = (id: string): BaselineTest => ({ id, kind: "example" }) as BaselineTest;

describe("landing-coverage score and line", () => {
  it("6.2 equal strykerCounts give the Same score heading and the did-not-move line", () => {
    expect(coverageHeading(same, nums(3, 4))).toBe("Same score. One more promise guarded.");
    expect(coverageLine(same, nums(3, 4), "2 new tests.")).toBe(
      "2 new tests. Promises guarded 3 → 4. The mutation score did not move.",
    );
  });

  it("6.2 different counts give the score-moved heading, stop the line after Promises guarded, and never start with Same score", () => {
    const heading = coverageHeading(moved, nums(3, 4));
    expect(heading).toBe("The score moved. One more promise guarded.");
    expect(heading.startsWith("Same score.")).toBe(false);
    expect(coverageLine(moved, nums(3, 4), "2 new tests.")).toBe(
      "2 new tests. Promises guarded 3 → 4.",
    );
  });

  it("6.1 G equal to 1 ends the heading with One more promise guarded", () => {
    expect(coverageHeading(same, nums(0, 1)).endsWith(" One more promise guarded.")).toBe(true);
  });

  it("6.1 G greater than 1 and G of 0 or less end the heading as specified", () => {
    expect(coverageHeading(same, nums(1, 4))).toBe("Same score. 3 more promises guarded.");
    expect(coverageHeading(same, nums(2, 2))).toBe("Same score. No more promises guarded.");
    expect(coverageHeading(same, nums(3, 2))).toBe("Same score. No more promises guarded.");
  });

  it("6.1 every New test in a new file with F equal to 1 begins the line with M new tests in a new file., and 1 new test in a new file. when M is 1", () => {
    const before = [t("a.test.ts::x")];
    const two = newTestsPhrase(before, [...before, t("b.test.ts::p"), t("b.test.ts::q")]);
    expect(coverageLine(same, nums(3, 4), two).startsWith("2 new tests in a new file. ")).toBe(
      true,
    );
    const one = newTestsPhrase(before, [...before, t("b.test.ts::p")]);
    expect(coverageLine(same, nums(3, 4), one).startsWith("1 new test in a new file. ")).toBe(true);
  });

  it("6.1 New tests in several files begin the line with M new tests., and 1 new test. when M is 1", () => {
    const before = [t("a.test.ts::x")];
    const two = newTestsPhrase(before, [...before, t("b.test.ts::p"), t("c.test.ts::q")]);
    expect(coverageLine(same, nums(3, 4), two).startsWith("2 new tests. Promises")).toBe(true);
    const one = newTestsPhrase([], [t("b.test.ts::p")]);
    expect(coverageLine(same, nums(3, 4), "1 new test.").startsWith("1 new test. Promises")).toBe(
      true,
    );
    expect(one).toBe("1 new test in a new file.");
  });

  it("6.1 a New test in a file that already holds a Baseline test of before begins the line with M new tests.", () => {
    const before = [t("a.test.ts::x")];
    const phrase = newTestsPhrase(before, [...before, t("a.test.ts::y"), t("a.test.ts::z")]);
    expect(coverageLine(same, nums(3, 4), phrase).startsWith("2 new tests. Promises")).toBe(true);
  });
});

describe("landing-coverage fact 1", () => {
  it("6.5 equal counts give fact 1 as D of T, before and after, with its fixed line", () => {
    expect(scoreFact(same)).toEqual({
      heading: "5 of 8, before and after.",
      line: "StrykerJS caught the same share of its own changes in both runs. Its score did not move.",
    });
  });

  it("6.5 different counts give D1 of T1 before and D2 of T2 after and no line", () => {
    const fact = scoreFact(moved);
    expect(fact.heading).toBe("5 of 8 before. 6 of 8 after.");
    expect(fact.line).toBeUndefined();
  });

  it("6.5 the D of T sentence appears at most once", () => {
    const all = [coverageHeading(moved, nums(3, 4)), scoreFact(moved).heading].join(" ");
    expect(all.includes("before and after.")).toBe(false);
    const equal = [coverageHeading(same, nums(3, 4)), scoreFact(same).heading].join(" ");
    expect(equal.split("before and after.").length - 1).toBe(1);
  });
});

const star = { file: "src/a.ts", line: 7 } as unknown as Star;
type M = {
  status: string;
  line?: number;
  endLine?: number;
  replacement?: string;
  requirement?: string;
};
const reportOf = (mutants: M[], file = "src/a.ts"): MutationTestingReport =>
  ({
    files: {
      [file]: {
        mutants: mutants.map((m) => ({
          status: m.status,
          replacement: m.replacement,
          requirement: m.requirement,
          location: {
            start: { line: m.line ?? 7, column: 1 },
            end: { line: m.endLine ?? m.line ?? 7, column: 5 },
          },
        })),
      },
    },
  }) as unknown as MutationTestingReport;

describe("landing-coverage line fact", () => {
  it("6.11 line fact for X equal to 1, 2 and 3 or more", () => {
    expect(lineFact(reportOf([{ status: "Killed", replacement: "a" }]), star)).toEqual([
      "Line 7 was changed once.",
      "StrykerJS made one change on this line.",
      "The tests caught it.",
      "a",
    ]);
    const two = lineFact(
      reportOf([
        { status: "Killed", replacement: "a" },
        { status: "Killed", replacement: "b" },
      ]),
      star,
    );
    expect(two?.slice(0, 3)).toEqual([
      "Line 7 was changed twice.",
      "StrykerJS made two changes on this line.",
      "The tests caught both.",
    ]);
    const three = lineFact(
      reportOf([
        { status: "Killed", replacement: "a" },
        { status: "Timeout", replacement: "b" },
        { status: "Killed", replacement: "c" },
      ]),
      star,
    );
    expect(three?.slice(0, 3)).toEqual([
      "Line 7 was changed 3 times.",
      "StrykerJS made 3 changes on this line.",
      "The tests caught all 3.",
    ]);
  });

  it("6.11 the caught sentence for each Y and X case, and none for Y equal to 0", () => {
    const sentence = (statuses: string[]) =>
      lineFact(reportOf(statuses.map((status) => ({ status, replacement: "r" }))), star)?.[2];
    expect(sentence(["Killed", "Survived"])).toBe("The tests caught 1 of 2.");
    expect(sentence(["Killed", "Survived", "Killed", "Survived"])).toBe("The tests caught 2 of 4.");
    expect(sentence(["Survived"])).toBe("r");
    expect(lineFact(reportOf([{ status: "Survived", replacement: "r" }]), star)).toEqual([
      "Line 7 was changed once.",
      "StrykerJS made one change on this line.",
      "r",
    ]);
  });

  it("6.11 X equal to 0 gives no fact", () => {
    expect(lineFact(reportOf([]), star)).toBeUndefined();
    expect(lineFact(reportOf([{ status: "Killed", line: 8 }]), star)).toBeUndefined();
    expect(lineFact(reportOf([{ status: "Killed", endLine: 8 }]), star)).toBeUndefined();
    expect(lineFact(reportOf([{ status: "Killed" }], "src/b.ts"), star)).toBeUndefined();
    expect(lineFact(reportOf([{ status: "Killed", requirement: "4.3" }]), star)).toBeUndefined();
  });

  it("6.11 the replacement values are shown as the report holds them", () => {
    const out = lineFact(
      reportOf([{ status: "Survived", replacement: "  a  >  b " }]),
      star,
      "Neither removes the guard.",
    );
    expect(out).toEqual([
      "Line 7 was changed once.",
      "StrykerJS made one change on this line.",
      "Neither removes the guard.",
      "  a  >  b ",
    ]);
  });
});

const cc = (over: Partial<ClaimCounts>): ClaimCounts => ({
  total: 25,
  held: 20,
  notHeld: 4,
  unchecked: 1,
  unknownCriterion: 0,
  notHeldOthersKilledAll: 3,
  notHeldOthersDidNot: 1,
  ...over,
});

describe("landing-coverage claim fact", () => {
  it("6.12 the heading uses held plus notHeld and never claimCounts.total", () => {
    const fact = claimFact(cc({}));
    expect(fact?.heading).toBe("24 claims checked. 20 held.");
    expect(fact?.lines).toEqual([
      "A claim is a test annotated as validating a promise.",
      "In 4, that test missed the planted bug.",
      "Other tests caught 3 of them.",
      "None caught 1.",
    ]);
  });

  it("6.12 C equal to 1 reads 1 claim checked", () => {
    expect(claimFact(cc({ held: 1, notHeld: 0 }))?.heading).toBe("1 claim checked. 1 held.");
  });

  it("6.12 a sentence whose number is 0 is not drawn and absent claimCounts gives no fact", () => {
    const fact = claimFact(cc({ notHeld: 0, notHeldOthersKilledAll: 0, notHeldOthersDidNot: 0 }));
    expect(fact?.lines).toEqual(["A claim is a test annotated as validating a promise."]);
    expect(claimFact(undefined)).toBeUndefined();
  });
});

describe("landing-coverage seals and caption", () => {
  it("6.3 seal rows group by requirement number in ascending order and keep coverage-list order inside a group", () => {
    const c = (criterion: string) => ({ criterion, status: "guarded" }) as CriterionCoverage;
    const rows = sealRows([c("10.1"), c("2.3"), c("2.1"), c("10.2"), c("1.5")]);
    expect(rows.map((r) => r.requirement)).toEqual([1, 2, 10]);
    expect(rows.map((r) => r.seals.map((s) => s.criterion))).toEqual([
      ["1.5"],
      ["2.3", "2.1"],
      ["10.1", "10.2"],
    ]);
  });

  it("6.8 the caption names P as the Promise count", () => {
    expect(coverageCaption(31)).toBe(
      "31 promises, grouped by requirement, one seal each. Filled: its planted bug was caught. Cracked: it survived. Barred: set aside, with the reason written down.",
    );
  });
});
