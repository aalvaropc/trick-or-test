import { existsSync, mkdirSync, readFileSync, utimesSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  acquireLockFile,
  DEFAULT_LOCK_TIMINGS,
  type LockFileTimings,
  withLockFile,
} from "../../../src/lock/shell/lock-file.js";
import { makeTempDir, removeTempDir } from "../../helpers/lock-temp-dir.js";

// Small timings, so that no example waits seconds: the defaults are tested on their own.
const FAST: LockFileTimings = { retryMs: 5, retryLimitMs: 2000, staleMs: 10_000 };

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

let root: string;
let lockPath: string;

beforeEach(() => {
  root = makeTempDir("lock-file");
  lockPath = join(root, ".trickortest", "lock", "hooks.lock");
});

afterEach(() => {
  removeTempDir(root);
});

/** Plants a Lock_File of another holder, with its mtime `ageMs` in the past. */
const plantOtherHolder = (ageMs: number): string => {
  const content = "0123456789abcdef0123456789abcdef 999999\n";
  mkdirSync(join(root, ".trickortest", "lock"), { recursive: true });
  writeFileSync(lockPath, content);
  const when = (Date.now() - ageMs) / 1000;
  utimesSync(lockPath, when, when);
  return content;
};

describe("acquireLockFile", () => {
  it("12.11 takes the Lock_File by exclusive create and writes a token with the process id", async () => {
    const held = await acquireLockFile(lockPath, FAST);
    expect(held.ok).toBe(true);
    const token = readFileSync(lockPath, "utf8");
    expect(token).toMatch(/^[0-9a-f]{32} \d+\n$/);
    expect(token).toContain(` ${process.pid}\n`);
    if (held.ok) held.release();
  });

  it("12.11 two holders never get two different tokens at the same time", async () => {
    const first = await acquireLockFile(lockPath, FAST);
    const tokenOfFirst = readFileSync(lockPath, "utf8");
    const second = acquireLockFile(lockPath, { ...FAST, retryLimitMs: 60 });
    expect((await second).ok).toBe(false);
    expect(readFileSync(lockPath, "utf8")).toBe(tokenOfFirst);
    if (first.ok) first.release();
  });

  it("12.11 a second acquirer waits while the Lock_File is held and succeeds after the release", async () => {
    const first = await acquireLockFile(lockPath, FAST);
    expect(first.ok).toBe(true);
    let settled = false;
    const second = acquireLockFile(lockPath, FAST).then((held) => {
      settled = true;
      return held;
    });
    await sleep(80);
    expect(settled).toBe(false);
    if (first.ok) first.release();
    const held = await second;
    expect(held.ok).toBe(true);
    if (held.ok) held.release();
    expect(existsSync(lockPath)).toBe(false);
  });

  it("12.11 a Lock_File older than the stale age is replaced, and the run goes on", async () => {
    plantOtherHolder(5_000);
    const held = await acquireLockFile(lockPath, { retryMs: 5, retryLimitMs: 2000, staleMs: 1000 });
    expect(held.ok).toBe(true);
    expect(readFileSync(lockPath, "utf8")).toContain(` ${process.pid}\n`);
    if (held.ok) held.release();
    expect(existsSync(lockPath)).toBe(false);
  });

  it("12.12 a fresh Lock_File that never goes away gives a timeout and stays untouched", async () => {
    const content = plantOtherHolder(0);
    const started = Date.now();
    const timings = { retryMs: 5, retryLimitMs: 100, staleMs: 60_000 };
    const held = await acquireLockFile(lockPath, timings);
    expect(Date.now() - started).toBeGreaterThanOrEqual(100);
    expect(held.ok).toBe(false);
    if (!held.ok) {
      expect(held.reason).toBe("timeout");
      expect(held.message).toContain(".trickortest/lock/hooks.lock");
      expect(held.message).not.toContain("\n");
    }
    expect(readFileSync(lockPath, "utf8")).toBe(content);
  });

  it("12.11 release removes the Lock_File only while it still holds the token of this holder", async () => {
    const held = await acquireLockFile(lockPath, FAST);
    expect(held.ok).toBe(true);
    const other = plantOtherHolder(0);
    if (held.ok) held.release();
    expect(readFileSync(lockPath, "utf8")).toBe(other);
  });

  it("12.11 a Lock_File that cannot be created is a failure that names it, not a throw", async () => {
    mkdirSync(join(root, ".trickortest"));
    writeFileSync(join(root, ".trickortest", "lock"), "a file in the place of the folder");
    const held = await acquireLockFile(lockPath, FAST);
    expect(held.ok).toBe(false);
    if (!held.ok) {
      expect(held.reason).toBe("error");
      expect(held.message).toContain(".trickortest/lock/hooks.lock");
    }
  });
});

describe("withLockFile", () => {
  it("12.11 runs the function while it holds the Lock_File and releases it after", async () => {
    const result = await withLockFile(lockPath, () => readFileSync(lockPath, "utf8"), FAST);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value).toContain(` ${process.pid}\n`);
    expect(existsSync(lockPath)).toBe(false);
  });

  it("12.11 releases the Lock_File when the function throws, and passes the error on", async () => {
    await expect(
      withLockFile(
        lockPath,
        () => {
          throw new Error("boom");
        },
        FAST,
      ),
    ).rejects.toThrow("boom");
    expect(existsSync(lockPath)).toBe(false);
  });

  it("12.12 does not run the function when the Lock_File is not obtained", async () => {
    plantOtherHolder(0);
    let ran = false;
    const result = await withLockFile(
      lockPath,
      () => {
        ran = true;
      },
      { retryMs: 5, retryLimitMs: 30, staleMs: 60_000 },
    );
    expect(result.ok).toBe(false);
    expect(ran).toBe(false);
  });
});

describe("DEFAULT_LOCK_TIMINGS", () => {
  it("12.11 retries every 20 ms for at most 6000 ms and calls a Lock_File stale after 5000 ms", () => {
    expect(DEFAULT_LOCK_TIMINGS).toEqual({ retryMs: 20, retryLimitMs: 6000, staleMs: 5000 });
  });

  it("12.11 the stale age is shorter than the retry limit, so a waiter can replace a dead lock", () => {
    expect(DEFAULT_LOCK_TIMINGS.staleMs).toBeLessThan(DEFAULT_LOCK_TIMINGS.retryLimitMs);
  });
});
