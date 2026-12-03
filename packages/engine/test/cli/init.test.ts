import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { USAGE_TEXT } from "../../src/cli/args.js";
import { createInitDeps, type InitDeps, runInit } from "../../src/cli/init.js";

const engineRoot = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const templates = join(engineRoot, "templates");

const PAIRS: readonly (readonly [string, string])[] = [
  ["kiro/agents/smith.md", ".kiro/agents/smith.md"],
  ["kiro/agents/hunter.md", ".kiro/agents/hunter.md"],
  ["kiro/steering/no-fake-tests.md", ".kiro/steering/no-fake-tests.md"],
  ["kiro/steering/mutant-patches.md", ".kiro/steering/mutant-patches.md"],
  ["kiro/hooks/lock-notice.json", ".kiro/hooks/lock-notice.json"],
  ["kiro/hooks/lock-post.json", ".kiro/hooks/lock-post.json"],
  ["kiro/hooks/lock-pre-shell.json", ".kiro/hooks/lock-pre-shell.json"],
  ["kiro/hooks/lock-pre-write.json", ".kiro/hooks/lock-pre-write.json"],
  ["kiro/hooks/lock-stop.json", ".kiro/hooks/lock-stop.json"],
  ["kiro/settings/mcp.json", ".kiro/settings/mcp.json"],
  ["trickortest.lock.json", "trickortest.lock.json"],
];

/** Every regular file under a folder, relative to it, sorted. */
const filesUnder = (folder: string): string[] =>
  readdirSync(folder, { recursive: true, encoding: "utf8" })
    .filter((path) => statSync(join(folder, path)).isFile())
    .map((path) => path.split("\\").join("/"))
    .sort();

let project: string;
let out: string[];
let errors: string[];

const deps = (overrides: Partial<InitDeps> = {}): InitDeps =>
  createInitDeps({
    cwd: project,
    stdout: (text) => out.push(text),
    stderr: (text) => errors.push(text),
    ...overrides,
  });

beforeEach(() => {
  project = realpathSync.native(mkdtempSync(join(tmpdir(), "tot-init-")));
  out = [];
  errors = [];
});

afterEach(() => {
  rmSync(project, { recursive: true, force: true });
});

