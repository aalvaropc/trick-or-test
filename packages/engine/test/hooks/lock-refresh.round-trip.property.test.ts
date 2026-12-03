// Feature: agent-guard, Property 5: Refresh writes a Manifest that the Store backs. Validates: Requirements 2.3, 2.13
import { readFileSync } from "node:fs";
import { join } from "node:path";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { manifestSchema } from "../../src/report/lock-manifest.js";
import { lockedStateArb, PROJECT } from "../helpers/lock-change-arbitraries.js";
import {
  LOCK_DIR,
  MANIFEST,
  packageJsonText,
  sha256,
  writeAt,
  writeLockConfig,
} from "../helpers/lock-decoy-state.js";
import { refreshIn } from "../helpers/lock-refresh-run.js";
import { makeTempDir, removeTempDir } from "../helpers/lock-temp-dir.js";

describe("Property 5: refresh writes a Manifest that the Store backs", () => {
  it("2.13 every hash of the written Manifest is the SHA-256 of the Store file under it, and the entries are the Closure", async () => {
    await fc.assert(
      fc.asyncProperty(lockedStateArb, async (state) => {
        const root = makeTempDir("lock-p5");
        try {
          writeLockConfig(root, [{ path: PROJECT, testFolders: ["test"] }]);
          for (const [path, text] of Object.entries(state.files)) writeAt(root, path, text);
          const script = state.testScripts?.[PROJECT];
          writeAt(root, "package.json", packageJsonText(script));

          const run = await refreshIn(root);
          expect(run.code).toBe(0);

          const manifest = manifestSchema.parse(
            JSON.parse(readFileSync(join(root, MANIFEST), "utf8")),
          );
          const expected = [
            ...Object.keys(state.files),
            "trickortest.lock.json",
            ...(script === undefined ? [] : [`${PROJECT}/package.json#scripts.test`]),
          ].sort();
          expect(Object.keys(manifest.entries)).toEqual(expected);
          for (const [path, hash] of Object.entries(manifest.entries)) {
            expect(sha256(readFileSync(join(root, LOCK_DIR, "store", hash)))).toBe(hash);
            if (path in state.files) expect(hash).toBe(sha256(state.files[path] ?? ""));
          }
          if (script !== undefined) {
            expect(manifest.entries[`${PROJECT}/package.json#scripts.test`]).toBe(sha256(script));
          }
        } finally {
          removeTempDir(root);
        }
      }),
    );
  });
});
