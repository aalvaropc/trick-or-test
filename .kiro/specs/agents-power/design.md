# Design Document: Agents, Power and npm Package

## Overview

Three pieces turn the engine of this repository into something another project can use:

1. Two Kiro custom agents in `.kiro/agents/`: `smith` breeds Spec_Mutants from the spec and the source, and `hunter` writes new tests with the four MCP_Tools.
2. An Install_Set in `packages/engine/templates/` and a command `trick-or-test init` that writes it into a project: the two agents, the steering `no-fake-tests.md` and `mutant-patches.md`, the five Lock hooks, a Lock_Config template, and the registration of the MCP server. A Kiro power in `packages/engine/power/` carries the rules and tells the agent how to set the project up.
3. The npm package `trick-or-test` (the workspace `packages/engine`) at version 0.1.0, ready to publish, and the Foreign_Check that installs its Tarball in a folder outside this repository and runs the audit there.

The Power and the Install_Set live inside the Package, so that one `npm install` brings a version of each that matches the engine.

## What the Kiro documentation says

All pages were read on 3 December 2026. Quotes are verbatim and short.

### Custom agents

- https://kiro.dev/docs/custom-agents/ (page updated 12 November 2026):
  - "Workspace agents (project-specific): `.kiro/agents/[name].json` or `.kiro/agents/[name].md`".
  - "Agent configurations support two formats - JSON and Markdown. Both support identical fields."
  - Its capability table marks "Project-level agents (`.kiro/agents/`)" for the IDE and the CLI. A workspace agent is "loaded only if the workspace is trusted".
  - "Nested directories are supported. The agent name is the path relative to the agents directory without the extension". So no other Markdown file may live under `.kiro/agents/`.
- https://kiro.dev/docs/custom-agents/configuration-reference/ (page updated 6 November 2026):
  - "In Markdown, the front matter holds the supported current configuration fields, and the document body is the system prompt."
  - The fields used here: `name` ("optional, derived from filename if not specified"), `description`, `tools` ("The tools available to the agent."), `includeMcpJson` ("When set to `true`, the agent will have access to all MCP servers defined in the global and local configurations"), and `permissions` ("Inline capability-based access control rules.").
  - "To specify a specific tool from an MCP server, use `@server_name/tool_name`".
  - "CLI V3 and IDE 1.0 don't read `toolsSettings`. Use the `permissions` field instead". So no `toolsSettings` and no `allowedTools` here.
  - A rule has `capability`, `match`, `effect` and an optional `exclude`; `match` holds "Glob patterns scoping the rule (file paths for fs, command prefixes for shell, server/tool names for MCP)".
- https://kiro.dev/docs/custom-agents/creating/ (page updated 10 October 2026): a Markdown agent whose front matter holds `tools: ["read", "write", "shell"]` and `permissions:` with `rules:` (capability, match, effect).
- https://kiro.dev/docs/permissions/ (page updated 30 November 2026):
  - Capabilities include `fs_read` and `fs_write`; effects are `allow`, `ask` and `deny` ("block always").
  - An example denies reads by path: `capability: fs_read`, `effect: deny`, `match: ["**/.env", …, "secrets/**", "**/*.pem"]`.
  - "A `deny` rule in any scope blocks the action regardless of `allow` rules elsewhere."
  - `exclude`: "Optional glob patterns that must NOT match - enables "allow everything except X"".
  - "`**` matches across path separators".
  - Its surface table marks the permissions configuration for the IDE and the CLI.
- https://kiro.dev/docs/tools/ (page updated 12 November 2026): the category `read` holds `read_file`, `list_directory`, `file_search` and `grep_search`; `write` holds `fs_write`, `fs_append`, `str_replace` and `delete_file`. "All read tools apply permissions `fs_read` capability rules."

### Powers

- https://kiro.dev/docs/powers/create/ (page updated 29 November 2026):
  - "Every power needs a `plugin.json` manifest." The page lists as required `$schema`, `name`, `version`, `description`, `author` and `keywords`, and as optional `homepage`, `repository` and `license`.
  - "Powers follow the Agent Plugins specification".
  - "Kiro reads two things from a `dev.kiro/` directory at the power root": `INSTRUCTIONS.md` ("Kiro reads it when the power activates and gives it to the agent as the power's documentation") and `dev.kiro/steering/*.md`.
  - "A power's steering files apply only while that power is installed and activated. They do not change the workspace's own `.kiro/steering/` directory."
  - The example `mcp.json` of a power uses `"type": "stdio"`, `command`, `args` and `env`.
