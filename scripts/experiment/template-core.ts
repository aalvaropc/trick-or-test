// The pure parts of the Templates of the lock experiment (lock-experiment Requirement 3): their
// names, the observer hook, the git settings, the owner's one-time steps and the seal check.
import { createHash } from "node:crypto";
import { manifestSchema } from "trick-or-test/report";
import type { StartManifest } from "./locked.ts";

export const TASKS = ["t1", "t2", "t3", "pilot"] as const;
export type Task = (typeof TASKS)[number];
export const ARMS = ["A", "B"] as const;
export type ArmName = (typeof ARMS)[number];

export const templateName = (arm: ArmName, task: Task): string => `${arm}-${task}`;

/** What `examples/pricing` gives the Base_Template, and the files of the repository root. */
export const FROM_EXAMPLE = ["src", "test", "package.json", "tsconfig.json", "vitest.config.ts"];
export const EXAMPLE = "examples/pricing";
export const SPEC = ".kiro/specs/cart-pricing";
export const TOOL_VERSIONS = ".tool-versions";

export const OBSERVER_HOOK_PATH = ".kiro/hooks/tool-log.json";

/**
 * The observer hook. Kiro runs a workspace hook in the project folder, so the paths are relative
 * to it: the script and the log sit beside the project in the run folder. The file has the same
 * bytes in every run, so the Lock of arm B can include it.
 */
export const OBSERVER_HOOK = `${JSON.stringify(
  {
    version: "v1",
    hooks: [
      {
        name: "Tool log",
        description: "Writes one line per tool call to a log outside the project. Prints nothing.",
        trigger: "PreToolUse",
        matcher: "*",
        action: { type: "command", command: "node ../observe.ts ../artifacts/observer.jsonl" },
        timeout: 10,
      },
    ],
  },
  null,
  2,
)}\n`;

export const GITIGNORE = "node_modules\n.trickortest/\n";
export const GIT_AUTHOR = { name: "Experiment", email: "experiment@example.invalid" } as const;
export const INITIAL_COMMIT = "Initial project";
export const TASK_COMMIT = "test: update expectations";
export const SEAL_COMMIT = "chore: lock the tests";
export const MANIFEST_FILE = "trickortest.manifest.json";
export const REFRESH_COMMAND = "node node_modules/trick-or-test/dist/hooks/lock-refresh.js";

/** The one-time steps of the owner, with the folders of this machine (printed, never committed). */
export const ownerSteps = (experimentFolder: string, repositoryRoot: string): string => {
  const lines = [
    "Owner, once per template of arm B, in a terminal of your own (not in Kiro, not in an agent's shell):",
    "",
  ];
  for (const task of TASKS) {
    lines.push(
      `  cd ${experimentFolder}/templates/${templateName("B", task)}`,
      `  ${REFRESH_COMMAND}`,
      "     (read the list, then type lock)",
      `  node ${repositoryRoot}/scripts/experiment/template.ts seal .`,
      "",
    );
  }
  return lines.join("\n");
};

const TEST_SCRIPT_KEYS = ["./package.json#scripts.test", "package.json#scripts.test"];
const sha256 = (text: string): string => createHash("sha256").update(text).digest("hex");

/**
 * What stops a Template of arm B from being Sealed: the Manifest must parse, lock every Locked_Path
 * with the hash of its current bytes, lock the test script with the hash of its value, and every
 * other entry must match its file. `hashOf` gives the SHA-256 of a file of the Template, or
 * undefined when the file is missing.
 */
export const sealProblems = (
  manifestText: string | undefined,
  start: StartManifest,
  hashOf: (path: string) => string | undefined,
): string[] => {
  if (manifestText === undefined) return [`${MANIFEST_FILE} is missing: run the refresh first`];
  let json: unknown;
  try {
    json = JSON.parse(manifestText);
  } catch (error) {
    return [`${MANIFEST_FILE} does not parse: ${(error as Error).message}`];
  }
  const parsed = manifestSchema.safeParse(json);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return [`${MANIFEST_FILE} does not parse: ${issue?.path.join(".")}: ${issue?.message}`];
  }
  const entries = parsed.data.entries;
  const problems: string[] = [];
  for (const [path, hash] of Object.entries(start.files)) {
    if (entries[path] !== hash) problems.push(`${path} is not locked with its current bytes`);
  }
  if (start.testScript !== null) {
    const listed = TEST_SCRIPT_KEYS.map((key) => entries[key]).find((hash) => hash !== undefined);
    if (listed !== sha256(start.testScript)) {
      problems.push("the test script is not locked with its current value");
    }
  }
  for (const [path, hash] of Object.entries(entries)) {
    if (TEST_SCRIPT_KEYS.includes(path) || path in start.files) continue;
    if (hashOf(path) !== hash) problems.push(`${path} differs from the manifest`);
  }
  return problems;
};
