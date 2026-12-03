// The Entry_Point of Layers 3 and 5 at Stop, the Stop_Hook (agent-guard Requirement 8). Kiro
// starts it through the Launcher; its work is in lock/shell/stop.ts, which catches every error.
import { runEntryPoint } from "../lock/shell/run-entry.js";
import { mainStop } from "../lock/shell/stop.js";

void runEntryPoint(mainStop);
