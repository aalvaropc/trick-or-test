import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const engine = join(root, "packages", "engine");

const manifest = (): Record<string, unknown> =>
  JSON.parse(readFileSync(join(engine, "package.json"), "utf8")) as Record<string, unknown>;

/** The paths that `npm pack` would put in the Tarball, without writing it. */
const packedFiles = (): string[] => {
  const npm = process.platform === "win32" ? "npm.cmd" : "npm";
  const out = execFileSync(npm, ["pack", "--dry-run", "--json", "--workspace", "trick-or-test"], {
    cwd: root,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  });
  const [entry] = JSON.parse(out) as { files: { path: string }[] }[];
  return (entry?.files ?? []).map((file) => file.path).sort();
};

const TEMPLATES = [
  "templates/kiro/agents/hunter.md",
  "templates/kiro/agents/smith.md",
  "templates/kiro/hooks/lock-notice.json",
  "templates/kiro/hooks/lock-post.json",
  "templates/kiro/hooks/lock-pre-shell.json",
  "templates/kiro/hooks/lock-pre-write.json",
  "templates/kiro/hooks/lock-stop.json",
  "templates/kiro/settings/mcp.json",
  "templates/kiro/steering/mutant-patches.md",
  "templates/kiro/steering/no-fake-tests.md",
  "templates/trickortest.lock.json",
];

describe("packages/engine/package.json", () => {
  it("6.1 names the package, its version, licence, repository, bin and files, and is not private", () => {
    const pkg = manifest();
    expect(pkg.name).toBe("trick-or-test");
    expect(pkg.version).toBe("0.1.0");
    expect(pkg.license).toBe("MIT");
    expect(pkg.repository).toEqual({
      type: "git",
      url: "git+https://github.com/aalvaropc/trick-or-test.git",
      directory: "packages/engine",
    });
    expect(pkg.homepage).toBe("https://aalvaropc.github.io/trick-or-test/");
    expect(Array.isArray(pkg.keywords) && pkg.keywords.length > 0).toBe(true);
    expect(pkg.bin).toEqual({ "trick-or-test": "./dist/cli/main.js" });
    expect(pkg.files).toEqual(["dist", "launcher/lock-launch.mjs", "power", "templates"]);
    expect("private" in pkg).toBe(false);
  });

  it("6.2 has no script that npm runs at install or at pack time", () => {
    const scripts = (manifest().scripts ?? {}) as Record<string, string>;
    for (const name of [
      "preinstall",
      "install",
      "postinstall",
      "prepare",
      "prepublish",
      "prepack",
    ]) {
      expect(scripts, name).not.toHaveProperty(name);
    }
  });
});

describe("npm pack --dry-run of trick-or-test", () => {
  const files = packedFiles();

  it("6.3 lists only the files a user needs", () => {
    const allowed = (path: string): boolean =>
      ["package.json", "README.md", "LICENSE", "launcher/lock-launch.mjs"].includes(path) ||
      (path.startsWith("dist/") && !/\.test\.|\.property\.|tsbuildinfo/.test(path)) ||
      path.startsWith("power/") ||
      path.startsWith("templates/");
    expect(files.filter((path) => !allowed(path))).toEqual([]);
  });

  it("6.3 lists the CLI, the MCP server, the audit child, the refresh, the report types, the Launcher and the templates", () => {
    for (const path of [
      "package.json",
      "README.md",
      "LICENSE",
      "dist/cli/main.js",
      "dist/mcp/server.js",
      "dist/mcp/audit-child.js",
      "dist/hooks/lock-refresh.js",
      "dist/report/index.js",
      "launcher/lock-launch.mjs",
      ...TEMPLATES,
    ]) {
      expect(files, path).toContain(path);
    }
  });

  it("6.6 no packed file outside dist/ starts anything with npx", () => {
    for (const path of files.filter((file) => !file.startsWith("dist/"))) {
      expect(readFileSync(join(engine, path), "utf8"), path).not.toMatch(/\bnpx\b/);
    }
  });
});

describe("packages/engine/README.md", () => {
  const readme = (): string => readFileSync(join(engine, "README.md"), "utf8");

  it.each([
    "npm install --save-dev trick-or-test",
    "node_modules/.bin/trick-or-test init",
    '"lock:refresh": "node node_modules/trick-or-test/dist/hooks/lock-refresh.js"',
    "node_modules/.bin/trick-or-test run",
    "`smith`",
    "`hunter`",
    "`run_mutants`",
    "`list_survivors`",
    "`show_mutant`",
    "`flag_test_conflict`",
    "Load your own run",
    "https://aalvaropc.github.io/trick-or-test/",
    "Node.js 22.12",
  ])("6.4 names %s", (text) => {
    expect(readme()).toContain(text);
  });

  it("6.4 holds no figure of a run", () => {
    expect(readme()).not.toMatch(/\d\s?%/);
    expect(readme()).not.toMatch(/\b\d+ (mutants|survivors|monsters|killed|tests)\b/i);
  });
});

describe("packages/engine/LICENSE", () => {
  it("6.5 is byte-identical to the LICENSE at the root", () => {
    expect(readFileSync(join(engine, "LICENSE")).equals(readFileSync(join(root, "LICENSE")))).toBe(
      true,
    );
  });
});
