import { describe, expect, it } from "vitest";
import type { FileFact, ManifestPair } from "../../../src/lock/core/manifest.js";
import {
  firstStep,
  type RestoreStep,
  restorePlan,
  rewriteTestScript,
} from "../../../src/lock/core/restore-plan.js";
import type { Manifest } from "../../../src/report/lock-manifest.js";

const H1 = "1".repeat(64);
const H2 = "2".repeat(64);
const H3 = "3".repeat(64);
const H9 = "9".repeat(64);
const KEY = "examples/pricing/package.json#scripts.test";

const manifest: Manifest = {
  schemaVersion: 1,
  entries: { "test/a.test.ts": H1, "test/b.test.ts": H2, [KEY]: H3 },
};

const facts = (entries: Record<string, FileFact>): ReadonlyMap<string, FileFact> =>
  new Map(Object.entries(entries));
const same: Record<string, FileFact> = {
  "test/a.test.ts": { kind: "file", sha256: H1 },
  "test/b.test.ts": { kind: "file", sha256: H2 },
  [KEY]: { kind: "test-script", sha256: H3, fileSha256: H9 },
};
const ALL_VALID = new Set([H1, H2, H3]);

const plan = (
  changes: Record<string, FileFact>,
  unlisted: Record<string, FileFact> = {},
  validStore: ReadonlySet<string> = ALL_VALID,
): RestoreStep[] =>
  restorePlan({
    manifest,
    facts: facts({ ...same, ...changes }),
    unlisted: facts(unlisted),
    validStore,
  });

describe("restorePlan", () => {
  it("5.17 nothing is planned when everything matches and the Store is whole", () => {
    expect(plan({})).toEqual([]);
  });

  it("5.3 a changed file keeps its bytes in the Rejected_Store and is restored from the Store", () => {
    expect(plan({ "test/a.test.ts": { kind: "file", sha256: H9 } })).toEqual([
      { kind: "restore", path: "test/a.test.ts", hash: H1, rejected: H9, replaces: "file" },
    ]);
  });

  it("5.7 planned bytes carry the Manifest hash", () => {
    const steps = plan({
      "test/a.test.ts": { kind: "file", sha256: H9 },
      "test/b.test.ts": { kind: "file", sha256: H9 },
    });
    expect(steps.map((s) => ("hash" in s ? s.hash : undefined))).toEqual([H1, H2]);
  });

  it("5.4 a deleted file is a change with no hash, restored at its Manifest path", () => {
    expect(plan({ "test/b.test.ts": { kind: "missing" } })).toEqual([
      { kind: "restore", path: "test/b.test.ts", hash: H2, rejected: null, replaces: "nothing" },
    ]);
  });

  it("5.5 an unlisted file in the Locked_Folder is planned for the Quarantine", () => {
    expect(plan({}, { ".kiro/hooks/extra.json": { kind: "file", sha256: H9 } })).toEqual([
      {
        kind: "quarantine",
        path: ".kiro/hooks/extra.json",
        sha256: H9,
        name: `${H9}-extra.json`,
      },
    ]);
  });

  it("5.6 a scripts.test drift plans a write of that one field", () => {
    expect(plan({ [KEY]: { kind: "test-script", sha256: H1, fileSha256: H2 } })).toEqual([
      {
        kind: "write-test-script",
        path: "examples/pricing/package.json",
        key: KEY,
        hash: H3,
        rejected: H2,
      },
    ]);
  });

  it("5.6 a removed scripts.test is a drift too", () => {
    expect(plan({ [KEY]: { kind: "test-script", sha256: null, fileSha256: H2 } })[0]?.kind).toBe(
      "write-test-script",
    );
  });

  it("5.8 a file replaced by a symbolic link plans to replace the link", () => {
    expect(plan({ "test/a.test.ts": { kind: "symlink", sha256: H9 } })).toEqual([
      { kind: "restore", path: "test/a.test.ts", hash: H1, rejected: H9, replaces: "symlink" },
    ]);
  });

  it("5.8 a file replaced by a directory plans to quarantine the directory and restore the file", () => {
    expect(plan({ "test/a.test.ts": { kind: "directory", sha256: H9 } })).toEqual([
      {
        kind: "quarantine-and-restore",
        path: "test/a.test.ts",
        hash: H1,
        sha256: H9,
        name: `${H9}-a.test.ts`,
      },
    ]);
  });

  it("5.15 a Store file that is missing or damaged gives changed-not-restored, and the other files are still planned", () => {
    const steps = plan(
      {
        "test/a.test.ts": { kind: "file", sha256: H9 },
        "test/b.test.ts": { kind: "file", sha256: H9 },
      },
      {},
      new Set([H2, H3]),
    );
    expect(steps).toEqual([
      {
        kind: "changed-not-restored",
        path: "test/a.test.ts",
        reason: "the lock store has no valid copy of the manifest content",
      },
      { kind: "restore", path: "test/b.test.ts", hash: H2, rejected: H9, replaces: "file" },
    ]);
  });

  it("6.8 a Locked_File that cannot be read gives changed-not-restored", () => {
    expect(plan({ "test/a.test.ts": { kind: "unreadable" } })).toEqual([
      { kind: "changed-not-restored", path: "test/a.test.ts", reason: "the file cannot be read" },
    ]);
  });

  it("5.9 a Locked_File equal to the Manifest whose Store file is missing or damaged plans a Store write", () => {
    expect(plan({}, {}, new Set([H2]))).toEqual([
      { kind: "store-write", path: KEY, hash: H3 },
      { kind: "store-write", path: "test/a.test.ts", hash: H1 },
    ]);
  });

  it("5.2 the steps come in ascending path order", () => {
    const steps = plan(
      { "test/b.test.ts": { kind: "missing" }, "test/a.test.ts": { kind: "missing" } },
      { ".kiro/hooks/x.json": { kind: "file", sha256: H9 } },
    );
    expect(steps.map((s) => s.path)).toEqual([
      ".kiro/hooks/x.json",
      "test/a.test.ts",
      "test/b.test.ts",
    ]);
  });
});

