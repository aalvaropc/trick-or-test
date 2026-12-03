import { describe, expect, it } from "vitest";
import {
  classifyManifestPair,
  diffAgainstManifest,
  type FileFact,
  type ManifestRead,
  manifestsAgree,
} from "../../../src/lock/core/manifest.js";
import type { Manifest } from "../../../src/report/lock-manifest.js";

const H1 = "1".repeat(64);
const H2 = "2".repeat(64);
const H3 = "3".repeat(64);

const manifest: Manifest = {
  schemaVersion: 1,
  entries: { "test/a.test.ts": H1, "test/b.test.ts": H2, "test/c.test.ts": H3 },
};

const valid = (m: Manifest): ManifestRead => ({ kind: "valid", manifest: m });
const MISSING: ManifestRead = { kind: "missing" };
const INVALID: ManifestRead = { kind: "invalid" };
const other: Manifest = { schemaVersion: 1, entries: { "test/a.test.ts": H2 } };

describe("diffAgainstManifest", () => {
  it("5.2 reports changed, missing and unlisted files", () => {
    const facts = new Map<string, FileFact>([
      ["test/a.test.ts", { kind: "file", sha256: H1 }],
      ["test/b.test.ts", { kind: "file", sha256: H3 }],
    ]);
    expect(
      diffAgainstManifest(manifest, facts, [".kiro/hooks/z.json", ".kiro/hooks/x.json"]),
    ).toEqual({
      changed: ["test/b.test.ts"],
      missing: ["test/c.test.ts"],
      unlisted: [".kiro/hooks/x.json", ".kiro/hooks/z.json"],
    });
  });

  it("5.8 a link, a directory or an unreadable file in place of a Locked_File is a change", () => {
    const facts = new Map<string, FileFact>([
      ["test/a.test.ts", { kind: "symlink", sha256: H1 }],
      ["test/b.test.ts", { kind: "directory", sha256: H2 }],
      ["test/c.test.ts", { kind: "unreadable" }],
    ]);
    expect(diffAgainstManifest(manifest, facts, []).changed).toEqual([
      "test/a.test.ts",
      "test/b.test.ts",
      "test/c.test.ts",
    ]);
  });

  it("5.17 nothing differs when every file matches", () => {
    const facts = new Map<string, FileFact>(
      Object.entries(manifest.entries).map(([path, sha256]) => [path, { kind: "file", sha256 }]),
    );
    expect(diffAgainstManifest(manifest, facts, [])).toEqual({
      changed: [],
      missing: [],
      unlisted: [],
    });
  });
});

describe("manifestsAgree", () => {
  it("2.12 two manifests agree when they list the same paths with the same hashes", () => {
    expect(manifestsAgree(manifest, { schemaVersion: 1, entries: { ...manifest.entries } })).toBe(
      true,
    );
    expect(manifestsAgree(manifest, other)).toBe(false);
    expect(manifestsAgree(manifest, { schemaVersion: 1, entries: {} })).toBe(false);
  });
});

describe("classifyManifestPair: the seven rows of the recovery table", () => {
  it("2.12 row 1: both valid and equal is normal", () => {
    expect(classifyManifestPair(valid(manifest), valid(manifest))).toEqual({
      row: 1,
      outcome: "normal",
    });
  });

  it("2.12 row 2: both valid and different blocks with the manifest cause, and the copy does not win", () => {
    expect(classifyManifestPair(valid(manifest), valid(other))).toEqual({
      row: 2,
      outcome: "block",
      cause: "manifest",
    });
  });

  it("2.12 row 3: a missing or invalid Manifest beside a valid copy blocks with the manifest cause", () => {
    for (const read of [MISSING, INVALID]) {
      expect(classifyManifestPair(read, valid(manifest))).toEqual({
        row: 3,
        outcome: "block",
        cause: "manifest",
      });
    }
  });

  it("2.12 row 4: a valid Manifest and a missing copy is a fresh clone that adopts the Manifest", () => {
    expect(classifyManifestPair(valid(manifest), MISSING)).toEqual({ row: 4, outcome: "adopt" });
  });

  it("2.12 row 5: a valid Manifest beside a copy that is present but not valid blocks, not adopted", () => {
    expect(classifyManifestPair(valid(manifest), INVALID)).toEqual({
      row: 5,
      outcome: "block",
      cause: "manifest",
    });
  });

  it("6.10 row 6: neither file exists blocks with the no-manifest cause", () => {
    expect(classifyManifestPair(MISSING, MISSING)).toEqual({
      row: 6,
      outcome: "block",
      cause: "no-manifest",
    });
  });

  it("2.12 row 7: both missing or not valid, at least one present, blocks with the no-manifest cause", () => {
    for (const [m, c] of [
      [MISSING, INVALID],
      [INVALID, MISSING],
      [INVALID, INVALID],
    ] as const) {
      expect(classifyManifestPair(m, c)).toEqual({
        row: 7,
        outcome: "block",
        cause: "no-manifest",
      });
    }
  });
});
