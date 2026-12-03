// The counts of the Stop summary line (agent-guard Requirement 8).
import type { LockLogLine } from "../../report/lock-log.js";

export interface StopCounts {
  readonly denied: number;
  readonly asked: number;
  readonly restored: number;
  readonly changedNotRestored: number;
  readonly eventNotUnderstood: number;
  readonly launcherFailed: number;
}

/**
 * Counts the Lock_Log lines for the `summary` of one Stop of `sessionId`:
 * - the lines of that session after its previous `summary` line, or from the first line when it
 *   has none (Requirement 8.1, 8.5);
 * - the `event-not-understood` lines with `sessionId` `""` after the latest `summary` of any
 *   session (Requirement 11.4), so each such line is counted in exactly one summary;
 * - the `launcher-failed` lines after the latest `summary` of any session (Requirement 8.10).
 * `summary` lines are never counted (Requirement 8.6). For the summary of a malformed Stop event,
 * whose `sessionId` is `""`, every `""` line is bounded by the latest `summary` of any session.
 */
export const stopCounts = (lines: readonly LockLogLine[], sessionId: string): StopCounts => {
  let latestAny = -1;
  let latestOwn = -1;
  for (const [index, line] of lines.entries()) {
    if (line.action !== "summary") continue;
    latestAny = index;
    if (line.sessionId === sessionId) latestOwn = index;
  }
  const ownStart = sessionId === "" ? latestAny : latestOwn;

  const counts = {
    denied: 0,
    asked: 0,
    restored: 0,
    changedNotRestored: 0,
    eventNotUnderstood: 0,
    launcherFailed: 0,
  };
  for (const [index, line] of lines.entries()) {
    if (line.action === "launcher-failed") {
      if (index > latestAny) counts.launcherFailed += 1;
      continue;
    }
    const own = line.sessionId === sessionId && index > ownStart;
    const anonymous =
      line.sessionId === "" && index > latestAny && line.action === "event-not-understood";
    if (!own && !anonymous) continue;
    switch (line.action) {
      case "denied":
        counts.denied += 1;
        break;
      case "asked":
        counts.asked += 1;
        break;
      case "restored":
        counts.restored += 1;
        break;
      case "changed-not-restored":
        counts.changedNotRestored += 1;
        break;
      case "event-not-understood":
        counts.eventNotUnderstood += 1;
        break;
      default:
        break;
    }
  }
  return counts;
};

/** The `reason` of the `summary` line: the five counts, then `launcher-failed` (8.1, 8.10). */
export const summaryReason = (counts: StopCounts): string =>
  [
    `denied ${counts.denied}`,
    `asked ${counts.asked}`,
    `restored ${counts.restored}`,
    `changed-not-restored ${counts.changedNotRestored}`,
    `event-not-understood ${counts.eventNotUnderstood}`,
    `launcher-failed ${counts.launcherFailed}`,
  ].join(", ");
