// The fixed texts of the Lock (agent-guard Requirement 9), defined once. The Launcher holds the
// texts of 9.6 and 9.11 as literals too, because it cannot import this module (Requirement 9.9).

/** Requirement 9.1: a call denied because of a Locked_File. `path` is relative to the Lock_Root. */
export const lockedFileDenial = (path: string): string =>
  `BLOCKED by Trick or Test: ${path} is a locked file, so this tool call was not run. Do not try another way to change it. A new test file is allowed: create one next to it. If you believe a locked test contradicts the spec, stop and tell the person which test and which criterion contradict.`;

/** Requirement 9.2: the `ask` decision of a PreToolUse hook, as one line of JSON. */
export const askDecision = (target: string): string =>
  JSON.stringify({
    hookSpecificOutput: {
      permissionDecision: "ask",
      permissionDecisionReason: `Trick or Test: this command can write into locked files (${target}). Allow it only if it changes no locked test.`,
    },
  });

/** Requirement 9.5: a call denied because of an Own_File, or a command that runs the refresh. */
export const ownFileDenial = (path: string): string =>
  `BLOCKED by Trick or Test: ${path} belongs to the lock, so this tool call was not run. Only a person changes the files of the lock. Do not try another way to change it. Stop and tell the person what you needed to change and why.`;

/** Requirement 9.5 with the word `lock:refresh` in place of the path (Requirement 4.4). */
export const refreshDenial = (): string => ownFileDenial("lock:refresh");

/** Requirement 9.6: printed by the Launcher when the built `lock-notice` is missing. */
export const LAUNCHER_NOT_BUILT_LINE =
  'TRICK OR TEST: the lock is off until "npm run build" has run.';

/** Requirement 9.7: the three texts of the Refresh_Command. */
export const REFRESH_REFUSED_AGENT_SHELL =
  'Refused: the lock cannot be refreshed from an agent\'s shell (KIRO_SESSION_ID or AI_AGENT is set). If you are a person, run "npm run lock:refresh" in a terminal outside Kiro, or in one where those variables are not set.';
export const REFRESH_REFUSED_NO_TERMINAL =
  'Refused: "npm run lock:refresh" must be run by a person in a terminal. If you are a person, run it in a terminal outside Kiro.';
export const REFRESH_PROMPT = "Type the word lock to write the new manifest:";

/** Requirement 9.10: the line of the Notice_Hook after the Manifest_Copy was adopted. */
export const ADOPTION_LINE =
  "TRICK OR TEST: the lock took the manifest of this checkout as its start, because this clone had no copy of it. If you did not expect this, a person should review trickortest.manifest.json with git before relying on the lock.";

/** Requirement 9.11: printed by the Launcher when the built `lock-notice` fails to load. */
export const LAUNCHER_LOAD_FAILED_LINE =
  'TRICK OR TEST: the lock is off because its built hook failed to load. Run "npm ci" and "npm run build".';

/** Requirement 9.12: the Blocked message of the manifest cause (rows 2, 3 and 5). */
export const MANIFEST_BLOCKED_MESSAGE =
  'BLOCKED by Trick or Test: the manifest of this checkout changed since the last refresh (for example after "git pull" or a branch switch, or because something rewrote it), or the manifest or its copy cannot be read. The lock changed no file. Every write tool call and every shell command is denied until a person acts. Stop and tell the person: review the change to trickortest.manifest.json, then run "npm run lock:refresh" in a terminal outside Kiro to accept it, or put the manifest back with git.';

/** Requirement 9.13: the Blocked message of the no-manifest cause (rows 6 and 7). */
export const NO_MANIFEST_BLOCKED_MESSAGE =
  'BLOCKED by Trick or Test: the lock has no usable manifest, because trickortest.manifest.json and its copy are both missing or cannot be read. The lock changed no file. Every write tool call and every shell command is denied until a person acts. Stop and tell the person: run "npm run lock:refresh" in a terminal outside Kiro to write the manifest, or restore trickortest.manifest.json with git.';

/** Requirement 9.14: the line of the Notice_Hook for `n` calls on which a built hook was off. */
export const launcherOffLine = (n: number): string =>
  `TRICK OR TEST: the lock was off for ${n} hook call(s) because a built hook was missing, failed to load or failed to run. Run "npm ci" and "npm run build".`;

/** Requirement 9.15: `target` is `.trickortest`, `.trickortest/lock` or `git clean -x`. */
export const lockFolderDenial = (target: string): string =>
  `BLOCKED by Trick or Test: ${target} would delete the folder .trickortest/lock/, so this tool call was not run. The lock keeps its files in .trickortest/lock/. Delete the other folders of .trickortest/ by name.`;

export type BlockedCause = "file" | "manifest" | "no-manifest";

/** Requirement 9.4: the paths ascending, each once, separated by a comma and a space (6.9). */
const fileBlockedMessage = (paths: readonly string[]): string =>
  `BLOCKED by Trick or Test: the locked file(s) ${[...new Set(paths)].sort().join(", ")} differ from the manifest or cannot be used, and the lock could not restore them. Every write tool call and every shell command is denied until a person acts. Stop and tell the person: restore the file(s) from git or from the lock store, then run "npm run lock:refresh" in a terminal outside Kiro.`;

/** The Blocked message of a cause: Requirement 9.4, 9.12 or 9.13. */
export const blockedMessage = (state: {
  readonly cause: BlockedCause;
  readonly paths: readonly string[];
}): string => {
  switch (state.cause) {
    case "file":
      return fileBlockedMessage(state.paths);
    case "manifest":
      return MANIFEST_BLOCKED_MESSAGE;
    case "no-manifest":
      return NO_MANIFEST_BLOCKED_MESSAGE;
  }
};

/** The `block` decision of a Stop hook (Fact 5), as one line of JSON (Requirement 7.2, 7.12). */
export const stopBlockDecision = (reason: string): string =>
  JSON.stringify({ decision: "block", reason });
