import { cpSync, existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { makeTempDir, removeTempDir } from "../helpers/lock-temp-dir.js";

const ENGINE = fileURLToPath(new URL("../..", import.meta.url));
const DIST = join(ENGINE, "dist");
const SRC = join(ENGINE, "src");
const REPO = resolve(ENGINE, "..", "..");

const requireBuild = (): void => {
  if (!existsSync(join(DIST, "hooks", "lock-post.js"))) {
    throw new Error("run npm run build -w trick-or-test first");
  }
};

/** Full-line and block comments go first, so that prose never reads as an import. */
const withoutComments = (text: string): string =>
  text
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .filter((line) => !line.trim().startsWith("//"))
    .join("\n");

const SPECIFIER =
  /\b(?:import|export)\b[^"';]*?\bfrom\s*["']([^"']+)["']|\bimport\s*["']([^"']+)["']|\bimport\(\s*["']([^"']+)["']\s*\)/g;

/** Static imports, re-exports and `import()` with a string literal (Requirement 12.7). */
const specifiersOf = (file: string): string[] =>
  [...withoutComments(readFileSync(file, "utf8")).matchAll(SPECIFIER)].flatMap((m) => {
    const spec = m[1] ?? m[2] ?? m[3];
    return spec === undefined ? [] : [spec];
  });

interface Offence {
  readonly entry: string;
  readonly file: string;
  readonly specifier: string;
}

/** True for a built file that a hook may load: the Lock and its three schema files. */
const isLockFile = (path: string): boolean =>
  path.startsWith("lock/") ||
  /^hooks\/lock-[^/]+\.js$/.test(path) ||
  /^report\/lock-[^/]+\.js$/.test(path);

/**
 * Walks the import graph of one built Entry_Point. A specifier passes when it is a node:
 * built-in, `zod` or a `zod/` subpath (not entered), or a relative path to a file of the Lock,
 * which is walked in turn. Anything else is an offence that names the Entry_Point, the file and
 * the specifier.
 */
const walk = (
  dist: string,
  entry: string,
): { files: string[]; targets: string[]; offences: Offence[] } => {
  const seen = new Set<string>();
  const targets = new Set<string>();
  const offences: Offence[] = [];
  const visit = (file: string): void => {
    const at = relative(dist, file);
    if (seen.has(at)) return;
    seen.add(at);
    for (const specifier of specifiersOf(file)) {
      if (specifier.startsWith("node:")) continue;
      if (specifier === "zod" || specifier.startsWith("zod/")) continue;
      if (specifier.startsWith(".")) {
        const target = resolve(dirname(file), specifier);
        targets.add(relative(dist, target));
        if (isLockFile(relative(dist, target)) && existsSync(target)) {
          visit(target);
          continue;
        }
      }
      offences.push({ entry, file: at, specifier });
    }
  };
  visit(join(dist, "hooks", entry));
  return { files: [...seen].sort(), targets: [...targets].sort(), offences };
};

const entries = (dist: string): string[] =>
  readdirSync(join(dist, "hooks"))
    .filter((name) => /^lock-[^/]+\.js$/.test(name))
    .sort();

const sourceFiles = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory()
      ? sourceFiles(join(dir, entry.name))
      : entry.name.endsWith(".ts")
        ? [join(dir, entry.name)]
        : [],
  );

const made: string[] = [];
afterEach(() => {
  for (const dir of made.splice(0)) removeTempDir(dir);
});

