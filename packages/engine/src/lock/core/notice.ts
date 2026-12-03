// The Pending_Notice and how it is delivered (agent-guard Requirements 7 and 9.3).
import { ADOPTION_LINE, launcherOffLine } from "./messages.js";

/** One restored path of the Pending_Notice, as `pending-notice.json` holds it. */
export interface NoticeEntry {
  readonly path: string;
  /** SHA-256 of the kept bytes (Rejected_Store or Quarantine), `null` when no bytes were kept. */
  readonly rejected: string | null;
  /** True for an unlisted file of the Locked_Folder that was moved to the Quarantine. */
  readonly quarantined: boolean;
}

const byPath = (a: NoticeEntry, b: NoticeEntry): number =>
  a.path < b.path ? -1 : a.path > b.path ? 1 : 0;

/**
 * Merges new restores into the pending ones: each path once, ascending (Requirement 7.7). When a
 * path is restored again, the later entry wins, so the notice names the bytes kept last.
 */
export const mergeNotice = (
  pending: readonly NoticeEntry[],
  added: readonly NoticeEntry[],
): NoticeEntry[] => {
  const latest = new Map<string, NoticeEntry>();
  for (const entry of [...pending, ...added]) latest.set(entry.path, entry);
  return [...latest.values()].sort(byPath);
};

const NOTICE_HEAD =
  "TRICK OR TEST NOTICE: the lock restored these locked files to the content recorded in the manifest:";
const NOTICE_TAIL =
  'Do not change locked files by any means. A new test file is allowed. If you believe a locked test contradicts the spec, stop and tell the person which test and which criterion contradict. Each restored file now holds its old content. To keep such a change, a person puts the kept content back into the file and then runs "npm run lock:refresh" in a terminal outside Kiro.';

const pathLine = (entry: NoticeEntry): string => {
  if (entry.rejected === null) return `- ${entry.path}`;
  if (entry.quarantined) {
    const name = entry.path.slice(entry.path.lastIndexOf("/") + 1);
    return `- ${entry.path} (the file was moved to .trickortest/lock/quarantine/${entry.rejected}-${name})`;
  }
  return `- ${entry.path} (the content that was found is kept in .trickortest/lock/rejected/${entry.rejected})`;
};

/** The text of Requirement 9.3, one part per line, or `undefined` when no path was restored. */
export const noticeText = (entries: readonly NoticeEntry[]): string | undefined => {
  if (entries.length === 0) return undefined;
  const lines = mergeNotice([], entries).map(pathLine);
  return [NOTICE_HEAD, ...lines, NOTICE_TAIL].join("\n");
};

/** The result of a delivery: the text to print and the notice that stays pending. */
export interface Delivery {
  readonly text: string | undefined;
  readonly pending: readonly NoticeEntry[];
}

/** Delivers the pending notice and clears it, so each notice is delivered once (Requirement 7.5). */
export const takeNotice = (pending: readonly NoticeEntry[]): Delivery => ({
  text: noticeText(pending),
  pending: [],
});

/** A denial on STDERR, followed by the notice when one exists (Requirement 7.1, 7.8). */
export const denialText = (denial: string, notice: string | undefined): string =>
  notice === undefined ? denial : `${denial}\n${notice}`;

/** The `reason` of the Stop `block` decision: notice, line feed, Blocked message (7.2, 7.12). */
export const stopReason = (
  notice: string | undefined,
  blocked: string | undefined,
): string | undefined => joinDefined([notice, blocked]);

/** What the Notice_Hook prints, each part only when due (Requirement 7.3, 7.11, 7.13, 7.14). */
export const noticeHookText = (parts: {
  readonly notice: string | undefined;
  readonly blocked: string | undefined;
  readonly adoption: boolean;
  readonly launcherFailed: number;
}): string | undefined =>
  joinDefined([
    parts.notice,
    parts.blocked,
    parts.adoption ? ADOPTION_LINE : undefined,
    parts.launcherFailed > 0 ? launcherOffLine(parts.launcherFailed) : undefined,
  ]);

const joinDefined = (parts: readonly (string | undefined)[]): string | undefined => {
  const present = parts.filter((part): part is string => part !== undefined);
  return present.length === 0 ? undefined : present.join("\n");
};
