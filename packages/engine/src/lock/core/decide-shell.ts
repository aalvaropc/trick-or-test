// Layer 2: the decision on a Shell_Tool call (agent-guard Requirement 4). It turns the verdict
// of the classifier into the text, the path and the reason that the Entry_Point writes.
import { type CommandView, classifyCommand } from "./command-classifier.js";
import {
  askDecision,
  type BlockedCause,
  blockedMessage,
  lockedFileDenial,
  lockFolderDenial,
  ownFileDenial,
  refreshDenial,
} from "./messages.js";
import { joinPath, normalizePath } from "./posix-path.js";

/**
 * The folder that the paths of a command resolve against (Requirement 4.5): `tool_input.cwd`
 * when it is a non-empty string, joined to the cwd of the event when it is relative (Fact 9);
 * otherwise the cwd of the event.
 */
export const commandBase = (eventCwd: string, toolInputCwd: unknown): string =>
  typeof toolInputCwd === "string" && toolInputCwd !== ""
    ? joinPath(eventCwd, toolInputCwd)
    : normalizePath(eventCwd);

export interface ShellContext {
  readonly command: unknown;
  /** The `cwd` of the Hook_Event. */
  readonly eventCwd: string;
  /** The `cwd` of `tool_input`, as the event holds it. */
  readonly toolInputCwd: unknown;
  readonly view: CommandView;
  readonly blocked: { readonly cause: BlockedCause; readonly paths: readonly string[] } | undefined;
}

export type ShellDecision =
  | { readonly kind: "allow" }
  | {
      readonly kind: "deny";
      /** The text for STDERR. */
      readonly message: string;
      /** The path for the Lock_Log line, relative to the Lock_Root, or `null`. */
      readonly path: string | null;
      readonly reason: string;
    }
  | {
      readonly kind: "ask";
      /** The `ask` JSON for STDOUT (Requirement 9.2). */
      readonly output: string;
      readonly target: string;
      readonly reason: string;
    }
  | { readonly kind: "not-understood" };

/** The Blocked_State denies first (4.14); then the verdict of the classifier decides. */
export const decideShell = (context: ShellContext): ShellDecision => {
  if (context.blocked !== undefined) {
    return {
      kind: "deny",
      message: blockedMessage(context.blocked),
      path: null,
      reason: `blocked: ${context.blocked.cause}`,
    };
  }
  const base = commandBase(context.eventCwd, context.toolInputCwd);
  const verdict = classifyCommand(context.command, base, context.view);
  switch (verdict.kind) {
    case "allow":
    case "not-understood":
      return verdict;
    case "deny":
      return verdict.category === "locked"
        ? {
            kind: "deny",
            message: lockedFileDenial(verdict.path),
            path: verdict.path,
            reason: "command writes a locked file",
          }
        : {
            kind: "deny",
            message: ownFileDenial(verdict.path),
            path: verdict.path,
            reason: "command writes a file of the lock",
          };
    case "deny-refresh":
      return {
        kind: "deny",
        message: refreshDenial(),
        path: null,
        reason: "command runs the refresh command",
      };
    case "deny-lock-folder":
      return {
        kind: "deny",
        message: lockFolderDenial(verdict.target),
        path: verdict.target === "git clean -x" ? null : verdict.target,
        reason: "command deletes the lock folder",
      };
    case "ask":
      return {
        kind: "ask",
        output: askDecision(verdict.target),
        target: verdict.target,
        reason: "command can write into a folder or a pattern that holds locked files",
      };
  }
};
