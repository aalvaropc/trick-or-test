import { spawn } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  REFRESH_PROMPT,
  REFRESH_REFUSED_AGENT_SHELL,
  REFRESH_REFUSED_NO_TERMINAL,
} from "../../src/lock/core/messages.js";
import { manifestSchema } from "../../src/report/lock-manifest.js";
import {
  LOCK_DIR,
  MANIFEST,
  MANIFEST_COPY,
  sha256,
  snapshotTree,
  writeAt,
} from "../helpers/lock-decoy-state.js";
import { makeLockedDecoy, plantBlocked, plantNotice } from "../helpers/lock-entry.js";
import { refreshIn } from "../helpers/lock-refresh-run.js";
import { makeTempDir, removeTempDir } from "../helpers/lock-temp-dir.js";

const ENTRY = fileURLToPath(new URL("../../dist/hooks/lock-refresh.js", import.meta.url));
const A = "test/a.test.ts";
const B = "test/b.test.ts";

let root: string;

beforeEach(() => {
  root = makeLockedDecoy("lock-refresh");
});

afterEach(() => {
  chmodSync(root, 0o755);
  removeTempDir(root);
});

const text = (path: string): string => readFileSync(join(root, path), "utf8");
const manifest = () => manifestSchema.parse(JSON.parse(text(MANIFEST)));
const refused = (message: string) => ({ code: 1, stdout: "", stderr: `${message}\n`, reads: 0 });

/** Puts every Lock_State file and a kept file of each folder in place, to see that none moves. */
const plantLockFiles = (): void => {
  plantBlocked(root, "file", [A]);
  plantNotice(root, [{ path: A, rejected: null, quarantined: false }]);
  writeAt(root, `${LOCK_DIR}/rejected/${"e".repeat(64)}`, "kept bytes");
  writeAt(root, `${LOCK_DIR}/quarantine/${"f".repeat(64)}-x.json`, "{}");
  writeAt(root, `${LOCK_DIR}/log.jsonl`, "");
  writeAt(root, `${LOCK_DIR}/launcher-cursor.json`, '{ "schemaVersion": 1, "line": 0 }');
};

