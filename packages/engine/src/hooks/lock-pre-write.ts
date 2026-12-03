// The Entry_Point of Layer 1, the PreToolUse hook of the Write_Tools (agent-guard Requirement 3).
// Kiro starts it through the Launcher; its work is in lock/shell/pre-write.ts.
import { mainPreWrite } from "../lock/shell/pre-write.js";
import { runEntryPoint } from "../lock/shell/run-entry.js";

void runEntryPoint(mainPreWrite);
