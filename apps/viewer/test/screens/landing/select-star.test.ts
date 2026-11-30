import { describe, expect, it } from "vitest";
import { selectStar } from "../../../src/screens/landing-select-star.js";
import { run, test } from "./select-star-fixtures.js";

const OLD = [test("a.test.ts::one"), test("a.test.ts::two")];
const NEW = [...OLD, test("b.test.ts::three"), test("b.test.ts::four")];

const survivor = { id: "oath-7.4-x", status: "Survived" as const, requirement: "7.4" };
const killedBy = (status: "Killed" | "Timeout", tests: string[]) => ({
  id: "oath-7.4-x",
  status,
  requirement: "7.4",
  killingTests: tests,
});

const beforeRun = () => run({ mutants: [survivor], tests: OLD });
const afterRun = () => run({ mutants: [killedBy("Killed", ["b.test.ts::three"])], tests: NEW });

describe("selectStar", () => {
  it("1.1 the Star is the one id surviving in before and killed in after", () => {
    const result = selectStar(beforeRun(), afterRun());
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.star.id).toBe("oath-7.4-x");
      expect(result.star.criterionId).toBe("7.4");
      expect(result.star.requirement).toEqual({ requirement: 7, title: "Tax and Total" });
      expect(result.star.line).toBe(3);
      expect(result.star.killingTests).toEqual(["b.test.ts::three"]);
    }
  });

  it("1.1 a Timeout in after counts as killed", () => {
    const result = selectStar(beforeRun(), run({ mutants: [killedBy("Timeout", [])], tests: NEW }));
    expect(result.ok).toBe(true);
  });

  it("1.1 a ghost is neither surviving nor killed", () => {
    const ghostBefore = run({ mutants: [{ ...survivor, status: "Ghost" }], tests: OLD });
    const ghostAfter = run({
      mutants: [{ ...killedBy("Killed", []), status: "Ghost" }],
      tests: NEW,
    });
    expect(selectStar(ghostBefore, afterRun()).ok).toBe(false);
    expect(selectStar(beforeRun(), ghostAfter).ok).toBe(false);
  });

  it("1.2 zero candidates is not ok", () => {
    const stillSurvives = run({ mutants: [survivor], tests: NEW });
    expect(selectStar(beforeRun(), stillSurvives)).toEqual({ ok: false });
  });

  it("1.2 two candidates is not ok and none is picked", () => {
    const second = { id: "oath-7.5-y", requirement: "7.5" };
    const b = run({
      mutants: [survivor, { ...survivor, ...second }],
      tests: OLD,
    });
    const a = run({
      mutants: [killedBy("Killed", []), { ...killedBy("Killed", []), ...second }],
      tests: NEW,
    });
    expect(selectStar(b, a)).toEqual({ ok: false });
  });

  it("3.13 M equal to 0 is not ok", () => {
    expect(selectStar(beforeRun(), run({ mutants: [killedBy("Killed", [])], tests: OLD })).ok).toBe(
      false,
    );
  });

  it("3.13 an empty baselineTests is not ok", () => {
    expect(selectStar(run({ mutants: [survivor], tests: [] }), afterRun()).ok).toBe(false);
  });

  it("3.13 a requirement number missing from the before requirements list is not ok", () => {
    const b = run({
      mutants: [survivor],
      tests: OLD,
      requirements: [{ requirement: 3, title: "Other" }],
    });
    expect(selectStar(b, afterRun()).ok).toBe(false);
  });

  it("3.13 a location that names no line is not ok", () => {
    const b = run({ mutants: [{ ...survivor, line: 0 }], tests: OLD });
    expect(selectStar(b, afterRun()).ok).toBe(false);
  });

  it("3.2 the numbers N, M, K, A and B are counted from the two runs", () => {
    const b = run({
      mutants: [survivor],
      tests: OLD,
      coverage: [
        { criterion: "7.4", status: "unguarded" },
        { criterion: "7.5", status: "guarded" },
      ],
    });
    const a = run({
      mutants: [killedBy("Killed", ["b.test.ts::three", "a.test.ts::one"])],
      tests: NEW,
      coverage: [
        { criterion: "7.4", status: "guarded" },
        { criterion: "7.5", status: "guarded" },
      ],
    });
    const result = selectStar(b, a);
    expect(result.ok && result.numbers).toEqual({
      baseline: 2,
      newTests: 2,
      killed: 1,
      guardedBefore: 1,
      guardedAfter: 2,
    });
  });
});
