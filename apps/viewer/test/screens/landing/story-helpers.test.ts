import type { VerdictWitness } from "trick-or-test/report";
import { describe, expect, it } from "vitest";
import { buildRepoLink, fillHoles, type RepoRef } from "../../../src/screens/landing-story.js";

const witness = (args: unknown[], expected: unknown, mutated: unknown): VerdictWitness =>
  ({
    from: "src/a.ts",
    export: "f",
    args,
    expected,
    mutatedOutcome: { kind: "value", value: mutated },
  }) as unknown as VerdictWitness;

const ref: RepoRef = { address: "https://example.test/owner/repo", branch: "main" };
const commit = "51dfc4dbdaa604a607a1530bcfb582e00bd6eccf";

describe("fillHoles", () => {
  it("7.4 each hole root input, spec, bug, promises and line is filled from its source", () => {
    const w = witness(
      [{ coupon: { amountCents: -100 } }],
      { totalCents: 900, tags: ["a", "b"] },
      { totalCents: 1000 },
    );
    const values = { witness: w, promises: 7, line: 37 };
    expect(fillHoles("{{input.0.coupon.amountCents}}", values)).toBe("-100");
    expect(fillHoles("{{spec.totalCents}} vs {{bug.totalCents}}", values)).toBe("900 vs 1000");
    expect(fillHoles("{{spec.tags.1}}", values)).toBe("b");
    expect(fillHoles("{{promises}} promises, line {{line}}", values)).toBe("7 promises, line 37");
    expect(fillHoles("no holes here", { promises: 1 })).toBe("no holes here");
  });

  it("7.4 a hole with no value omits the sentence", () => {
    const w = witness([], { a: 1 }, { a: 2 });
    expect(fillHoles("{{spec.missing}}", { witness: w, promises: 1 })).toBeUndefined();
    expect(fillHoles("{{input.0}}", { witness: w, promises: 1 })).toBeUndefined();
    expect(fillHoles("{{input.0}}", { promises: 1 })).toBeUndefined();
    expect(fillHoles("{{line}}", { promises: 1 })).toBeUndefined();
    expect(fillHoles("{{unknown}}", { promises: 1 })).toBeUndefined();
    expect(fillHoles("{{", { promises: 1 })).toBeUndefined();
  });

  it("7.4 a value that is not a finite number or a string omits the sentence", () => {
    const w = witness([], { o: {}, n: null, b: true, big: Number.POSITIVE_INFINITY }, { o: [] });
    const values = { witness: w, promises: 1 };
    expect(fillHoles("{{spec.o}}", values)).toBeUndefined();
    expect(fillHoles("{{spec.n}}", values)).toBeUndefined();
    expect(fillHoles("{{spec.b}}", values)).toBeUndefined();
    expect(fillHoles("{{spec.big}}", values)).toBeUndefined();
    expect(fillHoles("{{bug.o}}", values)).toBeUndefined();
    expect(fillHoles("{{promises}}", { promises: Number.NaN })).toBeUndefined();
  });
});

describe("buildRepoLink", () => {
  it("7.5 a blob link is built from address, branch, path and optional line", () => {
    expect(buildRepoLink(ref, { text: "t", path: "a/b.ts" })).toBe(
      "https://example.test/owner/repo/blob/main/a/b.ts",
    );
    expect(buildRepoLink(ref, { text: "t", path: "a/b.ts", line: 37, lineText: "x" })).toBe(
      "https://example.test/owner/repo/blob/main/a/b.ts#L37",
    );
  });

  it("7.5 a commit link is built from the address and a 40-character id", () => {
    expect(buildRepoLink(ref, { text: "t", commit })).toBe(
      `https://example.test/owner/repo/commit/${commit}`,
    );
  });

  it("7.5 a relative address is rejected", () => {
    const link = { text: "t", path: "a.ts" };
    expect(buildRepoLink({ address: "owner/repo", branch: "main" }, link)).toBeUndefined();
    expect(buildRepoLink({ address: "//example.test/x", branch: "main" }, link)).toBeUndefined();
    expect(buildRepoLink({ address: "", branch: "main" }, link)).toBeUndefined();
    expect(
      buildRepoLink({ address: "ftp://example.test/x", branch: "main" }, link),
    ).toBeUndefined();
  });

  it("7.5 an empty path, a leading slash and a dot-dot segment are rejected", () => {
    expect(buildRepoLink(ref, { text: "t", path: "" })).toBeUndefined();
    expect(buildRepoLink(ref, { text: "t", path: "/a.ts" })).toBeUndefined();
    expect(buildRepoLink(ref, { text: "t", path: "a/../b.ts" })).toBeUndefined();
    expect(buildRepoLink(ref, { text: "t", path: ".." })).toBeUndefined();
    expect(buildRepoLink(ref, { text: "t", path: "a..b/c.ts" })).toBeDefined();
  });

  it("7.5 a line outside 1 to 1000000 is rejected", () => {
    const at = (line: number) =>
      buildRepoLink(ref, { text: "t", path: "a.ts", line, lineText: "x" });
    expect(at(0)).toBeUndefined();
    expect(at(-3)).toBeUndefined();
    expect(at(1_000_001)).toBeUndefined();
    expect(at(1.5)).toBeUndefined();
    expect(at(Number.NaN)).toBeUndefined();
    expect(at(1)).toMatch(/#L1$/);
    expect(at(1_000_000)).toMatch(/#L1000000$/);
  });

  it("7.5 a commit id that is not 40 hexadecimal characters is rejected", () => {
    expect(buildRepoLink(ref, { text: "t", commit: commit.slice(1) })).toBeUndefined();
    expect(buildRepoLink(ref, { text: "t", commit: `${commit}0` })).toBeUndefined();
    expect(buildRepoLink(ref, { text: "t", commit: `g${commit.slice(1)}` })).toBeUndefined();
    expect(buildRepoLink(ref, { text: "t", commit: "" })).toBeUndefined();
  });
});
