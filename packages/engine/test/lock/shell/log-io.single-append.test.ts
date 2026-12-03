import { appendFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { appendLogLine } from "../../../src/lock/shell/log-io.js";
import { makeTempDir, removeTempDir } from "../../helpers/lock-temp-dir.js";

// node:fs is wrapped, not replaced: every call still reaches the real function, and the test
// counts the calls of appendFileSync that one record makes.
vi.mock("node:fs", async (importOriginal) => {
  const actual = await importOriginal<typeof import("node:fs")>();
  return { ...actual, appendFileSync: vi.fn(actual.appendFileSync) };
});

let root: string;

beforeEach(() => {
  root = makeTempDir("lock-log-append");
  vi.mocked(appendFileSync).mockClear();
});

afterEach(() => {
  removeTempDir(root);
});

describe("appendLogLine", () => {
  it("10.10 one record is written with one appendFileSync call that holds the whole line", () => {
    const result = appendLogLine(root, {
      schemaVersion: 1,
      time: "2026-11-29T22:15:30.000Z",
      sessionId: "s",
      layer: 3,
      tool: null,
      path: "test/a.test.ts",
      action: "restored",
      reason: "content differed from the manifest",
      rejected: "a".repeat(64),
    });
    expect(result.ok).toBe(true);
    expect(vi.mocked(appendFileSync)).toHaveBeenCalledTimes(1);
    const [path, data] = vi.mocked(appendFileSync).mock.calls[0] ?? [];
    expect(path).toBe(join(root, ".trickortest", "lock", "log.jsonl"));
    expect(data).toBe(
      `{"schemaVersion":1,"time":"2026-11-29T22:15:30.000Z","sessionId":"s","layer":3,"tool":null,"path":"test/a.test.ts","action":"restored","reason":"content differed from the manifest","rejected":"${"a".repeat(64)}"}\n`,
    );
  });
});