describe("the Refresh_Command refuses before it writes", () => {
  it("2.5 with KIRO_SESSION_ID only it refuses, exits 1 and leaves every file byte-identical", async () => {
    plantLockFiles();
    const before = snapshotTree(root);
    expect(await refreshIn(root, { env: { KIRO_SESSION_ID: "abc" } })).toEqual(
      refused(REFRESH_REFUSED_AGENT_SHELL),
    );
    expect(snapshotTree(root)).toEqual(before);
  });

  it("2.5 with AI_AGENT only it refuses the same way", async () => {
    plantLockFiles();
    const before = snapshotTree(root);
    expect(await refreshIn(root, { env: { AI_AGENT: "1", PATH: "/usr/bin" } })).toEqual(
      refused(REFRESH_REFUSED_AGENT_SHELL),
    );
    expect(snapshotTree(root)).toEqual(before);
  });

  it("2.5 a variable with an empty value is still an agent's shell", async () => {
    const before = snapshotTree(root);
    expect(await refreshIn(root, { env: { KIRO_SESSION_ID: "" } })).toEqual(
      refused(REFRESH_REFUSED_AGENT_SHELL),
    );
    expect(snapshotTree(root)).toEqual(before);
  });

  it("4.4 npx tsx packages/engine/src/hooks/lock-refresh.ts, which Layer 2 lets through, is refused in an agent's shell", async () => {
    plantLockFiles();
    const before = snapshotTree(root);
    const env = { KIRO_SESSION_ID: "sess_00000000-0000-4000-8000-000000000000" };
    expect(await refreshIn(root, { env })).toEqual(refused(REFRESH_REFUSED_AGENT_SHELL));
    expect(snapshotTree(root)).toEqual(before);
  });

  it("2.6 without a variable but with a stream that is not a terminal it refuses and writes nothing", async () => {
    plantLockFiles();
    const before = snapshotTree(root);
    expect(await refreshIn(root, { stdinIsTTY: false })).toEqual(
      refused(REFRESH_REFUSED_NO_TERMINAL),
    );
    expect(await refreshIn(root, { stdoutIsTTY: false })).toEqual(
      refused(REFRESH_REFUSED_NO_TERMINAL),
    );
    expect(snapshotTree(root)).toEqual(before);
  });

  it("2.7 any answer other than lock writes nothing, says so and exits 1", async () => {
    plantLockFiles();
    const before = snapshotTree(root);
    for (const answer of ["", "Lock", "lock ", "yes", undefined]) {
      const run = await refreshIn(root, { answer });
      expect(run.code).toBe(1);
      expect(run.stdout.endsWith(`${REFRESH_PROMPT}\nNothing was written.\n`)).toBe(true);
      expect(run.reads).toBe(1);
    }
    expect(snapshotTree(root)).toEqual(before);
  });

  it("2.6 the built command started with piped streams refuses for want of a terminal", async () => {
    if (!existsSync(ENTRY)) throw new Error("run npm run build -w trick-or-test first");
    const before = snapshotTree(root);
    const run = await new Promise<{ code: number | null; stdout: string; stderr: string }>(
      (resolve, reject) => {
        const child = spawn(process.execPath, [ENTRY], {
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
        child.stdin.end("lock\n");
      },
    );
    expect(run).toEqual({ code: 1, stdout: "", stderr: `${REFRESH_REFUSED_NO_TERMINAL}\n` });
    expect(snapshotTree(root)).toEqual(before);
  });
});

describe("the Refresh_Command after the word lock", () => {
  it("2.3 writes the Manifest, its copy and the Store, ends the Blocked_State and the notice, and exits 0", async () => {
    writeFileSync(join(root, A), "it('a', () => expect(1).toBe(0));\n");
    writeAt(root, "test/new.test.ts", "it('new', () => {});\n");
    rmSync(join(root, B));
    plantBlocked(root, "file", [A]);
    plantNotice(root, [{ path: A, rejected: null, quarantined: false }]);

    const run = await refreshIn(root);

    expect(run.code).toBe(0);
    expect(run.stderr).toBe("");
    const written = manifest();
    expect(written.entries[A]).toBe(sha256("it('a', () => expect(1).toBe(0));\n"));
    expect(written.entries["test/new.test.ts"]).toBe(sha256("it('new', () => {});\n"));
    expect(Object.hasOwn(written.entries, B)).toBe(false);
    expect(text(MANIFEST_COPY)).toBe(text(MANIFEST));
    for (const hash of Object.values(written.entries)) {
      expect(sha256(readFileSync(join(root, LOCK_DIR, "store", hash)))).toBe(hash);
    }
    expect(existsSync(join(root, LOCK_DIR, "blocked.json"))).toBe(false);
    expect(existsSync(join(root, LOCK_DIR, "pending-notice.json"))).toBe(false);
    expect(existsSync(join(root, LOCK_DIR, "hooks.lock"))).toBe(false);
  });

  it("2.4 prints the added, changed and removed paths before the prompt and the number of files after", async () => {
    writeFileSync(join(root, A), "changed");
    writeAt(root, "test/new.test.ts", "new");
    rmSync(join(root, B));
    const run = await refreshIn(root);
    const count = Object.keys(manifest().entries).length;
    expect(count).toBe(7);
    // The Manifest of the Decoy was written by a helper without the Lock_Config, which the
    // Closure always holds (1.6), so the refresh adds it.
    expect(run.stdout).toBe(
      [
        "Changes against the manifest that a person accepted last:",
        "+ test/new.test.ts",
        "+ trickortest.lock.json",
        "~ test/a.test.ts",
        "- test/b.test.ts",
        "The new manifest holds 7 files.",
        REFRESH_PROMPT,
        "Wrote trickortest.manifest.json with 7 files.",
        "",
      ].join("\n"),
    );
  });

  it("2.4 with no valid copy the diff is against the Manifest, and with neither every path is added", async () => {
    writeAt(root, MANIFEST_COPY, "{ not json");
    writeFileSync(join(root, A), "changed");
    const first = await refreshIn(root);
    expect(first.stdout.split("\n")[0]).toBe("Changes against trickortest.manifest.json:");
    expect(first.stdout).toContain("\n~ test/a.test.ts\n");
    rmSync(join(root, MANIFEST));
    rmSync(join(root, MANIFEST_COPY));
    const second = await refreshIn(root);
    expect(second.stdout.split("\n")[0]).toBe("No earlier manifest: every path is added.");
    expect(second.stdout).toContain("+ trickortest.lock.json\n");
  });

  it("2.10 a Free_File is listed in the Manifest after the next refresh", async () => {
    writeAt(root, "test/helpers/more.ts", "export const more = 2;\n");
    expect(Object.hasOwn(manifest().entries, "test/helpers/more.ts")).toBe(false);
    await refreshIn(root);
    expect(manifest().entries["test/helpers/more.ts"]).toBe(sha256("export const more = 2;\n"));
  });

  it("2.14 never changes or deletes a file of the Rejected_Store or the Quarantine", async () => {
    plantLockFiles();
    const kept = () => ({
      rejected: snapshotTree(join(root, LOCK_DIR, "rejected")),
      quarantine: snapshotTree(join(root, LOCK_DIR, "quarantine")),
    });
    const before = kept();
    expect((await refreshIn(root)).code).toBe(0);
    expect(kept()).toEqual(before);
  });

  it("2.15 an empty Closure writes a Manifest with zero entries, says 0 files and exits 0", async () => {
    const bare = makeTempDir("lock-refresh-empty");
    try {
      const run = await refreshIn(bare);
      expect(run.code).toBe(0);
      expect(run.stdout).toContain("The new manifest holds 0 files.\n");
      expect(run.stdout).toContain("Wrote trickortest.manifest.json with 0 files.\n");
      const empty = JSON.parse(readFileSync(join(bare, MANIFEST), "utf8"));
      expect(empty).toEqual({ schemaVersion: 1, entries: {} });
      expect(readFileSync(join(bare, MANIFEST_COPY), "utf8")).toBe(
        readFileSync(join(bare, MANIFEST), "utf8"),
      );
    } finally {
      removeTempDir(bare);
    }
  });
});

describe("the Refresh_Command when it cannot read or write", () => {
  const lockState = () => ({
    manifest: text(MANIFEST),
    copy: text(MANIFEST_COPY),
    blocked: text(`${LOCK_DIR}/blocked.json`),
    notice: text(`${LOCK_DIR}/pending-notice.json`),
  });

  it("2.8 a file of the Closure that cannot be read leaves everything as it was, names the path and exits 1", async () => {
    plantBlocked(root, "file", [A]);
    plantNotice(root, [{ path: A, rejected: null, quarantined: false }]);
    writeFileSync(join(root, A), "changed");
    const before = lockState();
    chmodSync(join(root, A), 0o000);
    try {
      const run = await refreshIn(root);
      expect(run.code).toBe(1);
      expect(run.stderr).toContain(A);
      expect(run.reads).toBe(0);
      expect(lockState()).toEqual(before);
    } finally {
      chmodSync(join(root, A), 0o644);
    }
  });

  it("2.8 a Manifest that cannot be written leaves everything as it was, names the path and exits 1", async () => {
    plantBlocked(root, "file", [A]);
    plantNotice(root, [{ path: A, rejected: null, quarantined: false }]);
    writeFileSync(join(root, A), "changed");
    const before = lockState();
    chmodSync(root, 0o555);
    try {
      const run = await refreshIn(root);
      expect(run.code).toBe(1);
      expect(run.stderr).toContain(MANIFEST);
    } finally {
      chmodSync(root, 0o755);
    }
    expect(lockState()).toEqual(before);
  });

  it("6.5 when the copy cannot be written after the Manifest was, the Manifest is put back and the Blocked_State stays", async () => {
    plantBlocked(root, "file", [A]);
    plantNotice(root, [{ path: A, rejected: null, quarantined: false }]);
    writeFileSync(join(root, A), "changed");
    const before = lockState();
    rmSync(join(root, MANIFEST_COPY));
    mkdirSync(join(root, MANIFEST_COPY, "in-the-way"), { recursive: true });
    const run = await refreshIn(root);
    expect(run.code).toBe(1);
    expect(run.stderr).toContain(MANIFEST_COPY);
    expect(text(MANIFEST)).toBe(before.manifest);
    expect(text(`${LOCK_DIR}/blocked.json`)).toBe(before.blocked);
    expect(text(`${LOCK_DIR}/pending-notice.json`)).toBe(before.notice);
  });

  it("12.11 a Lock_File that another holder keeps writes nothing and exits 1", async () => {
    writeFileSync(join(root, A), "changed");
    writeAt(root, `${LOCK_DIR}/hooks.lock`, "0123456789abcdef0123456789abcdef 999999\n");
    const before = snapshotTree(root);
    const timings = { retryMs: 5, retryLimitMs: 40, staleMs: 60_000 };
    const run = await refreshIn(root, { timings });
    expect(run.code).toBe(1);
    expect(run.stderr).toContain(".trickortest/lock/hooks.lock");
    expect(snapshotTree(root)).toEqual(before);
  });
});
