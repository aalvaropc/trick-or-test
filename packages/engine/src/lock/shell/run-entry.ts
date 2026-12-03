// Hands the hook process to the `main` of an Entry_Point: STDIN read to the end with the async
// iterator of process.stdin, the working directory as the Lock_Root, output written with
// writeSync to file descriptors 1 and 2, and the exit code set with process.exitCode, never
// with process.exit(), so that no output is cut off on a pipe (design, "Launcher", step 6).
import { writeSync } from "node:fs";
import { systemClock } from "./clock.js";
import type { EntryMain } from "./entry.js";

const errorCode = (error: unknown): string | undefined =>
  (error as { readonly code?: string } | undefined)?.code;

/** Writes all of the text, retrying a pipe that is full for the moment. */
export const writeAll = (fd: number, text: string): void => {
  const bytes = Buffer.from(text, "utf8");
  let offset = 0;
  let retries = 0;
  while (offset < bytes.length) {
    try {
      offset += writeSync(fd, bytes, offset);
    } catch (error) {
      if (errorCode(error) !== "EAGAIN" || retries >= 10_000) return;
      retries += 1;
    }
  }
};

export const runEntryPoint = async (main: EntryMain): Promise<void> => {
  const chunks: Buffer[] = [];
  for await (const chunk of process.stdin) {
    chunks.push(typeof chunk === "string" ? Buffer.from(chunk, "utf8") : (chunk as Buffer));
  }
  process.exitCode = await main({
    stdin: Buffer.concat(chunks),
    lockRoot: process.cwd(),
    env: process.env,
    clock: systemClock,
    stdout: (text) => writeAll(1, text),
    stderr: (text) => writeAll(2, text),
  });
};
