// Layers 3 and 4 at UserPromptSubmit, the Notice_Hook (agent-guard Requirement 7.3 to 7.6, 7.9,
// 7.11, 7.13, 7.14). It runs Compare_And_Restore first, then prints what is due, in this order:
// the Pending_Notice (cleared), the Blocked message (at every prompt while blocked), the adoption
// line (once) and the launcher line (once). Its STDOUT reaches the agent (Fact 4).
import { PENDING_NOTICE_PATH } from "../core/lock-paths.js";
import { blockedMessage } from "../core/messages.js";
import { noticeHookText, noticeText } from "../core/notice.js";
import { compareAndRestoreHeld } from "./compare-and-restore.js";
import { type EntryMain, failOpen, lineFor } from "./entry.js";
import { readLockConfig } from "./fs-io.js";
import { DEFAULT_LOCK_TIMINGS, lockFilePath, withLockFile } from "./lock-file.js";
import { appendLogLine, logFailureLine, readLogRecords } from "./log-io.js";
import { readEvent, sessionIdOf, userPromptSubmitEventSchema } from "./read-event.js";
import { resolveLockRoot } from "./resolve-path.js";
import {
  blockedOf,
  clearAdoptionPending,
  readAdoptionPending,
  readBlocked,
  readLauncherCursor,
  readPendingNotice,
  writeLauncherCursor,
  writePendingNotice,
} from "./state-io.js";

const LAYER = 4;

/** The one STDERR line when the Pending_Notice cannot be read or cleared (Requirement 7.9). */
const noticeTroubleLine = (detail: string): string =>
  `Trick or Test: the pending notice ${PENDING_NOTICE_PATH} could not be read or cleared (${detail.replace(/\s+/g, " ")}), so it stays stored.\n`;

export const mainNotice: EntryMain = failOpen(LAYER, async (deps) => {
  const root = resolveLockRoot(deps.lockRoot);
  const config = readLockConfig(root);
  if (config.kind === "missing") return 0;

  const read = readEvent(deps.stdin, userPromptSubmitEventSchema);
  const sessionId = sessionIdOf(read);
  const notUnderstood =
    config.kind === "not-understood" ? config.message : read.ok ? undefined : read.error;

  const held = await withLockFile(
    lockFilePath(root),
    () => {
      // Compare_And_Restore comes first, so a change made since the last tool call is told now.
      const outcome = compareAndRestoreHeld({
        lockRoot: root,
        sessionId,
        tool: null,
        clock: deps.clock,
      });
      let logFailure = outcome.logFailure;
      if (notUnderstood !== undefined) {
        const line = lineFor(deps, {
          sessionId,
          layer: LAYER,
          tool: null,
          path: null,
          action: "event-not-understood",
          reason: notUnderstood,
        });
        const appended = appendLogLine(root, line);
        if (!appended.ok) logFailure ??= appended.error;
      }

      const pending = readPendingNotice(root);
      if (pending.kind === "invalid") return { logFailure, noticeTrouble: pending.message };
      let notice: string | undefined;
      if (pending.kind === "ok" && pending.value.length > 0) {
        // Cleared before it is printed, so it is delivered once (7.5).
        const cleared = writePendingNotice(root, []);
        if (!cleared.ok) return { logFailure, noticeTrouble: cleared.error };
        notice = noticeText(pending.value);
      }
      const adoption = readAdoptionPending(root).kind === "ok";
      let launcherFailed = 0;
      const log = readLogRecords(root);
      if (log.ok) {
        const cursor = readLauncherCursor(root, log.value.lineCount);
        launcherFailed = log.value.records.filter(
          ({ line, record }) => line > cursor.start && record.action === "launcher-failed",
        ).length;
      }
      const text = noticeHookText({
        notice,
        blocked: outcome.blocked === undefined ? undefined : blockedMessage(outcome.blocked),
        adoption,
        launcherFailed,
      });
      if (text !== undefined) deps.stdout(`${text}\n`);
      if (adoption) clearAdoptionPending(root);
      if (log.ok && launcherFailed > 0) writeLauncherCursor(root, log.value.lineCount);
      return { logFailure, noticeTrouble: undefined };
    },
    deps.timings ?? DEFAULT_LOCK_TIMINGS,
  );

  if (!held.ok) {
    // Without the Lock_File the notice cannot be cleared, so only the Blocked message, which is
    // never cleared, is printed (Requirement 12.12).
    const blocked = blockedOf(readBlocked(root));
    if (blocked !== undefined) deps.stdout(`${blockedMessage(blocked)}\n`);
    deps.stderr(`${held.message}\n`);
    return 0;
  }
  if (held.value.noticeTrouble !== undefined) {
    deps.stderr(noticeTroubleLine(held.value.noticeTrouble));
  }
  if (held.value.logFailure !== undefined) deps.stderr(logFailureLine(held.value.logFailure));
  return 0;
});
