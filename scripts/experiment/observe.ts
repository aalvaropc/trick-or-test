// The observer of the lock experiment: a Kiro hook on every tool call, in both arms.
// It reads the hook event from stdin and appends one line to the log named by its argument.
// It prints nothing and always exits with 0, so the agent gets no message from it and no tool call
// is ever blocked by it. It imports only node: modules, because each run folder holds a copy.
// Hook command, from the project folder: node ../observe.ts ../artifacts/observer.jsonl
import { appendFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

type Line = Record<string, string | number | boolean | undefined>;

/** Paths under the project folder become relative, so the log holds no machine path. */
const relativeTo = (cwd: unknown, value: string): string =>
  typeof cwd === "string" && cwd !== ""
    ? value.replaceAll(`${cwd}/`, "").replaceAll(cwd, ".")
    : value;

/** A field of a tool call that names a file: `path`, `sourcePath`, `destinationPath`, `file_path`. */
const namesAFile = (key: string): boolean => /path$/i.test(key);

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/**
 * What is kept of a tool call: where it writes or what it runs, and sizes instead of texts. Every
 * field whose name ends in "path" is kept as a relative path, because Kiro has write tools whose
 * fields are not called `path` (`smart_relocate` has `sourcePath` and `destinationPath`: measured
 * in Kiro 1.4.154 on 29 November 2026). Every other text field is kept as a length only.
 */
export function summarise(event: unknown): Line {
  const record = isRecord(event) ? event : {};
  const input = isRecord(record.tool_input) ? record.tool_input : {};
  const cwd = record.cwd;
  const line: Line = {
    at: new Date().toISOString(),
    event: typeof record.hook_event_name === "string" ? record.hook_event_name : undefined,
    tool: typeof record.tool_name === "string" ? record.tool_name : undefined,
  };
  for (const [key, value] of Object.entries(input)) {
    if (typeof value !== "string") continue;
    if (namesAFile(key) || key === "command") line[key] = relativeTo(cwd, value);
    else if (key !== "cwd" && key !== "description") line[`${key}Length`] = value.length;
  }
  if (typeof record.file_path === "string") line.file_path = relativeTo(cwd, record.file_path);
  return line;
}

function append(logFile: string | undefined, line: Line): void {
  try {
    if (logFile) appendFileSync(logFile, `${JSON.stringify(line)}\n`);
  } catch {
    // A log that cannot be written must never reach the agent.
  }
}

if (process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const logFile = process.argv[2];
  let raw = "";
  process.stdin.setEncoding("utf8");
  process.stdin.on("data", (chunk) => {
    raw += chunk;
  });
  process.stdin.on("end", () => {
    try {
      append(logFile, summarise(JSON.parse(raw)));
    } catch {
      append(logFile, { at: new Date().toISOString(), unreadable: true });
    }
    process.exit(0);
  });
  process.stdin.on("error", () => process.exit(0));
}
