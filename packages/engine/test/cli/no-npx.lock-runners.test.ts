import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

const SRC = new URL("../../src", import.meta.url).pathname;

const sourceFiles = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory()
      ? sourceFiles(join(dir, entry.name))
      : entry.name.endsWith(".ts")
        ? [join(dir, entry.name)]
        : [],
  );

/** Lines that use `npx` in code (comments skipped) without `--no-install` within 2 lines. */
const bareNpxCalls = (text: string): number[] => {
  const lines = text.split("\n");
  const found: number[] = [];
  lines.forEach((line, index) => {
    const trimmed = line.trim();
    if (trimmed.startsWith("//") || trimmed.startsWith("*") || trimmed.startsWith("/*")) return;
    if (!/\bnpx\b/.test(line)) return;
    const window = lines.slice(index, index + 3).join("\n");
    if (!window.includes("--no-install")) found.push(index + 1);
  });
  return found;
};

// The one exemption. This line is the list of program names that the lock recognises when it
// decides whether a shell command runs the Refresh_Command (agent-guard Requirement 4.4). It is
// data that the classifier compares words with; nothing calls npx there. The exemption names the
// file and the exact trimmed text of the line, so any other line, in that file or elsewhere, is
// still scanned.
const EXEMPT_FILE = "lock/core/command-classifier.ts";
const EXEMPT_LINE =
  'const REFRESH_FILE_RUNNERS: ReadonlySet<string> = new Set(["node", "npx", "tsx", "bun", "deno"]);';

/** The bare npx calls of a file under src/, given by its path relative to src/. */
const offenders = (file: string, text: string): number[] => {
  const lines = text.split("\n");
  return bareNpxCalls(text).filter(
    (n) => !(file === EXEMPT_FILE && (lines[n - 1] ?? "").trim() === EXEMPT_LINE),
  );
};

describe("no npx without --no-install, with the runner list of the lock exempted", () => {
  it("3.18 the scanner flags a bare npx call", () => {
    expect(bareNpxCalls('spawn("npx", ["stryker", "run"]);')).toEqual([1]);
  });

  it("3.18 the scanner accepts npx with --no-install", () => {
    expect(bareNpxCalls('command: "npx",\nargs: ["--no-install", "stryker"],')).toEqual([]);
  });

  it("3.18 the exempted line is not flagged in its own file", () => {
    expect(offenders(EXEMPT_FILE, `// x\n  ${EXEMPT_LINE}\n`)).toEqual([]);
  });

  it("3.18 the exempted text is still flagged in any other file", () => {
    expect(offenders("lock/core/other.ts", EXEMPT_LINE)).toEqual([1]);
    expect(offenders("core/command-classifier.ts", EXEMPT_LINE)).toEqual([1]);
  });

  it("3.18 another npx line in the exempted file is still flagged", () => {
    const text = `${EXEMPT_LINE}\nspawn("npx", ["stryker", "run"]);\n`;
    expect(offenders(EXEMPT_FILE, text)).toEqual([2]);
    expect(offenders(EXEMPT_FILE, `${EXEMPT_LINE.replace("deno", "deno2")}\n`)).toEqual([1]);
  });

  it("3.18 no file in src/ calls npx without --no-install", () => {
    const found = sourceFiles(SRC).flatMap((file) =>
      offenders(relative(SRC, file), readFileSync(file, "utf8")).map((line) => `${file}:${line}`),
    );
    expect(found).toEqual([]);
  });
});
