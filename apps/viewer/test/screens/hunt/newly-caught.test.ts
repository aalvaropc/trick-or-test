import { describe, expect, it } from "vitest";
import {
  firstRunSentence,
  newlyGuardedSentence,
  sinceRunSentence,
} from "../../../src/screens/hunt/newly-caught.js";

const entry = (criterion: string, status: string) => ({ criterion, status });

const unguarded = (...ids: string[]) => ids.map((id) => entry(id, "unguarded"));
const guarded = (...ids: string[]) => ids.map((id) => entry(id, "guarded"));

describe("firstRunSentence", () => {
  it("31.6 run 1 with M at least 1 gives the sentence M caught in this first run, spelled as the requirement spells it", () => {
    expect(firstRunSentence(1)).toBe("1 caught in this first run");
    expect(firstRunSentence(7)).toBe("7 caught in this first run");
  });

  it("31.6 run 1 with M equal to 0 gives no sentence", () => {
    expect(firstRunSentence(0)).toBeUndefined();
  });
});

describe("sinceRunSentence", () => {
  it("31.7 run N gives Since run P: M bugs newly caught. with P equal to N minus 1", () => {
    expect(sinceRunSentence(2, 3)).toBe("Since run 1: 3 bugs newly caught.");
    expect(sinceRunSentence(5, 12)).toBe("Since run 4: 12 bugs newly caught.");
  });

  it("31.7 M equal to 1 reads 1 bug newly caught and M equal to 0 reads no bug newly caught", () => {
    expect(sinceRunSentence(3, 1)).toBe("Since run 2: 1 bug newly caught.");
    expect(sinceRunSentence(3, 0)).toBe("Since run 2: no bug newly caught.");
  });
});

describe("newlyGuardedSentence", () => {
  it("31.7 one id reads Promise X newly guarded.", () => {
    expect(newlyGuardedSentence(unguarded("4.1"), guarded("4.1"))).toBe(
      "Promise 4.1 newly guarded.",
    );
  });

  it("31.7 two ids read Promises X and Y newly guarded.", () => {
    expect(newlyGuardedSentence(unguarded("1.1", "2.1"), guarded("1.1", "2.1"))).toBe(
      "Promises 1.1 and 2.1 newly guarded.",
    );
  });

  it("31.7 three to five ids read Promises X, Y and Z newly guarded.", () => {
    expect(newlyGuardedSentence(unguarded("1.1", "1.2", "1.3"), guarded("1.1", "1.2", "1.3"))).toBe(
      "Promises 1.1, 1.2 and 1.3 newly guarded.",
    );
    const five = ["1.1", "1.2", "1.3", "1.4", "1.5"];
    expect(newlyGuardedSentence(unguarded(...five), guarded(...five))).toBe(
      "Promises 1.1, 1.2, 1.3, 1.4 and 1.5 newly guarded.",
    );
  });

  it("31.7 more than five ids name the first five then and R more newly guarded.", () => {
    const six = ["1.1", "1.2", "1.3", "1.4", "1.5", "1.6"];
    expect(newlyGuardedSentence(unguarded(...six), guarded(...six))).toBe(
      "Promises 1.1, 1.2, 1.3, 1.4, 1.5 and 1 more newly guarded.",
    );
    const eight = [...six, "1.7", "1.8"];
    expect(newlyGuardedSentence(unguarded(...eight), guarded(...eight))).toBe(
      "Promises 1.1, 1.2, 1.3, 1.4, 1.5 and 3 more newly guarded.",
    );
  });

  it("31.7 the ids are those unguarded before and guarded now, in the order of the current list", () => {
    const previous = [
      entry("1.1", "unguarded"),
      entry("1.2", "guarded"),
      entry("1.3", "unguarded"),
      entry("1.4", "unguarded"),
      entry("1.5", "skipped"),
    ];
    const current = [
      entry("1.4", "guarded"),
      entry("1.2", "guarded"),
      entry("1.1", "guarded"),
      entry("1.3", "unguarded"),
      entry("1.5", "guarded"),
    ];
    expect(newlyGuardedSentence(previous, current)).toBe("Promises 1.4 and 1.1 newly guarded.");
  });

  it("31.7 no qualifying id, or a list missing on either side, gives no sentence", () => {
    expect(newlyGuardedSentence(guarded("1.1"), guarded("1.1"))).toBeUndefined();
    expect(newlyGuardedSentence(unguarded("1.1"), unguarded("1.1"))).toBeUndefined();
    expect(newlyGuardedSentence([], [])).toBeUndefined();
    expect(newlyGuardedSentence(undefined, guarded("1.1"))).toBeUndefined();
    expect(newlyGuardedSentence(unguarded("1.1"), undefined)).toBeUndefined();
    expect(newlyGuardedSentence(undefined, undefined)).toBeUndefined();
  });
});
