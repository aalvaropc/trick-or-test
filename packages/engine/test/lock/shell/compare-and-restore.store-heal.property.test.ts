// Feature: agent-guard, Property 9: A fresh clone heals its Store. Validates: Requirements 2.9, 5.9, 5.17, 13.12
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { compareAndRestore } from "../../../src/lock/shell/compare-and-restore.js";
import { lockedStateArb } from "../../helpers/lock-change-arbitraries.js";
import {
  LOCK_DIR,
  sha256,
  snapshotTree,
  writeLockedState,
} from "../../helpers/lock-decoy-state.js";
import { makeTempDir, removeTempDir } from "../../helpers/lock-temp-dir.js";

const FAST = { retryMs: 5, retryLimitMs: 2000, staleMs: 10_000 };

/** The ways a Store can be damaged: gone, a file gone, a file of other bytes, a file cut short. */
type Damage =
  | { readonly kind: "no-store" }
  | { readonly kind: "remove"; readonly pick: number }
  | { readonly kind: "other-bytes"; readonly pick: number }
  | { readonly kind: "truncate"; readonly pick: number };

const damageArb: fc.Arbitrary<Damage> = fc.oneof(
  fc.constant<Damage>({ kind: "no-store" }),
  fc.nat().map((pick): Damage => ({ kind: "remove", pick })),
  fc.nat().map((pick): Damage => ({ kind: "other-bytes", pick })),
  fc.nat().map((pick): Damage => ({ kind: "truncate", pick })),
);

const damage = (root: string, hashes: readonly string[], d: Damage): void => {
  const store = join(root, LOCK_DIR, "store");
  if (d.kind === "no-store") {
    rmSync(store, { recursive: true });
    return;
  }
  const hash = hashes[d.pick % hashes.length] as string;
  const file = join(store, hash);
  const bytes = readFileSync(file);
  if (d.kind === "remove") rmSync(file);
  else if (d.kind === "other-bytes") writeFileSync(file, `not the content of ${hash}`);
  else writeFileSync(file, bytes.subarray(0, Math.floor(bytes.length / 2)));
};

describe("Property 9: a fresh clone heals its Store", () => {
  it("5.9 one run leaves a Store file that hashes to its name for every Manifest hash, with no log line, no notice and no Locked_File changed", async () => {
    await fc.assert(
      fc.asyncProperty(lockedStateArb, damageArb, async (state, d) => {
        const root = makeTempDir("lock-p9");
        try {
          const manifest = writeLockedState(root, state);
          const hashes = [...new Set(Object.values(manifest.entries))].sort();
          damage(root, hashes, d);
          const treeBefore = snapshotTree(root, [LOCK_DIR]);

          const result = await compareAndRestore(
            { lockRoot: root, sessionId: "s", tool: null, clock: () => "2026-11-29T22:15:30.000Z" },
            FAST,
          );
          expect(result.ok).toBe(true);

          for (const hash of hashes) {
            const file = join(root, LOCK_DIR, "store", hash);
            expect(existsSync(file)).toBe(true);
            expect(sha256(readFileSync(file))).toBe(hash);
          }
          const log = join(root, LOCK_DIR, "log.jsonl");
          expect(existsSync(log) ? readFileSync(log, "utf8") : "").toBe("");
          expect(existsSync(join(root, LOCK_DIR, "pending-notice.json"))).toBe(false);
          expect(existsSync(join(root, LOCK_DIR, "blocked.json"))).toBe(false);
          expect(snapshotTree(root, [LOCK_DIR])).toEqual(treeBefore);
        } finally {
          removeTempDir(root);
        }
      }),
    );
  });
});
