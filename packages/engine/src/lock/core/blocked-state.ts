// The Blocked_State and its record `blocked.json` (agent-guard Requirement 6 and 7.12).
import { MANIFEST_PATH } from "./lock-paths.js";
import type { BlockedCause } from "./messages.js";

export type BlockedState =
  | { readonly blocked: false }
  | { readonly blocked: true; readonly cause: BlockedCause; readonly paths: readonly string[] };

/** The content of `blocked.json`. */
export interface BlockedRecord {
  readonly schemaVersion: 1;
  readonly cause: BlockedCause;
  readonly paths: readonly string[];
  /** True once the Stop_Hook has delivered the Blocked message of this state (7.12). */
  readonly stopDelivered: boolean;
}

/**
 * The Blocked_State after one Compare_And_Restore run. It has two causes only (6.1): the Manifest
 * and its copy (which wins over a file cause, so its message is the one given) or Locked_Files
 * that could not be restored. Nothing else, such as missing bookkeeping, blocks (6.7).
 */
export const deriveBlockedState = (outcome: {
  readonly manifestCause: "manifest" | "no-manifest" | undefined;
  readonly notRestored: readonly string[];
}): BlockedState => {
  if (outcome.manifestCause !== undefined) {
    return { blocked: true, cause: outcome.manifestCause, paths: [MANIFEST_PATH] };
  }
  if (outcome.notRestored.length === 0) return { blocked: false };
  return { blocked: true, cause: "file", paths: [...new Set(outcome.notRestored)].sort() };
};

/**
 * The record to write after a run, or `undefined` to delete `blocked.json`. A new state, or one
 * whose cause changed, starts with `stopDelivered` false; the same cause keeps the mark (7.12).
 */
export const nextBlockedRecord = (
  previous: BlockedRecord | undefined,
  derived: BlockedState,
): BlockedRecord | undefined => {
  if (!derived.blocked) return undefined;
  const sameState = previous !== undefined && previous.cause === derived.cause;
  return {
    schemaVersion: 1,
    cause: derived.cause,
    paths: derived.paths,
    stopDelivered: sameState ? previous.stopDelivered : false,
  };
};