describe("rewriteTestScript", () => {
  it("5.6 writes back scripts.test only and keeps every other field", () => {
    const found = `{\n  "name": "pricing",\n  "scripts": {\n    "test": "echo ok",\n    "lint": "biome"\n  },\n  "private": true\n}\n`;
    const rewritten = rewriteTestScript(found, "vitest run");
    expect(JSON.parse(rewritten ?? "")).toEqual({
      name: "pricing",
      scripts: { test: "vitest run", lint: "biome" },
      private: true,
    });
    expect(rewritten).toBe(found.replace('"echo ok"', '"vitest run"'));
  });

  it("5.6 puts back a scripts.test that was removed", () => {
    expect(JSON.parse(rewriteTestScript('{"name":"x"}', "vitest") ?? "")).toEqual({
      name: "x",
      scripts: { test: "vitest" },
    });
  });

  it("5.15 a package.json that is not a JSON object cannot be rewritten", () => {
    expect(rewriteTestScript("{ broken", "vitest")).toBeUndefined();
    expect(rewriteTestScript("[1]", "vitest")).toBeUndefined();
  });
});

describe("firstStep: the first step of Compare_And_Restore", () => {
  const normal: ManifestPair = { row: 1, outcome: "normal" };
  const adopt: ManifestPair = { row: 4, outcome: "adopt" };
  const blocked = (row: 2 | 3 | 5): ManifestPair => ({ row, outcome: "block", cause: "manifest" });
  const empty = (row: 6 | 7): ManifestPair => ({ row, outcome: "block", cause: "no-manifest" });

  it("2.12 row 1 goes on to the comparison and adopts nothing", () => {
    expect(firstStep(normal, undefined)).toEqual({ kind: "proceed", adopt: false });
  });

  it("2.12 row 4 writes the copy from the Manifest, logs manifest-adopted, records the adoption, and goes on", () => {
    expect(firstStep(adopt, undefined)).toEqual({ kind: "proceed", adopt: true });
  });

  it.each([2, 3, 5] as const)(
    "5.16 row %i stops after the first step with the manifest cause",
    (row) => {
      expect(firstStep(blocked(row), undefined)).toEqual({
        kind: "stop",
        cause: "manifest",
        logChangedNotRestored: true,
      });
    },
  );

  it.each([6, 7] as const)("6.10 row %i stops with the no-manifest cause", (row) => {
    expect(firstStep(empty(row), undefined)).toEqual({
      kind: "stop",
      cause: "no-manifest",
      logChangedNotRestored: true,
    });
  });

  it("5.16 no further changed-not-restored line while the same cause lasts", () => {
    const previous = {
      schemaVersion: 1,
      cause: "manifest",
      paths: [],
      stopDelivered: true,
    } as const;
    expect(firstStep(blocked(2), previous)).toEqual({
      kind: "stop",
      cause: "manifest",
      logChangedNotRestored: false,
    });
  });

  it("5.16 a new cause logs one line again", () => {
    const fileCause = {
      schemaVersion: 1,
      cause: "file",
      paths: ["x"],
      stopDelivered: false,
    } as const;
    const noManifest = {
      schemaVersion: 1,
      cause: "no-manifest",
      paths: [],
      stopDelivered: false,
    } as const;
    expect(firstStep(blocked(3), fileCause)).toMatchObject({ logChangedNotRestored: true });
    expect(firstStep(blocked(5), noManifest)).toMatchObject({ logChangedNotRestored: true });
  });
});
