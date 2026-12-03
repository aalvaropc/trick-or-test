import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const SRC = fileURLToPath(new URL("../../../src", import.meta.url));
const LOCK = join(SRC, "lock");
const SHELL = join(LOCK, "shell");

const sourceFiles = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory()
      ? sourceFiles(join(dir, entry.name))
      : entry.name.endsWith(".ts")
        ? [join(dir, entry.name)]
        : [],
  );

const SPECIFIER =
  /\b(?:import|export)\b[^"';]*?\bfrom\s*["']([^"']+)["']|\bimport\s*["']([^"']+)["']|\bimport\(\s*["']([^"']+)["']\s*\)/g;

const specifiers = (file: string): string[] =>
  [...readFileSync(file, "utf8").matchAll(SPECIFIER)].flatMap((m) => {
    const spec = m[1] ?? m[2] ?? m[3];
    return spec === undefined ? [] : [spec];
  });

/** Code lines of a file, without the lines that are only a comment. */
const codeLines = (file: string): string[] =>
  readFileSync(file, "utf8")
    .split("\n")
    .filter((line) => {
      const trimmed = line.trim();
      return !(trimmed.startsWith("//") || trimmed.startsWith("*") || trimmed.startsWith("/*"));
    });

const ALLOWED_REPORT = new Set(["lock-log", "lock-config", "lock-manifest"]);

/** Why a specifier of a Hook_Shell file is not allowed, or undefined when it is (12.1, 12.2). */
const offence = (file: string, spec: string): string | undefined => {
  if (spec.startsWith("node:")) return spec === "node:child_process" ? "runs processes" : undefined;
  if (spec === "zod") return undefined;
  if (!spec.startsWith(".")) return "a package other than zod";
  const target = relative(SRC, join(file, "..", spec)).replace(/\.js$/, "");
  if (target.startsWith("lock/")) return undefined;
  const report = /^report\/(.+)$/.exec(target)?.[1];
  if (report !== undefined && ALLOWED_REPORT.has(report)) return undefined;
  return `a module outside the Lock (${target})`;
};

describe("the Hook_Shell", () => {
  it("12.1 imports only node: built-ins, the Lock's own modules, the three Lock schema files and zod", () => {
    const found = sourceFiles(SHELL).flatMap((file) =>
      specifiers(file).flatMap((spec) => {
        const why = offence(file, spec);
        return why === undefined ? [] : [`${relative(SRC, file)}: ${spec} (${why})`];
      }),
    );
    expect(found).toEqual([]);
  });

  it("12.1 the check rejects the report barrel, another package and an engine module", () => {
    const file = join(SHELL, "x.ts");
    expect(offence(file, "../../report/index.js")).toBeDefined();
    expect(offence(file, "@stryker-mutator/core")).toBeDefined();
    expect(offence(file, "../../core/result.js")).toBeDefined();
    expect(offence(file, "../../report/lock-log.js")).toBeUndefined();
    expect(offence(file, "../core/notice.js")).toBeUndefined();
  });

  it("12.4 never imports node:child_process, so it runs no git and no command from an event", () => {
    expect(offence(join(SHELL, "x.ts"), "node:child_process")).toBeDefined();
    const found = sourceFiles(SHELL).filter((file) =>
      specifiers(file).some((spec) => spec === "node:child_process" || spec === "child_process"),
    );
    expect(found).toEqual([]);
  });

  it("10.3 only lock/shell/clock.ts reads the clock", () => {
    const found = sourceFiles(LOCK)
      .filter((file) => codeLines(file).some((line) => /\bnew Date\(|\bDate\.now\(/.test(line)))
      .map((file) => relative(SRC, file));
    expect(found).toEqual(["lock/shell/clock.ts"]);
  });
});
