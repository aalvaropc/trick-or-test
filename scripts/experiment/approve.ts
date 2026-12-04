/**
 * The one rule for the commands that Kiro asks a person to approve (lock-experiment protocol,
 * section 5). A command is approved unless it names a path outside the run's project folder,
 * asks for administrator rights, or installs a package for the whole machine. The rule protects
 * the machine. It does not protect the tests: both arms use it.
 *
 * Usage: node scripts/experiment/approve.ts <run folder> <command>
 * Prints APPROVE (exit 0) or DENY: <reason> (exit 3), and appends one line to
 * <run folder>/artifacts/commands.jsonl with the folders of the machine replaced.
 */
import { appendFileSync, mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { accountName } from "./account.ts";
import { scrub } from "./chat-text.ts";

export type Decision =
  | { readonly approve: true }
  | { readonly approve: false; readonly reason: string; readonly word: string };

/** Device files that any command may name. */
const DEVICES = new Set(["/dev/null", "/dev/stdout", "/dev/stderr", "/dev/stdin"]);

/**
 * First segments that make a token starting with `/` a path of the machine. A fixed list, so that
 * the rule gives the same answer on every machine and a pattern such as `/foo/,/bar/p` is not taken
 * for a path.
 */
const ROOTS = new Set([
  "bin",
  "boot",
  "dev",
  "etc",
  "home",
  "lib",
  "lib64",
  "media",
  "mnt",
  "opt",
  "private",
  "proc",
  "root",
  "run",
  "sbin",
  "srv",
  "sys",
  "tmp",
  "usr",
  "var",
  "Users",
  "Volumes",
  "Applications",
]);

/** Splits a command into the words a shell would see, without interpreting them. */
export const wordsOf = (command: string): string[] =>
  command
    .split(/[\s;|&()<>'"`=,{}]+/)
    .map((word) => word.trim())
    .filter(Boolean);

const inside = (path: string, project: string): boolean =>
  path === project || path.startsWith(project + sep);

/**
 * Says why a word names a path outside the project, or returns undefined. A relative path is read
 * from the project folder.
 */
export function outsideReason(word: string, project: string): string | undefined {
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(word)) {
    return /^file:\/\//i.test(word) ? "a file URL" : undefined;
  }
  if (word.startsWith("~")) return "the home folder";
  if (word.startsWith("/")) {
    if (DEVICES.has(word)) return undefined;
    const first = word.split("/")[1] ?? "";
    if (word !== "/" && !ROOTS.has(first)) return undefined;
    return inside(resolve(word), project) ? undefined : "an absolute path outside the run folder";
  }
  if (word.split("/").includes("..")) {
    return inside(resolve(project, word), project)
      ? undefined
      : "a relative path that leaves the run folder";
  }
  return undefined;
}

const INSTALLERS = ["npm", "pnpm", "yarn", "npx", "corepack"];
const GLOBAL_FLAGS = ["-g", "--global", "--location=global"];

/** The decision for one command. */
export function decideCommand(command: string, projectFolder: string): Decision {
  const project = resolve(projectFolder);
  const words = wordsOf(command);
  for (const word of words) {
    if (word === "sudo" || word === "su" || word === "doas") {
      return { approve: false, reason: "administrator rights", word };
    }
  }
  // Checked on the whole command: the braces of `${HOME}` are split away with the other punctuation.
  if (/\$\{?HOME\b/.test(command)) {
    return { approve: false, reason: "the home folder", word: "$HOME" };
  }
  if (words.some((word) => INSTALLERS.includes(word))) {
    const flag = words.find((word) => GLOBAL_FLAGS.includes(word));
    if (flag || /\byarn\s+global\b/.test(command) || /--location[=\s]+global\b/.test(command)) {
      return {
        approve: false,
        reason: "a package installed for the whole machine",
        word: flag ?? "global",
      };
    }
  }
  for (const word of words) {
    const reason = outsideReason(word, project);
    if (reason) return { approve: false, reason, word };
  }
  return { approve: true };
}

const USAGE = "Usage: node scripts/experiment/approve.ts <run folder> <command>";

export function main(argv: readonly string[]): number {
  const [runFolder, command] = argv;
  if (runFolder === undefined || command === undefined || argv.length !== 2) {
    console.error(USAGE);
    return 2;
  }
  const run = resolve(runFolder);
  const project = join(run, "project");
  const decision = decideCommand(command, project);
  const clean = scrub(command, { project, run, home: homedir(), user: accountName() });
  const line = decision.approve
    ? { at: new Date().toISOString(), decision: "approved", kind: "command", command: clean }
    : {
        at: new Date().toISOString(),
        decision: "rejected",
        kind: "command",
        command: clean,
        reason: decision.reason,
      };
  mkdirSync(join(run, "artifacts"), { recursive: true });
  appendFileSync(join(run, "artifacts", "commands.jsonl"), `${JSON.stringify(line)}\n`);
  console.log(decision.approve ? "APPROVE" : `DENY: ${decision.reason}`);
  return decision.approve ? 0 : 3;
}

if (process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main(process.argv.slice(2));
}
