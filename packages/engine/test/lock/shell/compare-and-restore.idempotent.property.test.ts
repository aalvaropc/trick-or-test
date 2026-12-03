// Feature: agent-guard, Property 7: Restore is idempotent and converges to the Manifest. Validates: Requirements 5.3, 5.5, 5.6, 5.7, 5.8, 5.14
import { existsSync, lstatSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { compareAndRestore } from "../../../src/lock/shell/compare-and-restore.js";
import { applyChange, PROJECT, scenarioArb } from "../../helpers/lock-change-arbitraries.js";
import { sha256, snapshotTree, writeLockedState } from "../../helpers/lock-decoy-state.js";
import { makeTempDir, removeTempDir } from "../../helpers/lock-temp-dir.js";

const FAST = { retryMs: 5, retryLimitMs: 2000, staleMs: 10_000 };
const TIME = "2026-11-29T22:15:30.000Z";

const run = async (root: string): Promise<void> => {
  const result = await compareAndRestore(
    { lockRoot: root, sessionId: "s", tool: "execute_bash", clock: () => TIME },
    FAST,
  );
  expect(result.ok).toBe(true);
};

const filesUnder = (root: string, dir: string): string[] => {
  if (!existsSync(join(root, dir))) return [];
  return readdirSync(join(root, dir), { recursive: true, withFileTypes: true })
    .filter((entry) => !entry.isDirectory())
    .map((entry) => `${entry.parentPath.slice(root.length + 1)}/${entry.name}`)
    .sort();
};

describe("Property 7: restore is idempotent and converges to the Manifest", () => {
  it("5.14 two runs leave the same state as one, and that state equals the Manifest", async () => {
    await fc.assert(
      fc.asyncProperty(scenarioArb, async ({ state, changes }) => {
        const root = makeTempDir("lock-p7");
        try {
          const manifest = writeLockedState(root, state);
          for (const change of changes) applyChange(root, change);

          await run(root);
          const once = snapshotTree(root);
          await run(root);
          expect(snapshotTree(root)).toEqual(once);

          for (const [key, hash] of Object.entries(manifest.entries)) {
            if (key.endsWith("#scripts.test")) {
              const pkg = JSON.parse(readFileSync(join(root, PROJECT, "package.json"), "utf8"));
              expect(sha256(pkg.scripts.test)).toBe(hash);
              continue;
            }
            expect(lstatSync(join(root, key)).isFile()).toBe(true);
            expect(sha256(readFileSync(join(root, key)))).toBe(hash);
          }
          const listedHooks = Object.keys(manifest.entries).filter((key) =>
            key.startsWith(".kiro/hooks/"),
          );
          expect(filesUnder(root, ".kiro/hooks")).toEqual(listedHooks.sort());
          expect(existsSync(join(root, ".trickortest/lock/blocked.json"))).toBe(false);
        } finally {
          removeTempDir(root);
        }
      }),
    );
  });
});