describe("the import graph of the built Entry_Points", () => {
  it("12.7 there are six built Entry_Points: the five hooks and the Refresh_Command", () => {
    requireBuild();
    expect(entries(DIST)).toEqual([
      "lock-notice.js",
      "lock-post.js",
      "lock-pre-shell.js",
      "lock-pre-write.js",
      "lock-refresh.js",
      "lock-stop.js",
    ]);
  });

  it("12.1 each reaches only node: built-ins, files of the Lock and zod", () => {
    requireBuild();
    const offences = entries(DIST).flatMap((entry) => walk(DIST, entry).offences);
    expect(offences).toEqual([]);
  });

  it("12.2 none reaches the report barrel or a module of the mutant engine", () => {
    requireBuild();
    for (const entry of entries(DIST)) {
      const { targets } = walk(DIST, entry);
      expect(targets.length).toBeGreaterThan(0);
      expect(targets).not.toContain("report/index.js");
      const engine = targets.filter((path) => /^(core|cli|adapters)\//.test(path));
      expect(engine).toEqual([]);
    }
  });

  it("12.7 no other Entry_Point imports lock-refresh.js", () => {
    requireBuild();
    for (const entry of entries(DIST).filter((name) => name !== "lock-refresh.js")) {
      expect(walk(DIST, entry).files).not.toContain("hooks/lock-refresh.js");
    }
  });

  it("12.7 a forbidden import planted in a copy of a built Entry_Point fails with its Entry_Point, file and specifier", () => {
    requireBuild();
    const copy = makeTempDir("lock-import-graph");
    made.push(copy);
    for (const folder of ["hooks", "lock", "report"]) {
      cpSync(join(DIST, folder), join(copy, folder), { recursive: true });
    }
    const post = join(copy, "hooks", "lock-post.js");
    writeFileSync(post, `import "@stryker-mutator/core";\n${readFileSync(post, "utf8")}`);
    const notice = join(copy, "lock", "shell", "notice.js");
    const barrel = 'export * from "../../report/index.js";\n';
    writeFileSync(notice, `${barrel}${readFileSync(notice, "utf8")}`);
    const stop = join(copy, "hooks", "lock-stop.js");
    const later = 'const later = () => import("../core/report.js");\n';
    writeFileSync(stop, `${later}${readFileSync(stop, "utf8")}`);

    expect(walk(copy, "lock-post.js").offences).toEqual([
      { entry: "lock-post.js", file: "hooks/lock-post.js", specifier: "@stryker-mutator/core" },
    ]);
    expect(walk(copy, "lock-notice.js").offences).toEqual([
      { entry: "lock-notice.js", file: "lock/shell/notice.js", specifier: "../../report/index.js" },
    ]);
    expect(walk(copy, "lock-stop.js").offences).toEqual([
      { entry: "lock-stop.js", file: "hooks/lock-stop.js", specifier: "../core/report.js" },
    ]);
  });

  it("12.7 the walk sees a planted import of lock-refresh.js", () => {
    requireBuild();
    const copy = makeTempDir("lock-import-graph-refresh");
    made.push(copy);
    for (const folder of ["hooks", "lock", "report"]) {
      cpSync(join(DIST, folder), join(copy, folder), { recursive: true });
    }
    const pre = join(copy, "hooks", "lock-pre-write.js");
    writeFileSync(pre, `import "./lock-refresh.js";\n${readFileSync(pre, "utf8")}`);
    expect(walk(copy, "lock-pre-write.js").files).toContain("hooks/lock-refresh.js");
  });
});

describe("the sources of the Lock", () => {
  it("12.3 src/lock/core reads no file, runs no process and reads no process state", () => {
    const found = sourceFiles(join(SRC, "lock", "core")).flatMap((file) => {
      const text = withoutComments(readFileSync(file, "utf8"));
      const reasons = [
        ...specifiersOf(file).filter((s) => s.startsWith("node:")),
        ...(/\bprocess\./.test(text) ? ["process"] : []),
      ];
      return reasons.map((reason) => `${relative(SRC, file)}: ${reason}`);
    });
    expect(found).toEqual([]);
  });

  it("12.8 packages/engine/src imports nothing from apps/ or examples/", () => {
    const workspaces = ["trick-or-test-viewer", "example-pricing"];
    const found = sourceFiles(SRC).flatMap((file) =>
      specifiersOf(file).flatMap((specifier) => {
        if (specifier.startsWith(".")) {
          const target = relative(REPO, resolve(dirname(file), specifier));
          return /^(apps|examples)\//.test(target) ? [`${relative(SRC, file)}: ${specifier}`] : [];
        }
        const name = specifier.split("/")[0] ?? specifier;
        return workspaces.includes(name) ? [`${relative(SRC, file)}: ${specifier}`] : [];
      }),
    );
    expect(found).toEqual([]);
  });
});
