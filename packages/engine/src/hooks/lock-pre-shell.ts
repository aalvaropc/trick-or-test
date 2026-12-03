// The Entry_Point of Layer 2, the PreToolUse hook of the Shell_Tool (agent-guard Requirement 4).
// Kiro starts it through the Launcher; its work is in lock/shell/pre-shell.ts.
import { mainPreShell } from "../lock/shell/pre-shell.js";
import { runEntryPoint } from "../lock/shell/run-entry.js";

void runEntryPoint(mainPreShell);
