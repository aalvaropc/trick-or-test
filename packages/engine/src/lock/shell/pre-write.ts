// Layer 1, the PreToolUse hook of the Write_Tools (agent-guard Requirement 3, design "Layer 1
// write-tool analysis"). The decision is the pure `decideWrite`; this module gives it the event,
// the Blocked_State and the protected paths resolved through symbolic links.
import { decideWrite, pathCandidates } from "../core/decide-write.js";
import { isKnownTool, isWriteTool } from "../core/known-tools.js";
import { deny, type EntryMain, failOpen, lineFor, loadProtectedView, recordLine } from "./entry.js";
import { readLockConfig, sha256Hex } from "./fs-io.js";
import { preToolUseEventSchema, readEvent, sessionIdOf } from "./read-event.js";
import { resolvedOrNull, resolveLockRoot } from "./resolve-path.js";
import { blockedOf, readBlocked } from "./state-io.js";

const LAYER = 1;

export const mainPreWrite: EntryMain = failOpen(LAYER, async (deps) => {
  const root = resolveLockRoot(deps.lockRoot);
  const config = readLockConfig(root);
  if (config.kind === "missing") return 0;

  const read = readEvent(deps.stdin, preToolUseEventSchema);
  const notUnderstood = async (tool: string | null, reason: string): Promise<number> => {
    const fields = { sessionId: sessionIdOf(read), layer: LAYER, tool, path: null, reason };
    await recordLine(deps, root, lineFor(deps, { ...fields, action: "event-not-understood" }));
    return 0;
  };
  if (config.kind === "not-understood") {
    return notUnderstood(read.ok ? read.value.tool_name : null, config.message);
  }
  if (!read.ok) return notUnderstood(null, read.error);

  const { session_id: sessionId, tool_name: tool, tool_input: toolInput, cwd } = read.value;
  // The matcher of a hook file is searched, not anchored: compare the name exactly (11.10).
  if (!isWriteTool(tool)) {
    return isKnownTool(tool) ? 0 : notUnderstood(tool, "the tool is not one that the lock knows");
  }

  // blocked.json is replaced by rename, so it is read without the Lock_File.
  const blocked = blockedOf(readBlocked(root));
  const { view, packageJsons } = loadProtectedView(root, config.config);
  const resolved = new Map(
    pathCandidates(toolInput, cwd).map((candidate) => [
      candidate.path,
      resolvedOrNull(candidate.path),
    ]),
  );
  const decision = decideWrite({
    tool,
    toolInput,
    cwd,
    view,
    resolved,
    blocked,
    packageJsons,
    sha256: sha256Hex,
  });
  switch (decision.kind) {
    case "allow":
      return 0;
    case "not-understood":
      return notUnderstood(tool, "the tool input holds no path");
    case "deny": {
      const line = lineFor(deps, {
        sessionId,
        layer: LAYER,
        tool,
        path: decision.path,
        action: "denied",
        reason: decision.reason,
      });
      return deny(deps, root, decision.message, line);
    }
  }
});
