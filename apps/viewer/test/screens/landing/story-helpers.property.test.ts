// Feature: bestiary-story, Property 10: Holes leave no marker
// **Validates: Requirements 7.4**
import fc from "fast-check";
import type { VerdictWitness } from "trick-or-test/report";
import { describe, expect, it } from "vitest";
import { buildRepoLink, fillHoles } from "../../../src/screens/landing-story.js";

const witness = {
  from: "src/a.ts",
  export: "f",
  args: [{ n: 5 }],
  expected: { total: 10, label: "ok" },
  mutatedOutcome: { kind: "value", value: { total: 11 } },
} as unknown as VerdictWitness;

const piece = fc.oneof(
  fc.string({ maxLength: 6 }),
  fc.constantFrom(
    "{{",
    "}}",
    "{",
    "}",
    "{{promises}}",
    "{{line}}",
    "{{spec.total}}",
    "{{bug.total}}",
  ),
  fc.constantFrom("{{input.0.n}}", "{{spec.nope}}", "{{bug.x}}", "{{what}}", "{{spec.}}"),
);
const template = fc.array(piece, { maxLength: 8 }).map((parts) => parts.join(""));

describe("fillHoles properties", () => {
  it("7.4 the result is undefined or holds no hole marker", () => {
    fc.assert(
      fc.property(
        template,
        fc.boolean(),
        fc.option(fc.integer(), { nil: undefined }),
        (t, withWitness, line) => {
          const out = fillHoles(t, {
            ...(withWitness ? { witness } : {}),
            promises: 3,
            ...(line === undefined ? {} : { line }),
          });
          if (out !== undefined) expect(out).not.toContain("{{");
        },
      ),
    );
  });

  it("7.4 a hole with no value gives undefined", () => {
    const missing = fc.constantFrom(
      "{{spec.nope}}",
      "{{bug.nope.deeper}}",
      "{{input.4}}",
      "{{line}}",
      "{{other}}",
      "{{spec}}",
    );
    fc.assert(
      fc.property(
        fc.stringMatching(/^[a-z ]{0,6}$/),
        missing,
        fc.stringMatching(/^[a-z ]{0,6}$/),
        (a, hole, b) => {
          expect(fillHoles(`${a}${hole}${b}`, { witness, promises: 3 })).toBeUndefined();
        },
      ),
    );
  });
});

// Feature: bestiary-story, Property 11: Only safe links are built
// **Validates: Requirements 7.5**
const goodAddress = fc
  .stringMatching(/^[a-z]{1,8}$/)
  .map((host) => `https://${host}.test/owner/repo`);
const badAddress = fc.oneof(
  fc.stringMatching(/^[a-z]{1,8}(\/[a-z]{1,8}){0,2}$/),
  fc.stringMatching(/^[a-z]{1,8}\.test\/x$/),
  fc.constant(""),
  fc.constant("//host.test/x"),
  fc.constant("ftp://host.test/x"),
);
const branch = fc.stringMatching(/^[a-z]{1,6}$/);
const segment = fc.stringMatching(/^[a-z.]{1,5}$/).filter((s) => s !== ".." && s !== "");
const goodPath = fc.array(segment, { minLength: 1, maxLength: 4 }).map((s) => s.join("/"));
const badPath = fc.oneof(
  fc.constant(""),
  goodPath.map((p) => `/${p}`),
  fc
    .tuple(fc.array(segment, { maxLength: 2 }), fc.array(segment, { maxLength: 2 }))
    .map(([a, b]) => [...a, "..", ...b].join("/")),
);
const goodLine = fc.oneof(fc.integer({ min: 1, max: 1_000_000 }), fc.constantFrom(1, 1_000_000));
const badLine = fc.oneof(
  fc.integer({ min: -5, max: 0 }),
  fc.integer({ min: 1_000_001, max: 1_000_010 }),
  fc.constantFrom(0, 1_000_001, 1.5, Number.NaN, Number.POSITIVE_INFINITY),
);
const goodCommit = fc.stringMatching(/^[0-9a-f]{40}$/);
const badCommit = fc.oneof(
  fc.stringMatching(/^[0-9a-f]{0,39}$/),
  fc.stringMatching(/^[0-9a-f]{41,45}$/),
  goodCommit.map((c) => `g${c.slice(1)}`),
);

describe("buildRepoLink properties", () => {
  it("7.5 a blob link has the fixed shape when every part is safe", () => {
    fc.assert(
      fc.property(
        goodAddress,
        branch,
        goodPath,
        fc.option(goodLine, { nil: undefined }),
        (address, b, path, line) => {
          const link =
            line === undefined ? { text: "t", path } : { text: "t", path, line, lineText: "x" };
          expect(buildRepoLink({ address, branch: b }, link)).toBe(
            `${address}/blob/${b}/${path}${line === undefined ? "" : `#L${line}`}`,
          );
        },
      ),
    );
  });

  it("7.5 a commit link has the fixed shape for a 40-character hex id", () => {
    fc.assert(
      fc.property(goodAddress, branch, goodCommit, (address, b, commit) => {
        expect(buildRepoLink({ address, branch: b }, { text: "t", commit })).toBe(
          `${address}/commit/${commit}`,
        );
      }),
    );
  });

  it("7.5 an address that is not absolute gives undefined", () => {
    fc.assert(
      fc.property(badAddress, branch, goodPath, goodCommit, (address, b, path, commit) => {
        expect(buildRepoLink({ address, branch: b }, { text: "t", path })).toBeUndefined();
        expect(buildRepoLink({ address, branch: b }, { text: "t", commit })).toBeUndefined();
      }),
    );
  });

  it("7.5 an empty, absolute or dot-dot path gives undefined", () => {
    fc.assert(
      fc.property(goodAddress, branch, badPath, (address, b, path) => {
        expect(buildRepoLink({ address, branch: b }, { text: "t", path })).toBeUndefined();
      }),
    );
  });

  it("7.5 a line out of range gives undefined", () => {
    fc.assert(
      fc.property(goodAddress, branch, goodPath, badLine, (address, b, path, line) => {
        expect(
          buildRepoLink({ address, branch: b }, { text: "t", path, line, lineText: "x" }),
        ).toBeUndefined();
      }),
    );
  });

  it("7.5 a commit id that is not 40 hex characters gives undefined", () => {
    fc.assert(
      fc.property(goodAddress, branch, badCommit, (address, b, commit) => {
        expect(buildRepoLink({ address, branch: b }, { text: "t", commit })).toBeUndefined();
      }),
    );
  });
});
