// The Entry_Point of Layers 3 and 4 at UserPromptSubmit, the Notice_Hook (agent-guard
// Requirement 7). Kiro starts it through the Launcher; its work is in lock/shell/notice.ts.
import { mainNotice } from "../lock/shell/notice.js";
import { runEntryPoint } from "../lock/shell/run-entry.js";

void runEntryPoint(mainNotice);
