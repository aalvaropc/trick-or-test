// Layer 2, the PreToolUse hook of the Shell_Tool (agent-guard Requirement 4, design "Layer 2
// command analysis"). The analysis is the pure `targetWords`, `classifyCommand` and
// `decideShell`; this module resolves the target words through symbolic links in between. It
// never runs the command or any part of it (Requirement 4.6, 12.4).
import { lstatSync } from "node:fs";
import { type CommandView, targetWords } from "../core/command-classifier.js";
import { commandBase, decideShell } from "../core/decide-shell.js";
import { isKnownTool, isShellTool } from "../core/known-tools.js";
import { deny, type EntryMain, failOpen, lineFor, loadProtectedView, recordLine } from "./entry.js";
import { readLockConfig } from "./fs-io.js";
import { preToolUseEventSchema, readEvent, sessionIdOf } from "./read-event.js";
import { resolvedOrNull, resolveLockRoot } from "./resolve-path.js";
import { blockedOf, readBlocked } from "./state-io.js";

const LAYER = 2;

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isDirectory = (path: string): boolean => {
  try {
    return lstatSync(path).isDirectory();
  } catch {
    return false;
  }
};

export const mainPreShell: EntryMain = failOpen(LAYER, async (deps) => {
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
  if (!isShellTool(tool)) {
    return isKnownTool(tool) ? 0 : notUnderstood(tool, "the tool is not one that the lock knows");
  }

  // blocked.json is replaced by rename, so it is read without the Lock_File.
  const blocked = blockedOf(readBlocked(root));
  const input = isRecord(toolInput) ? toolInput : {};
  const command = input.command;
  const resolved = new Map<string, string | null>();
  const dirs = new Set<string>();
  if (blocked === undefined) {
    for (const word of targetWords(command, commandBase(cwd, input.cwd))) {
      const path = resolvedOrNull(word.path);
      resolved.set(word.path, path);
      if (path !== null && isDirectory(path)) dirs.add(path);
    }
  }
  const { view } = loadProtectedView(root, config.config);
  const commandView: CommandView = { ...view, dirs, resolved };
  const decision = decideShell({
    command,
    eventCwd: cwd,
    toolInputCwd: input.cwd,
    view: commandView,
    blocked,
  });
  const line = (action: "denied" | "asked", path: string | null, reason: string) =>
    lineFor(deps, { sessionId, layer: LAYER, tool, path, action, reason });
  switch (decision.kind) {
    case "allow":
      return 0;
    case "not-understood":
      return notUnderstood(tool, "the command is missing or not a string");
    case "deny":
      return deny(deps, root, decision.message, line("denied", decision.path, decision.reason));
    case "ask":
      // An ask is an allowed call for the Pending_Notice: it stays stored (Requirement 7.10).
      deps.stdout(`${decision.output}\n`);
      await recordLine(deps, root, line("asked", decision.target, decision.reason));
      return 0;
  }
});