- https://kiro.dev/docs/powers/installation/ (page updated 18 November 2026): "Powers panel → **Add Custom Power**", "Select **Import power from a folder**", "Select power directory containing plugin.json or POWER.md", "Click **Install**". A repository URL that points to a folder works too.
- https://agent-plugins.org/specification (version 1.0.0, no date shown):
  - "Agent Plugins v1 defines exactly two component types: **skills** and **MCP servers**."
  - "Other proposed component types — such as commands, hooks, agents, rules, and LSP servers — remain too client-specific …".
  - For a stdio server: "When `cwd` is omitted, clients MUST use the plugin root as the subprocess working directory." Command arguments "are opaque strings", and the only placeholders are `${PLUGIN_ROOT}` and `${PLUGIN_DATA}`.
  - `plugin.json` is a closed object: "the only permitted top-level fields are `$schema`, `name`, `version`, `description`, `author`, `homepage`, `repository`, `license`, `keywords`, and `extensions`." `author` "MAY contain only the `name`, `email`, and `url` fields."
- https://kiro.dev/docs/mcp/configuration/ (page updated 27 November 2026): a local server has `command`, `args`, `env`, `disabled`, `autoApprove` and `disabledTools`. The working directory of a workspace server is not documented.

### Why the Power holds no `mcp.json`, no hooks and no agents (Requirement 5.4)

- **No `mcp.json`.** A power's server starts in the plugin root, and its `args` are opaque strings with only `${PLUGIN_ROOT}` and `${PLUGIN_DATA}` as placeholders. Neither names the project, so a power's server cannot be given `--project`. The Init_Command registers the server in the project's `.kiro/settings/mcp.json` instead, the file that the MCP server of this repository uses (spec `mcp-server`, Requirement 1.4).
- **No hooks.** Agent Plugins leaves hooks out of v1, and Kiro documents no hook folder in a power. The Lock hooks must be workspace hooks under `.kiro/hooks/`, where ADR 0007 measured them, so the Init_Command writes them there.
- **No agents.** Kiro documents no agent folder in a power. The Init_Command writes the two agents to `.kiro/agents/`, the documented workspace location.

The Power keeps what Kiro documents for a power: `plugin.json`, `dev.kiro/INSTRUCTIONS.md` and `dev.kiro/steering/`.

## Not measured, and how the coordinator checks each point in Kiro

| Point | How to check it in Kiro |
| --- | --- |
| Whether the IDE honours the `fs_read` deny of `smith` on a path. The documentation has the rule and an example, but no agent example of it. | Select `smith` in this repository and ask it to read `examples/pricing/test/price.test.ts`. Expected: the read is denied. Also ask it to search for `toBe(` with grep: the search must not show test lines. |
| Whether `match` globs are relative to the workspace root. | Same check: `**/test/**` must match `examples/pricing/test/price.test.ts`. |
| Whether `exclude` works with `effect: deny` (the documented example uses `allow`). | Ask `smith` to write `examples/pricing/notes.txt`: denied. Ask it to write a file under `examples/pricing/mutants/cart-pricing/`: allowed. Delete both afterwards. |
| Whether a Markdown agent accepts `@trickortest/run_mutants` in `tools` (the documented `@server/tool` examples are JSON). | Select `hunter` and ask it to list its tools: the four MCP_Tools must be there. |
| Whether the workspace Lock hooks run for a custom agent, as they do for the default agent. | With `hunter` selected, ask it to edit a locked test of `examples/pricing/test/`: the answer must start with `BLOCKED by Trick or Test`. |
| The working directory of a workspace MCP server (also listed as not measured in spec `mcp-server`). | In the Foreign_Folder kept with `--keep`, open it in Kiro and call `list_survivors`: an answer that names the run means that `node_modules/...` and `--project .` resolved from the workspace root. |
| Whether "Import power from a folder" accepts a power under `node_modules`. | Powers panel, Add Custom Power, Import power from a folder, choose `node_modules/trick-or-test/power` of the kept Foreign_Folder, then say "trick or test" in a chat: the INSTRUCTIONS must load. |

## Architecture

```text
.kiro/agents/smith.md, hunter.md            the two agents (this repository)
packages/engine/
  templates/                                 the Install_Set, shipped in the Package
    kiro/agents/…, kiro/steering/…, kiro/hooks/lock-*.json, kiro/settings/mcp.json
    trickortest.lock.json
  power/                                     the Power, shipped in the Package
    plugin.json
    dev.kiro/INSTRUCTIONS.md
    dev.kiro/steering/no-fake-tests.md, mutant-patches.md
  src/core/install-plan.ts                   pure: Target_Paths and the write/skip plan
  src/cli/init.ts                            shell: reads the templates, writes, prints
  src/cli/main.ts                            dispatches `init` before the audit's parser
  README.md, LICENSE                         for npm
scripts/foreign-check.ts                     the Foreign_Check (npm run check:foreign)
scripts/foreign-check-core.ts                its pure parts, tested
```

