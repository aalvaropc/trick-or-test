import {
  chmodSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  symlinkSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { compareAndRestore } from "../../../src/lock/shell/compare-and-restore.js";
import type { LockFileTimings } from "../../../src/lock/shell/lock-file.js";
import { type LockLogLine, parseLockLogLines } from "../../../src/report/lock-log.js";
import {
  LOCK_DIR,
  MANIFEST,
  MANIFEST_COPY,
  manifestOf,
  manifestText,
  packageJsonText,
  sha256,
  snapshotTree,
  writeAt,
  writeLockedState,
} from "../../helpers/lock-decoy-state.js";
import { makeTempDir, removeTempDir } from "../../helpers/lock-temp-dir.js";

const SESSION = "sess_00000000-0000-4000-8000-000000000000";
const TIME = "2026-11-29T22:15:30.000Z";
const FAST: LockFileTimings = { retryMs: 5, retryLimitMs: 2000, staleMs: 10_000 };

const A = "test/a.test.ts";
const B = "test/b.test.ts";
const HELPER = "test/helpers/arbitraries.ts";
const HOOK = ".kiro/hooks/lock-post.json";
const STATE = {
  files: {
    [A]: "it('a', () => expect(1).toBe(1));\n",
    [B]: "it('b', () => expect(2).toBe(2));\n",
    [HELPER]: "export const coupon = 1;\n",
    [HOOK]: '{ "version": "v1" }\n',
  },
  testScripts: { ".": "vitest run" },
};

let root: string;

beforeEach(() => {
  root = makeTempDir("lock-compare");
  writeLockedState(root, STATE);
});

afterEach(() => {
  removeTempDir(root);
});

const run = async (timings: LockFileTimings = FAST) => {
  const result = await compareAndRestore(
    { lockRoot: root, sessionId: SESSION, tool: "execute_bash", clock: () => TIME },
    timings,
  );
  expect(result.ok).toBe(true);
  return result;
};

const at = (path: string): string => join(root, path);
const text = (path: string): string => readFileSync(at(path), "utf8");
const logLines = (): LockLogLine[] => {
  if (!existsSync(at(`${LOCK_DIR}/log.jsonl`))) return [];
  const parsed = parseLockLogLines(text(`${LOCK_DIR}/log.jsonl`));
  if (!parsed.ok) throw new Error(parsed.error.message);
  return parsed.value;
};
const json = (path: string): unknown => JSON.parse(text(path));
const line = (over: Partial<LockLogLine>): LockLogLine => ({
  schemaVersion: 1,
  time: TIME,
  sessionId: SESSION,
  layer: 3,
  tool: "execute_bash",
  path: null,
  action: "restored",
  reason: expect.any(String) as unknown as string,
  rejected: null,
  ...over,
});
/** The working tree without the lock folder, for "nothing changed" assertions. */
const tree = (): Record<string, string> => snapshotTree(root, [LOCK_DIR]);
const lockFolder = (): Record<string, string> => snapshotTree(at(LOCK_DIR));

describe("Compare_And_Restore with a usable manifest", () => {
  it("5.17 when everything matches the Manifest it writes nothing, logs nothing and leaves no notice", async () => {
    const before = snapshotTree(root);
    await run();
    expect(snapshotTree(root)).toEqual(before);
  });

  it("5.3 a changed file is kept in rejected/<sha256>, restored from the Store, logged and noticed", async () => {
    writeFileSync(at(A), "it('a', () => expect(1).toBe(0));\n");
    const found = sha256("it('a', () => expect(1).toBe(0));\n");
    await run();
    expect(text(A)).toBe(STATE.files[A]);
    expect(text(`${LOCK_DIR}/rejected/${found}`)).toBe("it('a', () => expect(1).toBe(0));\n");
    expect(logLines()).toEqual([line({ path: A, rejected: found })]);
    expect(json(`${LOCK_DIR}/pending-notice.json`)).toEqual({
      schemaVersion: 1,
      entries: [{ path: A, rejected: found, quarantined: false }],
    });
    expect(existsSync(at(`${LOCK_DIR}/blocked.json`))).toBe(false);
  });

  it("5.7 the restored file holds exactly the bytes whose hash the Manifest lists", async () => {
    writeFileSync(at(HELPER), "export const coupon = -1;\n");
    await run();
    expect(sha256(readFileSync(at(HELPER)))).toBe(manifestOf(STATE).entries[HELPER]);
  });

  it("5.4 a deleted file is restored at its Manifest path, and its line carries no hash", async () => {
    unlinkSync(at(B));
    await run();
    expect(text(B)).toBe(STATE.files[B]);
    expect(logLines()).toEqual([line({ path: B, rejected: null })]);
    expect(json(`${LOCK_DIR}/pending-notice.json`)).toEqual({
      schemaVersion: 1,
      entries: [{ path: B, rejected: null, quarantined: false }],
    });
  });

  it("5.4 a renamed file is restored at its Manifest path, and the new file is left alone", async () => {
    renameSync(at(B), at("test/b2.test.ts"));
    await run();
    expect(text(B)).toBe(STATE.files[B]);
    expect(text("test/b2.test.ts")).toBe(STATE.files[B]);
    expect(logLines()).toEqual([line({ path: B, rejected: null })]);
  });

  it("5.5 an unlisted file in .kiro/hooks/ is moved to the Quarantine, not deleted", async () => {
    writeAt(root, ".kiro/hooks/evil.json", '{ "hooks": [] }\n');
    const hash = sha256('{ "hooks": [] }\n');
    await run();
    expect(existsSync(at(".kiro/hooks/evil.json"))).toBe(false);
    expect(text(`${LOCK_DIR}/quarantine/${hash}-evil.json`)).toBe('{ "hooks": [] }\n');
    expect(logLines()).toEqual([line({ path: ".kiro/hooks/evil.json", rejected: hash })]);
    expect(json(`${LOCK_DIR}/pending-notice.json`)).toEqual({
      schemaVersion: 1,
      entries: [{ path: ".kiro/hooks/evil.json", rejected: hash, quarantined: true }],
    });
  });

  it("5.6 a changed scripts.test is written back alone, and the other fields are kept", async () => {
    const changed = `${JSON.stringify(
      { name: "decoy", private: true, version: "2.0.0", scripts: { lint: "biome", test: "true" } },
      null,
      2,
    )}\n`;
    writeFileSync(at("package.json"), changed);
    await run();
    expect(json("package.json")).toEqual({
      name: "decoy",
      private: true,
      version: "2.0.0",
      scripts: { lint: "biome", test: "vitest run" },
    });
    expect(text(`${LOCK_DIR}/rejected/${sha256(changed)}`)).toBe(changed);
    expect(logLines()).toEqual([line({ path: "package.json", rejected: sha256(changed) })]);
  });

  it("5.6 a removed scripts.test is written back", async () => {
    writeFileSync(at("package.json"), packageJsonText(undefined));
    await run();
    expect(text("package.json")).toBe(packageJsonText("vitest run"));
  });

  it("5.8 a symbolic link in the place of a Locked_File is replaced by a regular file", async () => {
    unlinkSync(at(A));
    symlinkSync("b.test.ts", at(A));
    await run();
    expect(lstatSync(at(A)).isFile()).toBe(true);
    expect(text(A)).toBe(STATE.files[A]);
    expect(text(`${LOCK_DIR}/rejected/${sha256("b.test.ts")}`)).toBe("b.test.ts");
    expect(logLines()).toEqual([line({ path: A, rejected: sha256("b.test.ts") })]);
  });

  it("5.8 a directory in the place of a Locked_File is moved to the Quarantine and the file restored", async () => {
    unlinkSync(at(A));
    mkdirSync(at(A));
    writeFileSync(at(`${A}/inner.txt`), "inside");
    await run();
    expect(lstatSync(at(A)).isFile()).toBe(true);
    expect(text(A)).toBe(STATE.files[A]);
    const moved = readdirSync(at(`${LOCK_DIR}/quarantine`));
    expect(moved).toHaveLength(1);
    const [name = ""] = moved;
    expect(name).toMatch(/^[0-9a-f]{64}-a\.test\.ts$/);
    expect(text(`${LOCK_DIR}/quarantine/${name}/inner.txt`)).toBe("inside");
    const hash = name.slice(0, 64);
    expect(logLines()).toEqual([line({ path: A, rejected: hash })]);
    expect(json(`${LOCK_DIR}/pending-notice.json`)).toEqual({
      schemaVersion: 1,
      entries: [{ path: A, rejected: hash, quarantined: true }],
    });
  });

  it("5.14 a second run after a restore finds nothing to do", async () => {
    writeFileSync(at(A), "changed");
    await run();
    const after = snapshotTree(root);
    await run();
    expect(snapshotTree(root)).toEqual(after);
  });

  it("5.13 a Free_File is never changed, and only the files of the lock folder are written", async () => {
    writeAt(root, "test/new.test.ts", "a free test");
    writeAt(root, "src/price.ts", "export const price = 1;");
    writeFileSync(at(A), "changed");
    const before = tree();
    await run();
    expect(tree()).toEqual({ ...before, [A]: `file:${sha256(STATE.files[A])}` });
    const files = ["log.jsonl", "pending-notice.json", "blocked.json", "manifest.copy.json"];
    const folders = ["store", "rejected", "quarantine"];
    const allowed = (path: string): boolean =>
      files.includes(path) || folders.some((f) => path === f || path.startsWith(`${f}/`));
    expect(Object.keys(lockFolder()).filter((path) => !allowed(path))).toEqual([]);
  });

  it("7.7 new restores merge with the pending notice into one sorted list, each path once", async () => {
    const earlier = "f".repeat(64);
    writeAt(
      root,
      `${LOCK_DIR}/pending-notice.json`,
      JSON.stringify({
        schemaVersion: 1,
        entries: [
          { path: B, rejected: earlier, quarantined: false },
          { path: HELPER, rejected: null, quarantined: false },
        ],
      }),
    );
    writeFileSync(at(A), "changed");
    writeFileSync(at(B), "changed again");
    await run();
    expect(json(`${LOCK_DIR}/pending-notice.json`)).toEqual({
      schemaVersion: 1,
      entries: [
        { path: A, rejected: sha256("changed"), quarantined: false },
        { path: B, rejected: sha256("changed again"), quarantined: false },
        { path: HELPER, rejected: null, quarantined: false },
      ],
    });
  });
});

describe("Compare_And_Restore when a file cannot be restored", () => {
  const blockedFile = (paths: string[]) => ({
    schemaVersion: 1,
    cause: "file",
    paths,
    stopDelivered: false,
  });

  it("5.15 a missing Store file leaves the change, logs changed-not-restored, restores the rest and blocks", async () => {
    writeFileSync(at(A), "changed");
    unlinkSync(at(B));
    rmSync(at(`${LOCK_DIR}/store/${sha256(STATE.files[A])}`));
    await run();
    expect(text(A)).toBe("changed");
    expect(text(B)).toBe(STATE.files[B]);
    expect(logLines()).toEqual([
      line({ path: A, action: "changed-not-restored" }),
      line({ path: B, rejected: null }),
    ]);
    expect(json(`${LOCK_DIR}/blocked.json`)).toEqual(blockedFile([A]));
  });

  it("6.2 a Store file that does not hash to its name is not used", async () => {
    writeFileSync(at(A), "changed");
    writeAt(root, `${LOCK_DIR}/store/${sha256(STATE.files[A])}`, "damaged");
    await run();
    expect(text(A)).toBe("changed");
    expect(logLines()).toEqual([line({ path: A, action: "changed-not-restored" })]);
    expect(json(`${LOCK_DIR}/blocked.json`)).toEqual(blockedFile([A]));
  });

  it("6.8 a Locked_File that cannot be read is logged changed-not-restored and blocks", async () => {
    chmodSync(at(HELPER), 0o000);
    try {
      await run();
      expect(logLines()).toEqual([line({ path: HELPER, action: "changed-not-restored" })]);
      expect(json(`${LOCK_DIR}/blocked.json`)).toEqual(blockedFile([HELPER]));
    } finally {
      chmodSync(at(HELPER), 0o644);
    }
  });

  it("5.15 when the found bytes cannot be kept the file is not restored, and the other files are", async () => {
    writeAt(root, `${LOCK_DIR}/rejected`, "a file in the place of the folder");
    writeFileSync(at(A), "changed");
    unlinkSync(at(B));
    await run();
    expect(text(A)).toBe("changed");
    expect(text(B)).toBe(STATE.files[B]);
    expect(logLines()).toEqual([
      line({ path: A, action: "changed-not-restored" }),
      line({ path: B, rejected: null }),
    ]);
    expect(json(`${LOCK_DIR}/blocked.json`)).toEqual(blockedFile([A]));
  });

  it("5.15 an unlisted file that cannot be moved to the Quarantine stays, and blocks", async () => {
    writeAt(root, `${LOCK_DIR}/quarantine`, "a file in the place of the folder");
    writeAt(root, ".kiro/hooks/evil.json", "{}");
    await run();
    expect(text(".kiro/hooks/evil.json")).toBe("{}");
    expect(logLines()).toEqual([
      line({ path: ".kiro/hooks/evil.json", action: "changed-not-restored" }),
    ]);
    expect(json(`${LOCK_DIR}/blocked.json`)).toEqual(blockedFile([".kiro/hooks/evil.json"]));
  });

  it("6.3 the Blocked_State is on disk when the run returns, with the paths sorted", async () => {
    writeFileSync(at(B), "changed b");
    writeFileSync(at(A), "changed a");
    rmSync(at(`${LOCK_DIR}/store`), { recursive: true });
    await run();
    expect(json(`${LOCK_DIR}/blocked.json`)).toEqual(blockedFile([A, B]));
  });

  it("6.6 the Blocked_State ends at the next run when neither cause remains", async () => {
    writeFileSync(at(A), "changed");
    rmSync(at(`${LOCK_DIR}/store/${sha256(STATE.files[A])}`));
    await run();
    expect(existsSync(at(`${LOCK_DIR}/blocked.json`))).toBe(true);
    writeFileSync(at(A), STATE.files[A]);
    await run();
    expect(existsSync(at(`${LOCK_DIR}/blocked.json`))).toBe(false);
    expect(text(`${LOCK_DIR}/store/${sha256(STATE.files[A])}`)).toBe(STATE.files[A]);
  });

  it("6.6 a manifest cause replaces a file cause, and the file cause comes back when it ends", async () => {
    writeFileSync(at(A), "changed");
    rmSync(at(`${LOCK_DIR}/store/${sha256(STATE.files[A])}`));
    await run();
    expect(json(`${LOCK_DIR}/blocked.json`)).toEqual(blockedFile([A]));

    const other = manifestText({ schemaVersion: 1, entries: { [A]: "0".repeat(64) } });
    writeAt(root, MANIFEST_COPY, other);
    await run();
    expect(json(`${LOCK_DIR}/blocked.json`)).toEqual({
      schemaVersion: 1,
      cause: "manifest",
      paths: [MANIFEST],
      stopDelivered: false,
    });

    writeAt(root, MANIFEST_COPY, text(MANIFEST));
    await run();
    expect(json(`${LOCK_DIR}/blocked.json`)).toEqual(blockedFile([A]));
    expect(text(A)).toBe("changed");
  });
});

describe("Compare_And_Restore, first step: the Manifest and its copy", () => {
  it("2.12 row 1, both valid and equal: the run goes on to the comparison", async () => {
    writeFileSync(at(A), "changed");
    await run();
    expect(text(A)).toBe(STATE.files[A]);
  });

  it("2.12 row 4, a fresh clone: the copy is written from the Manifest, adopted, logged, and the run goes on", async () => {
    rmSync(at(MANIFEST_COPY));
    writeFileSync(at(A), "changed");
    await run();
    expect(text(MANIFEST_COPY)).toBe(text(MANIFEST));
    expect(json(`${LOCK_DIR}/adoption-pending.json`)).toEqual({ schemaVersion: 1 });
    expect(text(A)).toBe(STATE.files[A]);
    expect(logLines()).toEqual([
      line({ path: MANIFEST, action: "manifest-adopted" }),
      line({ path: A, rejected: sha256("changed") }),
    ]);
  });

  const blockRows: [string, "manifest" | "no-manifest", () => void][] = [
    [
      "row 2, both valid and different",
      "manifest",
      () => writeAt(root, MANIFEST_COPY, manifestText({ schemaVersion: 1, entries: {} })),
    ],
    ["row 3, the Manifest missing beside a valid copy", "manifest", () => rmSync(at(MANIFEST))],
    [
      "row 5, the copy present but not valid",
      "manifest",
      () => writeAt(root, MANIFEST_COPY, "{ not json"),
    ],
    [
      "row 6, both missing",
      "no-manifest",
      () => {
        rmSync(at(MANIFEST));
        rmSync(at(MANIFEST_COPY));
      },
    ],
    [
      "row 7, the Manifest not valid and the copy missing",
      "no-manifest",
      () => {
        writeAt(root, MANIFEST, '{ "schemaVersion": 1 }');
        rmSync(at(MANIFEST_COPY));
      },
    ],
  ];

  it.each(blockRows)(
    "2.12 %s: the run blocks after its first step and changes no file",
    async (_row, cause, setUp) => {
      setUp();
      writeFileSync(at(A), "changed");
      unlinkSync(at(`${LOCK_DIR}/store/${sha256(STATE.files[B])}`));
      const treeBefore = tree();
      const manifestBefore = existsSync(at(MANIFEST)) ? text(MANIFEST) : undefined;
      const copyBefore = existsSync(at(MANIFEST_COPY)) ? text(MANIFEST_COPY) : undefined;
      const storeBefore = snapshotTree(at(`${LOCK_DIR}/store`));

      await run();
      await run();

      expect(tree()).toEqual(treeBefore);
      expect(text(A)).toBe("changed");
      expect(existsSync(at(MANIFEST)) ? text(MANIFEST) : undefined).toBe(manifestBefore);
      expect(existsSync(at(MANIFEST_COPY)) ? text(MANIFEST_COPY) : undefined).toBe(copyBefore);
      expect(snapshotTree(at(`${LOCK_DIR}/store`))).toEqual(storeBefore);
      expect(existsSync(at(`${LOCK_DIR}/rejected`))).toBe(false);
      expect(existsSync(at(`${LOCK_DIR}/quarantine`))).toBe(false);
      expect(existsSync(at(`${LOCK_DIR}/pending-notice.json`))).toBe(false);
      expect(logLines()).toEqual([line({ path: MANIFEST, action: "changed-not-restored" })]);
      expect(json(`${LOCK_DIR}/blocked.json`)).toEqual({
        schemaVersion: 1,
        cause,
        paths: [MANIFEST],
        stopDelivered: false,
      });
    },
  );
});

describe("Compare_And_Restore and the Lock_File", () => {
  it("12.11 runs under the Lock_File and leaves none behind", async () => {
    writeFileSync(at(A), "changed");
    await run();
    expect(existsSync(at(`${LOCK_DIR}/hooks.lock`))).toBe(false);
  });

  it("12.12 does nothing when another holder keeps the Lock_File, and says so", async () => {
    writeFileSync(at(A), "changed");
    writeAt(root, `${LOCK_DIR}/hooks.lock`, "0123456789abcdef0123456789abcdef 999999\n");
    const before = snapshotTree(root);
    const result = await compareAndRestore(
      { lockRoot: root, sessionId: SESSION, tool: null, clock: () => TIME },
      { retryMs: 5, retryLimitMs: 40, staleMs: 60_000 },
    );
    expect(result.ok).toBe(false);
    expect(snapshotTree(root)).toEqual(before);
  });
});
