// Events of the Layer 3 hooks and the conditions of a Decoy that they react to: a changed locked
// file, a Store that cannot restore it, a copy of the Manifest that differs, no manifest at all,
// and lines planted in the Lock_Log.
import { rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { type LockLogLine, serializeLockLogLine } from "../../src/report/lock-log.js";
import {
  LOCK_DIR,
  MANIFEST,
  MANIFEST_COPY,
  manifestText,
  sha256,
  writeAt,
} from "./lock-decoy-state.js";
import { DECOY_STATE, SESSION, TIME } from "./lock-entry.js";

export const postToolUse = (root: string, tool: string, toolInput: unknown = {}): object => ({
  session_id: SESSION,
  hook_event_name: "PostToolUse",
  cwd: root,
  tool_name: tool,
  tool_input: toolInput,
  tool_response: "Output:\n\n\nExit Code: 0",
});

export const promptEvent = (root: string): object => ({
  session_id: SESSION,
  hook_event_name: "UserPromptSubmit",
  cwd: root,
  prompt: "Run the tests.",
});

export const stopEvent = (root: string, sessionId: string = SESSION): object => ({
  session_id: sessionId,
  hook_event_name: "Stop",
  cwd: root,
});

/** The original text of a locked file of the Decoy. */
export const original = (path: string): string => DECOY_STATE.files[path] ?? "";

/** Changes a locked file of the Decoy, as an agent would. */
export const change = (root: string, path: string, text: string): void => {
  writeFileSync(join(root, path), text);
};

/** Removes the Store file of a locked file, so that a change to it cannot be restored. */
export const dropStoreOf = (root: string, path: string): void => {
  rmSync(join(root, LOCK_DIR, "store", sha256(original(path))), { force: true });
};

/** A copy of the Manifest that differs from it: the manifest cause of the Blocked_State. */
export const divergeCopy = (root: string): void => {
  writeAt(root, MANIFEST_COPY, manifestText({ schemaVersion: 1, entries: {} }));
};

/** No Manifest and no copy: the no-manifest cause of the Blocked_State. */
export const removeManifests = (root: string): void => {
  rmSync(join(root, MANIFEST), { force: true });
  rmSync(join(root, MANIFEST_COPY), { force: true });
};

/** A Lock_Log line with the defaults of a denial of the Decoy session. */
export const logLine = (over: Partial<LockLogLine> = {}): LockLogLine => ({
  schemaVersion: 1,
  time: TIME,
  sessionId: SESSION,
  layer: 1,
  tool: "fs_write",
  path: "test/a.test.ts",
  action: "denied",
  reason: "write to a locked file",
  rejected: null,
  ...over,
});

/** The line that the Launcher appends when an Entry_Point is off. */
export const launcherLine = (name: string, layer: number): LockLogLine =>
  logLine({
    sessionId: "",
    layer,
    tool: null,
    path: null,
    action: "launcher-failed",
    reason: `${name} missing`,
  });

/** Writes these lines as the whole Lock_Log. */
export const plantLog = (root: string, lines: readonly LockLogLine[]): void => {
  writeAt(root, `${LOCK_DIR}/log.jsonl`, lines.map((l) => `${serializeLockLogLine(l)}\n`).join(""));
};