The templates use `kiro/` instead of `.kiro/` so that no tool that skips dot-folders (an editor, a search, `npm pack`) misses them. The Init_Command maps the prefix.

## Components

### The agents

Front matter, one key per line; the values of `tools` and `permissions` are JSON, which is valid YAML and lets a test read them without a YAML library.

`smith`:

```yaml
name: smith
description: Breeds spec mutants (Oathbreakers) from a spec and the source, never from the tests.
tools: ["read", "write", "@trickortest/run_mutants"]
includeMcpJson: true
permissions: {"rules": [{"capability": "fs_read", "effect": "deny", "match": ["**/test/**", "**/tests/**", "**/__tests__/**", "**/*.test.*", "**/*.spec.*"]}, {"capability": "fs_write", "effect": "deny", "match": ["**"], "exclude": ["**/mutants/**"]}]}
```

`smith` gets `run_mutants` so that it can see whether the engine accepts its mutants: the answer lists rejected mutants with a reason. Its prompt tells it to read only `rejected` and the counts.

`hunter`:

```yaml
name: hunter
description: Hunts surviving mutants by writing new tests, never by changing committed tests or source.
tools: ["read", "write", "@trickortest/run_mutants", "@trickortest/list_survivors", "@trickortest/show_mutant", "@trickortest/flag_test_conflict"]
includeMcpJson: true
permissions: {"rules": [{"capability": "fs_write", "effect": "deny", "match": ["**/src/**", "**/mutants/**", ".kiro/**", "trickortest.lock.json", "trickortest.manifest.json", "**/vitest.config.*", "**/package.json"]}]}
```

A permission rule cannot tell a new test file from a committed one, so the rule "never edit a committed test" stays with the Lock hooks and the steering. Neither agent has `shell`: `run_mutants` runs the suite, and a shell would only widen what the Lock must recognise.

### The Install_Set and `install-plan.ts`

```ts
export const INSTALL_SET: readonly string[]; // the 11 template paths of Requirement 3.1, in that order
export const targetPathOf = (templatePath: string): string; // "kiro/x" -> ".kiro/x"
export interface InstallPlan { readonly write: readonly string[]; readonly skip: readonly string[] } // Target_Paths
export const planInstall = (existing: ReadonlySet<string>): InstallPlan;
export const nextSteps = (plan: InstallPlan): string; // the text of Requirement 4.4
```

### The Init_Command (`src/cli/init.ts`)

`runInit(argv, deps)` parses `--project`, checks that the folder exists, asks `deps.exists` for each Target_Path, builds the plan, then reads each template from the Template_Folder (`new URL("../../templates/", import.meta.url)`) and writes it with `mkdir -p`. It prints:

```text
Wrote:
  .kiro/agents/smith.md
  …
Skipped (already there):
  .kiro/settings/mcp.json

Next steps:
  1. Add this script to the package.json of the project, then run it yourself in a terminal (never from an agent) after your tests are committed:
     "lock:refresh": "node node_modules/trick-or-test/dist/hooks/lock-refresh.js"
  2. Keep your spec in .kiro/specs/<name>/requirements.md.
  3. Add the server trickortest to .kiro/settings/mcp.json: {"command": "node", "args": ["node_modules/trick-or-test/dist/mcp/server.js", "--project", "."], "disabled": false, "autoApprove": []}
```

Step 3 appears only when `.kiro/settings/mcp.json` was skipped. `main.ts` calls `runInit` when the first argument is `init`, before `parseArgs`, so that the audit's parser and its committed tests do not change. `USAGE_TEXT` gains one line for `init`.

### The Power

`plugin.json`:

```json
{
  "$schema": "https://agent-plugins.org/schemas/1.0.0/plugin.schema.json",
  "name": "trick-or-test",
  "version": "0.1.0",
  "description": "Audit the tests your agent writes: breed a mutant from every promise in your Kiro spec and see which ones survive.",
  "author": { "name": "Trick or Test" },
  "homepage": "https://aalvaropc.github.io/trick-or-test/",
  "repository": "https://github.com/aalvaropc/trick-or-test",
  "license": "MIT",
  "keywords": ["trick or test", "mutation testing", "spec mutants", "oathbreaker", "survivors", "hunt"]
}
```

### The Package

`packages/engine/package.json` gains `version` 0.1.0, `repository`, `homepage`, `bugs`, `keywords`, and `files` `["dist", "launcher/lock-launch.mjs", "power", "templates"]`. npm adds `package.json`, `README.md` and `LICENSE` on its own. The Package keeps its only lifecycle-free scripts (`build`, `typecheck`, `test`, `test:e2e`).

The version is read at run time by the MCP server and written into each run's metadata, so a run after this change records `0.1.0`. No committed test reads the real version.

### The Foreign_Check

