import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { lockConfigSchema } from "trick-or-test/report";
import { describe, expect, it } from "vitest";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const templates = join(root, "packages", "engine", "templates");

const INSTALL_SET = [
  "kiro/agents/smith.md",
  "kiro/agents/hunter.md",
  "kiro/steering/no-fake-tests.md",
  "kiro/steering/mutant-patches.md",
  "kiro/hooks/lock-notice.json",
  "kiro/hooks/lock-post.json",
  "kiro/hooks/lock-pre-shell.json",
  "kiro/hooks/lock-pre-write.json",
  "kiro/hooks/lock-stop.json",
  "kiro/settings/mcp.json",
  "trickortest.lock.json",
];
const HOOKS = ["lock-notice", "lock-post", "lock-pre-shell", "lock-pre-write", "lock-stop"];

/** Every regular file under a folder, as paths with forward slashes relative to it. */
const filesUnder = (folder: string): string[] =>
  readdirSync(folder, { recursive: true, encoding: "utf8" })
    .filter((path) => statSync(join(folder, path)).isFile())
    .map((path) => path.split("\\").join("/"));

const template = (path: string): Buffer => readFileSync(join(templates, path));
const repoFile = (path: string): Buffer => readFileSync(join(root, path));
const json = (bytes: Buffer): unknown => JSON.parse(bytes.toString("utf8"));

describe("the Install_Set in packages/engine/templates/", () => {
  it("3.1 holds exactly the eleven files", () => {
    expect(filesUnder(templates).sort()).toEqual([...INSTALL_SET].sort());
  });

  it.each([
    "agents/smith.md",
    "agents/hunter.md",
    "steering/no-fake-tests.md",
    "steering/mutant-patches.md",
  ])("3.2 kiro/%s is byte-identical to .kiro/%s", (path) => {
    expect(template(`kiro/${path}`).equals(repoFile(`.kiro/${path}`))).toBe(true);
  });

  it.each(HOOKS)(
    "3.3 the hook %s equals the repository's except the path of the Launcher",
    (name) => {
      const ours = json(repoFile(`.kiro/hooks/${name}.json`)) as {
        hooks: { action: { command: string } }[];
      };
      const expected = {
        ...ours,
        hooks: ours.hooks.map((hook) => ({
          ...hook,
          action: {
            ...hook.action,
            command: hook.action.command.replace(
              "packages/engine/launcher/lock-launch.mjs",
              "node_modules/trick-or-test/launcher/lock-launch.mjs",
            ),
          },
        })),
      };
      expect(json(template(`kiro/hooks/${name}.json`))).toEqual(expected);
      expect(JSON.stringify(expected)).toContain(
        `node node_modules/trick-or-test/launcher/lock-launch.mjs ${name}`,
      );
    },
  );

  it("3.3 the quality-gate hook is not in the Install_Set", () => {
    expect(filesUnder(templates).some((path) => path.includes("quality-gate"))).toBe(false);
  });

  it("3.4 the MCP registration starts the installed server with node on the project", () => {
    expect(json(template("kiro/settings/mcp.json"))).toEqual({
      mcpServers: {
        trickortest: {
          command: "node",
          args: ["node_modules/trick-or-test/dist/mcp/server.js", "--project", "."],
          disabled: false,
          autoApprove: [],
        },
      },
    });
  });

  it("3.5 the Lock_Config template parses and locks the test folder of the project", () => {
    const parsed = lockConfigSchema.safeParse(json(template("trickortest.lock.json")));
    expect(parsed.success).toBe(true);
    expect(parsed.data).toEqual({
      schemaVersion: 1,
      projects: [
        {
          path: ".",
          testFolders: ["test"],
          files: ["node_modules/trick-or-test/launcher/lock-launch.mjs"],
        },
      ],
    });
  });

  it.each(INSTALL_SET)("3.6 %s holds no npx, no absolute path and no packages/engine", (path) => {
    const text = template(path).toString("utf8");
    expect(text).not.toMatch(/\bnpx\b/);
    expect(text).not.toMatch(/["'\s(]\/(home|Users|tmp|srv|proj)\/|[A-Za-z]:\\/);
    expect(text).not.toContain("packages/engine");
  });
});