describe("trick-or-test init", () => {
  it("4.1 writes every file of the Install_Set with the bytes of its template", async () => {
    expect(await runInit([], deps())).toBe(0);
    expect(filesUnder(project)).toEqual(PAIRS.map(([, target]) => target).sort());
    for (const [source, target] of PAIRS) {
      expect(
        readFileSync(join(project, target)).equals(readFileSync(join(templates, source))),
        target,
      ).toBe(true);
    }
    expect(errors).toEqual([]);
  });

  it("4.1 writes into the folder named by --project, relative to the working directory", async () => {
    mkdirSync(join(project, "app"));
    expect(await runInit(["--project", "app"], deps())).toBe(0);
    expect(existsSync(join(project, "app", ".kiro", "agents", "hunter.md"))).toBe(true);
    expect(existsSync(join(project, ".kiro"))).toBe(false);
  });

  it("4.2 leaves an existing file unchanged and lists it as skipped", async () => {
    mkdirSync(join(project, ".kiro", "settings"), { recursive: true });
    writeFileSync(join(project, ".kiro", "settings", "mcp.json"), '{"mcpServers":{}}\n');
    expect(await runInit([], deps())).toBe(0);
    expect(readFileSync(join(project, ".kiro", "settings", "mcp.json"), "utf8")).toBe(
      '{"mcpServers":{}}\n',
    );
    const text = out.join("");
    expect(text).toContain("Skipped (already there):\n  .kiro/settings/mcp.json\n");
    expect(text).toContain(
      '  3. Add the server trickortest to .kiro/settings/mcp.json: {"command": "node", "args": ["node_modules/trick-or-test/dist/mcp/server.js", "--project", "."], "disabled": false, "autoApprove": []}\n',
    );
  });

  it("4.2 a second run skips every file and changes nothing", async () => {
    await runInit([], deps());
    const before = PAIRS.map(([, target]) => readFileSync(join(project, target)));
    out = [];
    expect(await runInit([], deps())).toBe(0);
    PAIRS.forEach(([, target], index) => {
      expect(readFileSync(join(project, target)).equals(before[index] as Buffer)).toBe(true);
    });
    expect(out.join("")).toMatch(
      /^Wrote:\n {2}\(none\)\nSkipped \(already there\):\n {2}\.kiro\/agents\/smith\.md\n/,
    );
  });

  it("4.3 prints the written paths in the order of the plan, then the next steps", async () => {
    await runInit([], deps());
    expect(out.join("")).toBe(
      `Wrote:
  .kiro/agents/smith.md
  .kiro/agents/hunter.md
  .kiro/steering/no-fake-tests.md
  .kiro/steering/mutant-patches.md
  .kiro/hooks/lock-notice.json
  .kiro/hooks/lock-post.json
  .kiro/hooks/lock-pre-shell.json
  .kiro/hooks/lock-pre-write.json
  .kiro/hooks/lock-stop.json
  .kiro/settings/mcp.json
  trickortest.lock.json
Skipped (already there):
  (none)

Next steps:
  1. Add this script to the package.json of the project, then run it yourself in a terminal (never from an agent) after your tests are committed:
     "lock:refresh": "node node_modules/trick-or-test/dist/hooks/lock-refresh.js"
  2. Keep your spec in .kiro/specs/<name>/requirements.md.
`,
    );
  });

  it("4.5 refuses an unknown option and writes nothing", async () => {
    expect(await runInit(["--spec", "cart"], deps())).toBe(1);
    expect(errors.join("")).toContain("Unknown option: --spec");
    expect(errors.join("")).toContain(USAGE_TEXT);
    expect(filesUnder(project)).toEqual([]);
  });

  it("4.5 refuses --project without a value and writes nothing", async () => {
    expect(await runInit(["--project"], deps())).toBe(1);
    expect(errors.join("")).toContain("Missing value for option --project");
    expect(filesUnder(project)).toEqual([]);
  });

  it("4.5 refuses a project folder that does not exist and writes nothing", async () => {
    expect(await runInit(["--project", "nope"], deps())).toBe(1);
    expect(errors.join("")).toBe("The project folder does not exist: nope\n");
    expect(filesUnder(project)).toEqual([]);
  });

  it("4.5 refuses a project path that names a file", async () => {
    writeFileSync(join(project, "file.txt"), "x");
    expect(await runInit(["--project", "file.txt"], deps())).toBe(1);
    expect(errors.join("")).toBe("The project folder does not exist: file.txt\n");
  });

  it("4.6 names the Target_Path of a failing write and exits with 1", async () => {
    const real = deps();
    const failing = deps({
      writeFile: async (path, bytes) => {
        if (path.endsWith("lock-post.json")) throw new Error("disk full");
        await real.writeFile(path, bytes);
      },
    });
    expect(await runInit([], failing)).toBe(1);
    expect(errors.join("")).toBe("Cannot write .kiro/hooks/lock-post.json: disk full\n");
    expect(existsSync(join(project, ".kiro", "hooks", "lock-notice.json"))).toBe(true);
  });

  it("4.7 never changes the package.json of the project", async () => {
    writeFileSync(join(project, "package.json"), '{ "name": "x" }\n');
    await runInit([], deps());
    expect(readFileSync(join(project, "package.json"), "utf8")).toBe('{ "name": "x" }\n');
  });

  it("4.8 the usage text lists the command init", () => {
    const line = USAGE_TEXT.split("\n").find((l) => l.trim().startsWith("init"));
    expect(line).toBe(
      "  init                Write the agents, steering, lock hooks and MCP registration into a project",
    );
  });

  it("4.1 the built CLI runs init and writes the Install_Set", () => {
    const main = join(engineRoot, "dist", "cli", "main.js");
    const result = spawnSync(process.execPath, [main, "init", "--project", project], {
      encoding: "utf8",
    });
    expect(result.status).toBe(0);
    expect(result.stdout.startsWith("Wrote:\n  .kiro/agents/smith.md\n")).toBe(true);
    expect(filesUnder(project)).toEqual(PAIRS.map(([, target]) => target).sort());
  });
});
