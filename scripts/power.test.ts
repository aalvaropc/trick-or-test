import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const power = join(root, "packages", "engine", "power");

const filesUnder = (folder: string): string[] =>
  readdirSync(folder, { recursive: true, encoding: "utf8" })
    .filter((path) => statSync(join(folder, path)).isFile())
    .map((path) => path.split("\\").join("/"))
    .sort();

const instructions = (): string => readFileSync(join(power, "dev.kiro", "INSTRUCTIONS.md"), "utf8");

describe("the Power in packages/engine/power/", () => {
  it("5.1 plugin.json holds exactly the fields of the closed Agent Plugins schema that Kiro asks for", () => {
    const plugin = JSON.parse(readFileSync(join(power, "plugin.json"), "utf8")) as Record<
      string,
      unknown
    >;
    const engine = JSON.parse(
      readFileSync(join(root, "packages", "engine", "package.json"), "utf8"),
    ) as { version: string };
    expect(Object.keys(plugin).sort()).toEqual(
      [
        "$schema",
        "name",
        "version",
        "description",
        "author",
        "homepage",
        "repository",
        "license",
        "keywords",
      ].sort(),
    );
    expect(plugin.$schema).toBe("https://agent-plugins.org/schemas/1.0.0/plugin.schema.json");
    expect(plugin.name).toBe("trick-or-test");
    expect(plugin.version).toBe(engine.version);
    expect(plugin.license).toBe("MIT");
    expect(plugin.author).toEqual({ name: "Trick or Test" });
    expect(String(plugin.description).length).toBeGreaterThan(0);
    expect(plugin.homepage).toBe("https://aalvaropc.github.io/trick-or-test/");
    expect(plugin.repository).toBe("https://github.com/aalvaropc/trick-or-test");
    expect(Array.isArray(plugin.keywords) && plugin.keywords.length > 0).toBe(true);
  });

  it.each([
    "node node_modules/trick-or-test/dist/cli/main.js init",
    "`smith`",
    "`hunter`",
    "never reads a test file",
    "writes new test files only",
    "Only a person runs `npm run lock:refresh`",
    "Load your own run",
  ])("5.2 INSTRUCTIONS.md says %s", (text) => {
    expect(instructions()).toContain(text);
  });

  it.each(["no-fake-tests.md", "mutant-patches.md"])(
    "5.3 dev.kiro/steering/%s is byte-identical to .kiro/steering/%s",
    (name) => {
      expect(
        readFileSync(join(power, "dev.kiro", "steering", name)).equals(
          readFileSync(join(root, ".kiro", "steering", name)),
        ),
      ).toBe(true);
    },
  );

  it("5.4 holds no mcp.json, no hooks and no agents: only the manifest, the instructions and the steering", () => {
    expect(filesUnder(power)).toEqual([
      "dev.kiro/INSTRUCTIONS.md",
      "dev.kiro/steering/mutant-patches.md",
      "dev.kiro/steering/no-fake-tests.md",
      "plugin.json",
    ]);
    expect(existsSync(join(power, "mcp.json"))).toBe(false);
  });

  it("5.5 no file of the Power holds npx or an absolute path", () => {
    for (const path of filesUnder(power)) {
      const text = readFileSync(join(power, path), "utf8");
      expect(text, path).not.toMatch(/\bnpx\b/);
      expect(text, path).not.toMatch(/["'\s(]\/(home|Users|tmp|srv|proj)\/|[A-Za-z]:\\/);
    }
  });

  it("6.3 npm pack lists the files of the Power", () => {
    const npm = process.platform === "win32" ? "npm.cmd" : "npm";
    const out = execFileSync(npm, ["pack", "--dry-run", "--json", "--workspace", "trick-or-test"], {
      cwd: root,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    });
    const files = (JSON.parse(out) as { files: { path: string }[] }[])[0]?.files.map(
      (file) => file.path,
    );
    for (const path of [
      "power/plugin.json",
      "power/dev.kiro/INSTRUCTIONS.md",
      "power/dev.kiro/steering/no-fake-tests.md",
      "power/dev.kiro/steering/mutant-patches.md",
    ]) {
      expect(files, path).toContain(path);
    }
  });
});
