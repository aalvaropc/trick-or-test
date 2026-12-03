// Feature: agent-guard, Property 8: A restore never destroys content. Validates: Requirements 2.12, 2.14, 5.3, 5.5, 5.6, 5.16, 5.18, 10.11
import {
  existsSync,
  lstatSync,
  readdirSync,
  readFileSync,
  readlinkSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { compareAndRestore } from "../../../src/lock/shell/compare-and-restore.js";
import { parseLockLogLines } from "../../../src/report/lock-log.js";
import { applyChange, PROJECT, scenarioArb } from "../../helpers/lock-change-arbitraries.js";
import {
  LOCK_DIR,
  MANIFEST,
  MANIFEST_COPY,
  manifestText,
  sha256,
  snapshotTree,
  writeLockedState,
} from "../../helpers/lock-decoy-state.js";
import { makeTempDir, removeTempDir } from "../../helpers/lock-temp-dir.js";

const FAST = { retryMs: 5, retryLimitMs: 2000, staleMs: 10_000 };

/** The seven rows of the recovery table, as changes to a Manifest and a copy that agree. */
const ROWS = [1, 2, 3, 4, 5, 6, 7] as const;
type Row = (typeof ROWS)[number];

const setUpRow = (root: string, row: Row): void => {
  const manifest = join(root, MANIFEST);
  const copy = join(root, MANIFEST_COPY);
  switch (row) {
    case 1:
      return;
    case 2:
      writeFileSync(copy, manifestText({ schemaVersion: 1, entries: { "x.ts": "0".repeat(64) } }));
      return;
    case 3:
      writeFileSync(manifest, "{ not json");
      return;
    case 4:
      rmSync(copy);
      return;
    case 5:
      writeFileSync(copy, '{ "schemaVersion": 2 }');
      return;
    case 6:
      rmSync(manifest);
      rmSync(copy);
      return;
    case 7:
      writeFileSync(manifest, "[]");
      writeFileSync(copy, "{ not json");
      return;
  }
};

/** What was at a path before the run, when it differs from the Manifest. */
type Found =
  | { readonly kind: "file"; readonly bytes: Buffer }
  | { readonly kind: "link"; readonly target: string }
  | { readonly kind: "directory"; readonly inner: string }
  | { readonly kind: "missing" };

const foundAt = (path: string): Found => {
  if (!existsSync(path) && !isLink(path)) return { kind: "missing" };
  const stat = lstatSync(path);
  if (stat.isSymbolicLink()) return { kind: "link", target: readlinkSync(path) };
  if (stat.isDirectory()) {
    return { kind: "directory", inner: readFileSync(join(path, "inner.txt"), "utf8") };
  }
  return { kind: "file", bytes: readFileSync(path) };
};

const isLink = (path: string): boolean => {
  try {
    return lstatSync(path).isSymbolicLink();
  } catch {
    return false;
  }
};

const readOrUndefined = (path: string): string | undefined =>
  existsSync(path) ? readFileSync(path, "utf8") : undefined;

describe("Property 8: a restore never destroys content", () => {
  it("5.18 every overwritten, deleted or moved byte string is kept under its SHA-256 and logged, and the Manifest and its copy are never overwritten", async () => {
    await fc.assert(
      fc.asyncProperty(scenarioArb, fc.constantFrom(...ROWS), async ({ state, changes }, row) => {
        const root = makeTempDir("lock-p8");
        try {
          const manifest = writeLockedState(root, state);
          for (const change of changes) applyChange(root, change);
          setUpRow(root, row);

          const differing = new Map<string, Found>();
          for (const [key, hash] of Object.entries(manifest.entries)) {
            if (key.endsWith("#scripts.test")) continue;
            const found = foundAt(join(root, key));
            if (found.kind === "file" && sha256(found.bytes) === hash) continue;
            differing.set(key, found);
          }
          // The project is the root of the Decoy, so the package.json is logged as "package.json".
          const packageBefore = readOrUndefined(join(root, PROJECT, "package.json"));
          const valueBefore: unknown =
            packageBefore === undefined ? undefined : JSON.parse(packageBefore).scripts?.test;
          const testScriptChanged =
            packageBefore !== undefined &&
            (typeof valueBefore !== "string" ||
              sha256(valueBefore) !== manifest.entries[`${PROJECT}/package.json#scripts.test`]);
          const unlisted = changes.flatMap((c) => (c.kind === "unlisted" ? [c] : []));
          const manifestBefore = readOrUndefined(join(root, MANIFEST));
          const copyBefore = readOrUndefined(join(root, MANIFEST_COPY));
          const treeBefore = snapshotTree(root, [LOCK_DIR]);

          const result = await compareAndRestore(
            { lockRoot: root, sessionId: "s", tool: null, clock: () => "2026-11-29T22:15:30.000Z" },
            FAST,
          );
          expect(result.ok).toBe(true);

          // The Manifest is never written, and the copy only in the fresh-clone row.
          expect(readOrUndefined(join(root, MANIFEST))).toBe(manifestBefore);
          expect(readOrUndefined(join(root, MANIFEST_COPY))).toBe(
            row === 4 ? manifestBefore : copyBefore,
          );

          if (row !== 1 && row !== 4) {
            expect(snapshotTree(root, [LOCK_DIR])).toEqual(treeBefore);
            expect(existsSync(join(root, LOCK_DIR, "rejected"))).toBe(false);
            expect(existsSync(join(root, LOCK_DIR, "quarantine"))).toBe(false);
            return;
          }

          const parsed = parseLockLogLines(
            readOrUndefined(join(root, LOCK_DIR, "log.jsonl")) ?? "",
          );
          expect(parsed.ok).toBe(true);
          const restored = parsed.ok ? parsed.value.filter((l) => l.action === "restored") : [];
          const rejectedOf = (path: string): (string | null)[] =>
            restored.filter((l) => l.path === path).map((l) => l.rejected);
          const kept = (name: string): string | undefined =>
            readOrUndefined(join(root, LOCK_DIR, "rejected", name));

          for (const [path, found] of differing) {
            switch (found.kind) {
              case "missing":
                expect(rejectedOf(path)).toEqual([null]);
                break;
              case "file":
                expect(rejectedOf(path)).toEqual([sha256(found.bytes)]);
                expect(kept(sha256(found.bytes))).toBe(found.bytes.toString("utf8"));
                break;
              case "link":
                expect(rejectedOf(path)).toEqual([sha256(found.target)]);
                expect(kept(sha256(found.target))).toBe(found.target);
                break;
              case "directory": {
                const [hash] = rejectedOf(path);
                const name = `${hash}-${path.slice(path.lastIndexOf("/") + 1)}`;
                const inner = join(root, LOCK_DIR, "quarantine", name, "inner.txt");
                expect(readFileSync(inner, "utf8")).toBe(found.inner);
                break;
              }
            }
          }
          for (const { path, text } of unlisted) {
            const name = `${sha256(text)}-${path.slice(path.lastIndexOf("/") + 1)}`;
            expect(rejectedOf(path)).toEqual([sha256(text)]);
            expect(readFileSync(join(root, LOCK_DIR, "quarantine", name), "utf8")).toBe(text);
          }
          if (testScriptChanged && packageBefore !== undefined) {
            expect(rejectedOf("package.json")).toEqual([sha256(packageBefore)]);
            expect(kept(sha256(packageBefore))).toBe(packageBefore);
          }
          const quarantined = existsSync(join(root, LOCK_DIR, "quarantine"))
            ? readdirSync(join(root, LOCK_DIR, "quarantine"))
            : [];
          expect(quarantined).toHaveLength(
            unlisted.length + [...differing.values()].filter((f) => f.kind === "directory").length,
          );
        } finally {
          removeTempDir(root);
        }
      }),
    );
  });
});
