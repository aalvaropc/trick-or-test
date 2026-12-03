// Runs an Entry_Point in the test process through its `main(deps)`, against a temporary Decoy
// folder, and builds the events and Lock_State that the Entry_Point tests need.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { EntryDeps, EntryMain } from "../../src/lock/shell/entry.js";
import { type LockLogLine, parseLockLogLines } from "../../src/report/lock-log.js";
import {
  LOCK_DIR,
  type LockedState,
  writeAt,
  writeLockConfig,
  writeLockedState,
} from "./lock-decoy-state.js";
import { makeTempDir } from "./lock-temp-dir.js";

export const SESSION = "sess_00000000-0000-4000-8000-000000000000";
export const TIME = "2026-11-29T22:15:30.000Z";

/** A Decoy that locks `test/a.test.ts` and the rest of a small project, with `.` as its project. */
export const DECOY_STATE: LockedState = {
  files: {
    "test/a.test.ts": "it('a', () => expect(1).toBe(1));\n",
    "test/b.test.ts": "it('b', () => expect(2).toBe(2));\n",
    "test/helpers/arbitraries.ts": "export const coupon = 1;\n",
    "vitest.config.ts": "export default {};\n",
    ".kiro/hooks/lock-post.json": '{ "version": "v1" }\n',
  },
  testScripts: { ".": "vitest run" },
};

/** A new Decoy with a Lock_Config, the locked state, a Manifest, its copy and the Store. */
export const makeLockedDecoy = (prefix: string): string => {
  const root = makeTempDir(prefix);
  writeLockConfig(root, [{ path: ".", testFolders: ["test"] }]);
  writeLockedState(root, DECOY_STATE);
  return root;
};

export interface EntryRun {
  readonly code: number;
  readonly stdout: string;
  readonly stderr: string;
}

/** Calls `main` with the event as STDIN (an object is sent as JSON) and collects the output. */
export const runMain = async (
  main: EntryMain,
  root: string,
  stdin: unknown,
  over: Partial<EntryDeps> = {},
): Promise<EntryRun> => {
  let stdout = "";
  let stderr = "";
  const bytes =
    stdin instanceof Uint8Array
      ? stdin
      : new TextEncoder().encode(typeof stdin === "string" ? stdin : JSON.stringify(stdin));
  const code = await main({
    stdin: bytes,
    lockRoot: root,
    env: {},
    clock: () => TIME,
    stdout: (text) => {
      stdout += text;
    },
    stderr: (text) => {
      stderr += text;
    },
    ...over,
  });
  return { code, stdout, stderr };
};

export const preToolUse = (root: string, tool: string, toolInput: unknown): object => ({
  session_id: SESSION,
  hook_event_name: "PreToolUse",
  cwd: root,
  tool_name: tool,
  tool_input: toolInput,
});

/** The `tool_input` of `execute_bash`, in the recorded shape. */
export const bashInput = (command: unknown, cwd: string | null = null): object => ({
  command,
  description: null,
  cwd,
  run_in_background: false,
  timeout: null,
});

/** The lines of the Lock_Log of a Decoy; none when the file does not exist. */
export const logOf = (root: string): LockLogLine[] => {
  const path = join(root, LOCK_DIR, "log.jsonl");
  if (!existsSync(path)) return [];
  const parsed = parseLockLogLines(readFileSync(path, "utf8"));
  if (!parsed.ok) throw new Error(parsed.error.message);
  return parsed.value;
};

/** Puts the Decoy in the Blocked_State with this cause, as Compare_And_Restore records it. */
export const plantBlocked = (
  root: string,
  cause: "file" | "manifest" | "no-manifest",
  paths: readonly string[],
  stopDelivered = false,
): void => {
  const record = { schemaVersion: 1, cause, paths, stopDelivered };
  writeAt(root, `${LOCK_DIR}/blocked.json`, `${JSON.stringify(record)}\n`);
};

export interface PlantedNotice {
  readonly path: string;
  readonly rejected: string | null;
  readonly quarantined: boolean;
}

/** Stores a Pending_Notice in the Decoy. */
export const plantNotice = (root: string, entries: readonly PlantedNotice[]): void => {
  writeAt(root, `${LOCK_DIR}/pending-notice.json`, JSON.stringify({ schemaVersion: 1, entries }));
};

export const noticeExists = (root: string): boolean =>
  existsSync(join(root, LOCK_DIR, "pending-notice.json"));
