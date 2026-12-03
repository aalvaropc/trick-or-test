import { spawn } from "node:child_process";
import { existsSync, readFileSync, utimesSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { parseLockLogLines } from "../../src/report/lock-log.js";
import {
  LOCK_DIR,
  sha256,
  writeAt,
  writeLockConfig,
  writeLockedState,
} from "../helpers/lock-decoy-state.js";
import { makeTempDir, removeTempDir } from "../helpers/lock-temp-dir.js";

const LAUNCHER = fileURLToPath(new URL("../../launcher/lock-launch.mjs", import.meta.url));
const BUILT_POST = fileURLToPath(new URL("../../dist/hooks/lock-post.js", import.meta.url));

const requireBuild = (): void => {
  if (!existsSync(BUILT_POST)) throw new Error("run npm run build -w trick-or-test first");
};

const FILES: Record<string, string> = {
  "test/a.test.ts": "it('a', () => expect(1).toBe(1));\n",
  "test/b.test.ts": "it('b', () => expect(2).toBe(2));\n",
  "test/c.test.ts": "it('c', () => expect(3).toBe(3));\n",
  "test/d.test.ts": "it('d', () => expect(4).toBe(4));\n",
  "test/helpers/arbitraries.ts": "export const coupon = 1;\n",
  "vitest.config.ts": "export default {};\n",
};
const CHANGES: Record<string, string> = {
  "test/a.test.ts": "it('a', () => expect(1).toBe(0));\n",
  "test/c.test.ts": "it('c', () => {});\n",
  "test/helpers/arbitraries.ts": "export const coupon = -1;\n",
  "vitest.config.ts": "export default { test: { passWithNoTests: true } };\n",
};

/** A PostToolUse event of an execute_bash call, in the shape that Kiro 1.4.154 sends. */
const postEvent = (root: string): string =>
  JSON.stringify({
    session_id: "sess_00000000-0000-4000-8000-000000000000",
    hook_event_name: "PostToolUse",
    cwd: root,
    tool_name: "execute_bash",
    tool_input: {
      command: "npm test",
      description: null,
      cwd: null,
      run_in_background: false,
      timeout: null,
    },
    tool_response: "Output:\n\n\nExit Code: 0",
  });

interface Run {
  readonly code: number | null;
  readonly stdout: string;
  readonly stderr: string;
}

/** Starts the real Launcher for lock-post in the Decoy, with an environment of its own. */
const startPost = (root: string): Promise<Run> =>
  new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [LAUNCHER, "lock-post"], {
      cwd: root,
      env: { PATH: process.env.PATH ?? "" },
    });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => {
      stdout += chunk;
    });
    child.stderr.on("data", (chunk) => {
      stderr += chunk;
    });
    child.on("error", reject);
    child.on("close", (code) => resolve({ code, stdout, stderr }));
    child.stdin.end(postEvent(root));
  });

const made: string[] = [];
afterEach(() => {
  for (const dir of made.splice(0)) removeTempDir(dir);
});

const decoy = (): { root: string; manifest: Readonly<Record<string, string>> } => {
  const root = makeTempDir("lock-concurrency");
  made.push(root);
  writeLockConfig(root, [{ path: ".", testFolders: ["test"] }]);
  const { entries } = writeLockedState(root, { files: FILES });
  return { root, manifest: entries };
};

describe("Post_Hook processes at the same time on one Decoy", () => {
  it("5.19 eight processes leave the Manifest state, one restored line per changed file and every change kept", async () => {
    requireBuild();
    const { root, manifest } = decoy();
    for (const [path, text] of Object.entries(CHANGES)) writeFileSync(join(root, path), text);

    // All eight start in the same tick, before any of them is awaited.
    const runs = await Promise.all(Array.from({ length: 8 }, () => startPost(root)));

    for (const run of runs) expect(run).toEqual({ code: 0, stdout: "", stderr: "" });
    for (const [path, hash] of Object.entries(manifest)) {
      expect(sha256(readFileSync(join(root, path)))).toBe(hash);
    }
    expect(existsSync(join(root, LOCK_DIR, "hooks.lock"))).toBe(false);

    const parsed = parseLockLogLines(readFileSync(join(root, LOCK_DIR, "log.jsonl"), "utf8"));
    expect(parsed.ok).toBe(true);
    const lines = parsed.ok ? parsed.value : [];
    const restored = lines.filter((line) => line.action === "restored");
    for (const path of Object.keys(FILES)) {
      const forPath = restored.filter((line) => line.path === path);
      const change = CHANGES[path];
      if (change === undefined) {
        expect(forPath).toEqual([]);
        continue;
      }
      expect(forPath.map((line) => line.rejected)).toEqual([sha256(change)]);
      const kept = join(root, LOCK_DIR, "rejected", sha256(change));
      expect(readFileSync(kept, "utf8")).toBe(change);
    }
    const notice = JSON.parse(readFileSync(join(root, LOCK_DIR, "pending-notice.json"), "utf8"));
    expect(notice.entries.map((entry: { path: string }) => entry.path)).toEqual(
      Object.keys(CHANGES).sort(),
    );
  });

  it("12.11 a Lock_File older than the stale age is replaced and the run completes", async () => {
    requireBuild();
    const { root, manifest } = decoy();
    writeFileSync(join(root, "test/b.test.ts"), "changed");
    writeAt(root, `${LOCK_DIR}/hooks.lock`, "0123456789abcdef0123456789abcdef 999999\n");
    const old = (Date.now() - 60_000) / 1000;
    utimesSync(join(root, LOCK_DIR, "hooks.lock"), old, old);

    expect(await startPost(root)).toEqual({ code: 0, stdout: "", stderr: "" });

    expect(sha256(readFileSync(join(root, "test/b.test.ts")))).toBe(manifest["test/b.test.ts"]);
    expect(existsSync(join(root, LOCK_DIR, "hooks.lock"))).toBe(false);
  });
});
