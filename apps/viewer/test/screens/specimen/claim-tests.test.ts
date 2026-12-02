import type { BaselineTest } from "trick-or-test/report";
import { describe, expect, it } from "vitest";
import { buildClaimTests, claimTestsHeading } from "../../../src/screens/specimen/claim-tests.js";

type C = { criterion: string; outcome: string; otherTestsKilledAll?: boolean };
const t = (id: string, claims: C[]): BaselineTest =>
  ({ id, kind: "example", claims }) as unknown as BaselineTest;
const held = (criterion: string): C => ({ criterion, outcome: "held" });
const notHeld = (criterion: string): C => ({
  criterion,
  outcome: "not-held",
  otherTestsKilledAll: false,
});

describe("claimTestsHeading", () => {
  it("26.1 the heading sentence for 0, 1 and N claiming tests", () => {
    expect(claimTestsHeading(0, "4.3")).toBe("No test has a note that names promise 4.3.");
    expect(claimTestsHeading(1, "4.3")).toBe("1 test has a note that names promise 4.3.");
    expect(claimTestsHeading(3, "4.3")).toBe("3 tests have a note that names promise 4.3.");
  });
});

describe("buildClaimTests", () => {
  it("26.2 file and name are split at the first :: and an id with no :: has no file", () => {
    const views = buildClaimTests(
      "4.3",
      [
        t("a.test.ts::x::y", [held("4.3")]),
        t("loose", [held("4.3")]),
        t("b.test.ts::z", [held("1.1")]),
      ],
      [],
      "survivor",
    );
    expect(views.map((v) => [v.file, v.name])).toEqual([
      ["a.test.ts", "x::y"],
      [undefined, "loose"],
    ]);
  });

  it("26.2 the note lists every claim id of the test in claim order", () => {
    const [v] = buildClaimTests(
      "4.3",
      [t("f::n", [held("2.1"), held("4.3"), held("1.1")])],
      [],
      "survivor",
    );
    expect(v?.claimedIds).toEqual(["2.1", "4.3", "1.1"]);
    expect(v?.highlightIndex).toBe(1);
  });

  it("26.3 the Claim sentence follows the first claim on the criterion: held, did not hold, or was not checked", () => {
    const sentence = (claims: C[]) =>
      buildClaimTests("4.3", [t("f::n", claims)], [], "survivor")[0]?.claimSentence;
    expect(sentence([held("4.3"), notHeld("4.3")])).toEqual({
      kind: "held",
      text: "Its claim on 4.3 held.",
    });
    expect(sentence([notHeld("4.3"), held("4.3")])).toEqual({
      kind: "not-held",
      text: "Its claim on 4.3 did not hold.",
    });
    expect(sentence([{ criterion: "4.3", outcome: "unchecked" }])?.text).toBe(
      "Its claim on 4.3 was not checked.",
    );
    expect(sentence([{ criterion: "4.3", outcome: "unknown-criterion" }])?.kind).toBe("unchecked");
  });

  it("26.4 the Bug sentence reads It failed with this bug in place. if and only if the test is among the killing tests, and is absent for a bug in the dark", () => {
    const tests = [t("f::a", [held("4.3")]), t("f::b", [held("4.3")])];
    const killed = buildClaimTests("4.3", tests, ["f::a"], "killed");
    expect(killed.map((v) => v.bugSentence)).toEqual([
      "It failed with this bug in place.",
      "It passed with this bug in place.",
    ]);
    expect(buildClaimTests("4.3", tests, [], "survivor")[0]?.bugSentence).toBe(
      "It passed with this bug in place.",
    );
    expect(buildClaimTests("4.3", tests, [], "in-the-dark")[0]?.bugSentence).toBeUndefined();
  });

  it("26.4 the Others sentence is drawn only when the claim did not hold, with O equal to 0, 1 and at least 2", () => {
    const others = (killing: string[]) =>
      buildClaimTests("4.3", [t("f::a", [notHeld("4.3")])], killing, "killed")[0]?.othersSentence;
    expect(others([])).toBe("No test caught the bug.");
    expect(others(["f::b"])).toBe("1 other test caught the bug.");
    expect(others(["f::b", "f::c"])).toBe("2 other tests caught the bug.");
    expect(
      buildClaimTests("4.3", [t("f::a", [held("4.3")])], ["f::b"], "killed")[0]?.othersSentence,
    ).toBeUndefined();
  });

  it("26.4 the Others sentence is absent for O equal to 0 when this test is a killing test", () => {
    const [v] = buildClaimTests("4.3", [t("f::a", [notHeld("4.3")])], ["f::a"], "killed");
    expect(v?.othersSentence).toBeUndefined();
    const [w] = buildClaimTests("4.3", [t("f::a", [notHeld("4.3")])], ["f::a", "f::b"], "killed");
    expect(w?.othersSentence).toBe("1 other test caught the bug.");
  });

  it("26.4 the sentences come in the order Claim, Bug, Others", () => {
    const [v] = buildClaimTests("4.3", [t("f::a", [notHeld("4.3")])], ["f::a", "f::b"], "killed");
    expect([v?.claimSentence.text, v?.bugSentence, v?.othersSentence]).toEqual([
      "Its claim on 4.3 did not hold.",
      "It failed with this bug in place.",
      "1 other test caught the bug.",
    ]);
  });
});
