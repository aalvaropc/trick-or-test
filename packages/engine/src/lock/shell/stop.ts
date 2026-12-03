// Layers 3 and 5 at Stop, the Stop_Hook (agent-guard Requirement 7.2, 7.12, 8). It runs
// Compare_And_Restore, appends the `summary` line, and prints the `block` decision only when a
// Pending_Notice is pending or a Blocked message is due. Plain Stop output reaches nobody
// (Fact 5), so that JSON is the only thing it prints. It exits with 0 on every path (8.3).
import { BLOCKED_PATH, PENDING_NOTICE_PATH } from "../core/lock-paths.js";
import { blockedMessage, stopBlockDecision } from "../core/messages.js";
import { noticeText, stopReason } from "../core/notice.js";
import { stopCounts, summaryReason } from "../core/summary.js";
import { compareAndRestoreHeld } from "./compare-and-restore.js";
import { type EntryMain, failOpen, lineFor } from "./entry.js";
import { readLockConfig } from "./fs-io.js";
import { DEFAULT_LOCK_TIMINGS, lockFilePath, withLockFile } from "./lock-file.js";
import { appendLogLine, logTroubleLine, readLogRecords } from "./log-io.js";
import { readEvent, sessionIdOf, stopEventSchema } from "./read-event.js";
import { resolveLockRoot } from "./resolve-path.js";
import { readPendingNotice, writeBlocked, writePendingNotice } from "./state-io.js";

const LAYER = 5;

const stateTroubleLine = (path: string, detail: string): string =>
  `Trick or Test: ${path} could not be read or cleared (${detail.replace(/\s+/g, " ")}), so it stays stored.\n`;

export const mainStop: EntryMain = failOpen(LAYER, async (deps) => {
  const root = resolveLockRoot(deps.lockRoot);
  const config = readLockConfig(root);
  if (config.kind === "missing") return 0;

  const read = readEvent(deps.stdin, stopEventSchema);
  const sessionId = sessionIdOf(read);
  const notUnderstood =
    config.kind === "not-understood" ? config.message : read.ok ? undefined : read.error;

  const held = await withLockFile(
    lockFilePath(root),
    () => {
      const outcome = compareAndRestoreHeld({
        lockRoot: root,
        sessionId,
        tool: null,
        clock: deps.clock,
      });
      let logTrouble = outcome.logFailure;
      const append = (action: "event-not-understood" | "summary", reason: string): void => {
        const fields = { sessionId, layer: LAYER, tool: null, path: null };
        const line = lineFor(deps, { ...fields, action, reason });
        const appended = appendLogLine(root, line);
        if (!appended.ok) logTrouble ??= appended.error;
      };
      // A malformed Stop event is counted in its own summary (8.7, 11.4).
      if (notUnderstood !== undefined) append("event-not-understood", notUnderstood);
      const log = readLogRecords(root);
      if (log.ok) {
        const counts = stopCounts(
          log.value.records.map(({ record }) => record),
          sessionId,
        );
        append("summary", summaryReason(counts));
      } else {
        logTrouble ??= log.error;
      }

      const pending = readPendingNotice(root);
      if (pending.kind === "invalid") {
        return { logTrouble, stateTrouble: stateTroubleLine(PENDING_NOTICE_PATH, pending.message) };
      }
      const entries = pending.kind === "ok" ? pending.value : [];
      const record = outcome.blocked;
      const due = record !== undefined && !record.stopDelivered;
      if (entries.length === 0 && !due) return { logTrouble, stateTrouble: undefined };

      // The notice is cleared and the Blocked message marked delivered before the decision is
      // printed, so a second Stop finds nothing due (design, "Loop safety at Stop").
      if (entries.length > 0) {
        const cleared = writePendingNotice(root, []);
        if (!cleared.ok) {
          return { logTrouble, stateTrouble: stateTroubleLine(PENDING_NOTICE_PATH, cleared.error) };
        }
      }
      let blocked: string | undefined;
      let stateTrouble: string | undefined;
      if (due) {
        const marked = writeBlocked(root, { ...record, stopDelivered: true });
        if (marked.ok) blocked = blockedMessage(record);
        else stateTrouble = stateTroubleLine(BLOCKED_PATH, marked.error);
      }
      const reason = stopReason(entries.length > 0 ? noticeText(entries) : undefined, blocked);
      if (reason !== undefined) deps.stdout(`${stopBlockDecision(reason)}\n`);
      return { logTrouble, stateTrouble };
    },
    deps.timings ?? DEFAULT_LOCK_TIMINGS,
  );

  if (!held.ok) {
    deps.stderr(`${held.message}\n`);
    return 0;
  }
  if (held.value.stateTrouble !== undefined) deps.stderr(held.value.stateTrouble);
  if (held.value.logTrouble !== undefined) deps.stderr(logTroubleLine(held.value.logTrouble));
  return 0;
});
