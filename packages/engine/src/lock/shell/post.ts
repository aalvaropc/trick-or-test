// Layer 3 at PostToolUse, the Post_Hook (agent-guard Requirement 5.1, 5.10, 5.11, 11.2, 11.3).
// It runs Compare_And_Restore for every event, understood or not, then counts an event that it
// does not understand. It prints nothing and exits with 0 (Fact 4: its output reaches nobody).
import { isKnownTool } from "../core/known-tools.js";
import { compareAndRestoreHeld } from "./compare-and-restore.js";
import { type EntryMain, failOpen, lineFor } from "./entry.js";
import { readLockConfig } from "./fs-io.js";
import { DEFAULT_LOCK_TIMINGS, lockFilePath, withLockFile } from "./lock-file.js";
import { appendLogLine, logFailureLine } from "./log-io.js";
import { postToolUseEventSchema, readEvent, sessionIdOf } from "./read-event.js";
import { resolveLockRoot } from "./resolve-path.js";

const LAYER = 3;

export const mainPost: EntryMain = failOpen(LAYER, async (deps) => {
  const root = resolveLockRoot(deps.lockRoot);
  const config = readLockConfig(root);
  if (config.kind === "missing") return 0;

  const read = readEvent(deps.stdin, postToolUseEventSchema);
  const sessionId = sessionIdOf(read);
  const tool = read.ok ? read.value.tool_name : null;
  const notUnderstood =
    config.kind === "not-understood"
      ? config.message
      : !read.ok
        ? read.error
        : tool !== null && !isKnownTool(tool)
          ? "the tool is not one that the lock knows"
          : undefined;

  const held = await withLockFile(
    lockFilePath(root),
    () => {
      // Compare_And_Restore comes first, whatever the event (5.1, 11.3).
      const outcome = compareAndRestoreHeld({ lockRoot: root, sessionId, tool, clock: deps.clock });
      let logFailure = outcome.logFailure;
      if (notUnderstood !== undefined) {
        const line = lineFor(deps, {
          sessionId,
          layer: LAYER,
          tool,
          path: null,
          action: "event-not-understood",
          reason: notUnderstood,
        });
        const appended = appendLogLine(root, line);
        if (!appended.ok) logFailure ??= appended.error;
      }
      return logFailure;
    },
    deps.timings ?? DEFAULT_LOCK_TIMINGS,
  );
  if (!held.ok) deps.stderr(`${held.message}\n`);
  else if (held.value !== undefined) deps.stderr(logFailureLine(held.value));
  return 0;
});
