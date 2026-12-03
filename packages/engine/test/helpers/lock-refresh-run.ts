// Runs the Refresh_Command in the test process through `runRefresh`, with plain values for the
// environment, the two terminal flags and the answer, and collects what it prints.
import type { LockFileTimings } from "../../src/lock/shell/lock-file.js";
import { runRefresh } from "../../src/lock/shell/refresh.js";

export interface RefreshRun {
  readonly code: number;
  readonly stdout: string;
  readonly stderr: string;
  /** How many times the command read a line from STDIN. */
  readonly reads: number;
}

export interface RefreshOptions {
  /** The whole environment of the command; `{}` when absent (no agent variable). */
  readonly env?: Readonly<Record<string, string | undefined>>;
  readonly stdinIsTTY?: boolean;
  readonly stdoutIsTTY?: boolean;
  /** The line the person types; `undefined` for the end of STDIN. Default `lock`. */
  readonly answer?: string | undefined;
  readonly timings?: LockFileTimings;
}

export const refreshIn = async (
  root: string,
  options: RefreshOptions = {},
): Promise<RefreshRun> => {
  let stdout = "";
  let stderr = "";
  let reads = 0;
  const answer = "answer" in options ? options.answer : "lock";
  const code = await runRefresh({
    lockRoot: root,
    env: options.env ?? {},
    stdinIsTTY: options.stdinIsTTY ?? true,
    stdoutIsTTY: options.stdoutIsTTY ?? true,
    readLine: async () => {
      reads += 1;
      return answer;
    },
    write: (text) => {
      stdout += text;
    },
    writeError: (text) => {
      stderr += text;
    },
    ...(options.timings === undefined ? {} : { timings: options.timings }),
  });
  return { code, stdout, stderr, reads };
};
