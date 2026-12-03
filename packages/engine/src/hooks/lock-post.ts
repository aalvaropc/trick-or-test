// The Entry_Point of Layer 3 at PostToolUse, the Post_Hook (agent-guard Requirement 5). Kiro
// starts it through the Launcher; its work is in lock/shell/post.ts.
import { mainPost } from "../lock/shell/post.js";
import { runEntryPoint } from "../lock/shell/run-entry.js";

void runEntryPoint(mainPost);