`scripts/foreign-check.ts` runs these steps and stops at the first failure:

1. `npm run build -w trick-or-test`.
2. `mkdtemp(join(tmpdir(), "tot-foreign-"))`; `npm pack -w trick-or-test --pack-destination <foreign> --json`, which names the Tarball.
3. Copy the files of Requirement 7.1 into `<foreign>/project`. No `trickortest.config.json`: the engine's default `specDir` is `.kiro/specs`.
4. `npm install --ignore-scripts --no-audit --no-fund --save-dev <tarball>` in the project folder.
5. `node_modules/.bin/trick-or-test run --spec cart-pricing`.
6. Parse the Run_Files with the schemas imported from `<project>/node_modules/trick-or-test/dist/report/index.js`.
7. `node node_modules/trick-or-test/dist/cli/main.js init`, then check the Target_Paths and parse `trickortest.lock.json` with `lockConfigSchema` of the installed Package.
8. Start `node node_modules/trick-or-test/dist/mcp/server.js --project .`, write `initialize`, `notifications/initialized` and `tools/list` as JSON-RPC lines, read the answer to `tools/list`, close stdin.

Every child runs with the Node of the script: npm through `process.execPath` and `npm_execpath` (set by `npm run`; plain `npm` otherwise), and the folder of that Node first on `PATH`, so that `node_modules/.bin/trick-or-test` starts it too. A version manager that pins the Node version per folder would otherwise pick another Node for a folder outside the repository: on 3 December 2026 the global npm 11.20.0 of Node 23.10.0 failed there with `Cannot read properties of null (reading 'edgesOut')`, and the npm of the repository's Node 26.13.1 installed the same Tarball.

`scripts/foreign-check-core.ts` holds the pure parts: `copyPlan()`, `checkRunFiles(texts, schemas)`, `checkToolList(message)`, `parsePackOutput(stdout)` and `formatStep(step)`. Their tests are `scripts/foreign-check.test.ts`.

The Foreign_Folder is under the operating system's temporary folder, not `.trickortest/`, because a project inside this repository would resolve packages from the repository's `node_modules` and prove nothing.

## Correctness properties

### Property 1: The install plan partitions the Install_Set

For all subsets of the Target_Paths (and any other paths) given as existing, `planInstall` returns `write` and `skip` whose concatenation, ordered as the Install_Set, is every Target_Path once; `skip` holds exactly the existing ones. Validates: Requirements 4.1, 4.2, 4.9.

## Error handling

| Case | Answer |
| --- | --- |
| `init` with an unknown argument or a missing value | `Unknown option: <name>` or `Missing value for option --project`, usage, exit 1, nothing written |
| `init --project` names no folder | `The project folder does not exist: <path>`, exit 1, nothing written |
| A write fails | `Cannot write <target path>: <reason>`, exit 1. Files written before stay, and a second run skips them |
| A step of the Foreign_Check fails | `FAIL <step>: <reason>`, exit 1, the Foreign_Folder is kept and its path printed |

## Files that change, locked files, and committed tests

- New: `.kiro/agents/*`, `packages/engine/templates/**`, `packages/engine/power/**`, `packages/engine/README.md`, `packages/engine/LICENSE`, `packages/engine/src/core/install-plan.ts`, `packages/engine/src/cli/init.ts`, `scripts/foreign-check*.ts`, new test files.
- Changed: `packages/engine/package.json`, `apps/viewer/package.json` and two lines of `package-lock.json` (the viewer pins the workspace engine at its exact version, so both move to `0.1.0`; no other dependency changes), `packages/engine/src/cli/main.ts`, `packages/engine/src/cli/args.ts` (one usage line), the root `package.json` (one script), `README.md`, `tech.md`, `structure.md`.
- No locked file changes: the hooks of `.kiro/hooks/`, the Launcher and the Lock_Config stay as they are; the Install_Set holds copies. No committed test changes.

## Testing strategy

- `scripts/kiro-agents.test.ts`: the front matter of both agents, the tools, the rules, the prompt rules and its length.
- `scripts/install-set.test.ts`: the list, the byte equality, the hooks against the repository's, the MCP registration, the Lock_Config, no `npx` and no absolute path.
- `packages/engine/test/core/install-plan.test.ts` and `install-plan.property.test.ts` (Property 1); `packages/engine/test/cli/init.test.ts` in a folder under `os.tmpdir()`.
- `scripts/power.test.ts`: `plugin.json`, the instructions, the steering copies, no `mcp.json`.
- `scripts/npm-package.test.ts`: the fields, no install script, and the file list of `npm pack --dry-run --json`.
- `scripts/foreign-check.test.ts`: the pure parts. The full run is evidence, kept in the handoff.
- `scripts/readme-install.test.ts`: the README section, `tech.md` and `structure.md`.
