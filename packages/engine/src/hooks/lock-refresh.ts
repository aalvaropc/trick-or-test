// The Refresh_Command `npm run lock:refresh` (agent-guard Requirement 2). A person runs it in a
// terminal; no hook and not the Launcher starts it. Its work is in lock/shell/refresh.ts.
import { createInterface } from "node:readline";
import { runRefresh } from "../lock/shell/refresh.js";
import { writeAll } from "../lock/shell/run-entry.js";

/** One line typed by the person, or `undefined` when STDIN ends first. */
const readLine = (): Promise<string | undefined> =>
  new Promise((resolve) => {
    const lines = createInterface({ input: process.stdin, terminal: false });
    let answered = false;
    lines.once("line", (line) => {
      answered = true;
      lines.close();
      resolve(line);
    });
    lines.once("close", () => {
      if (!answered) resolve(undefined);
    });
  });

const main = async (): Promise<void> => {
  process.exitCode = await runRefresh({
    lockRoot: process.cwd(),
    env: process.env,
    stdinIsTTY: process.stdin.isTTY === true,
    stdoutIsTTY: process.stdout.isTTY === true,
    readLine,
    write: (text) => writeAll(1, text),
    writeError: (text) => writeAll(2, text),
  });
};

void main();
