import { describe, expect, it } from "vitest";
import { planRefresh } from "../../../src/lock/core/refresh-plan.js";
import type { Manifest } from "../../../src/report/lock-manifest.js";

const H1 = "1".repeat(64);
const H2 = "2".repeat(64);
const H3 = "3".repeat(64);

const manifestOf = (entries: Record<string, string>): Manifest => ({ schemaVersion: 1, entries });

describe("planRefresh", () => {
  it("2.4 the new Manifest has sorted keys, with the added, changed and removed paths against the copy", () => {
    const plan = planRefresh({
      hashes: new Map([
        ["test/c.test.ts", H3],
        ["test/a.test.ts", H2],
        ["test/b.test.ts", H2],
      ]),
      copy: manifestOf({ "test/a.test.ts": H1, "test/b.test.ts": H2, "test/old.test.ts": H1 }),
      manifest: manifestOf({ "test/z.test.ts": H1 }),
    });
    expect(Object.keys(plan.manifest.entries)).toEqual([
      "test/a.test.ts",
      "test/b.test.ts",
      "test/c.test.ts",
    ]);
    expect(plan.manifest).toEqual(
      manifestOf({ "test/a.test.ts": H2, "test/b.test.ts": H2, "test/c.test.ts": H3 }),
    );
    expect(plan.added).toEqual(["test/c.test.ts"]);
    expect(plan.changed).toEqual(["test/a.test.ts"]);
    expect(plan.removed).toEqual(["test/old.test.ts"]);
  });

  it("2.4 without a valid copy the diff is against the Manifest", () => {
    const plan = planRefresh({
      hashes: new Map([["test/a.test.ts", H1]]),
      copy: undefined,
      manifest: manifestOf({ "test/a.test.ts": H2, "test/b.test.ts": H1 }),
    });
    expect(plan).toMatchObject({
      added: [],
      changed: ["test/a.test.ts"],
      removed: ["test/b.test.ts"],
    });
  });

  it("2.4 without a valid copy or Manifest every path is added", () => {
    const plan = planRefresh({
      hashes: new Map([
        ["b", H1],
        ["a", H2],
      ]),
      copy: undefined,
      manifest: undefined,
    });
    expect(plan).toMatchObject({ added: ["a", "b"], changed: [], removed: [] });
  });

  it("2.15 an empty Closure gives a Manifest with zero entries and the current schema version", () => {
    expect(planRefresh({ hashes: new Map(), copy: undefined, manifest: undefined })).toEqual({
      manifest: { schemaVersion: 1, entries: {} },
      added: [],
      changed: [],
      removed: [],
    });
  });
});
