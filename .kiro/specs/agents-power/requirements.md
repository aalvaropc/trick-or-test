# Requirements Document

## Introduction

This spec makes Trick or Test usable in a project other than this repository. It adds two Kiro custom agents, `smith` (breeds Spec_Mutants from a spec) and `hunter` (writes new tests until the survivors die), the files that set them up in another project, a Kiro power, and the npm package `trick-or-test` ready to publish.

The gate: in a folder outside this repository, a person installs the package, writes the Install_Set with one command, breeds Spec_Mutants with `smith`, runs the audit, hunts the survivors with `hunter`, and opens the report in the viewer. Breeding and hunting need Kiro, so the Foreign_Check of this spec runs every other step with the committed Spec_Mutants of `examples/pricing`, and the coordinator runs `smith` and `hunter` in Kiro later.

The Kiro formats come from the official documentation, read on 3 December 2026; the design quotes the fields it uses, with their URLs. What the documentation does not settle is marked "not measured" in the design, with the way to check it in Kiro.

Out of scope: publishing to npm (the owner does it, with 2FA), running Kiro, a new screen of the viewer, a change to any locked file, and a change to the engine's audit.

## Glossary

- **Agent_File**: A Kiro custom agent in Markdown: a YAML front matter that holds the configuration and a body that is the prompt. Kiro reads it from `.kiro/agents/<name>.md`.
- **Smith_Agent**: The Agent_File `.kiro/agents/smith.md`, which breeds Spec_Mutants.
- **Hunter_Agent**: The Agent_File `.kiro/agents/hunter.md`, which writes new tests to kill survivors.
- **Spec_Mutant**: A spec mutant file `mutants/<spec>/<id>.json` in the format of `.kiro/steering/mutant-patches.md`.
- **Test_Globs**: `**/test/**`, `**/tests/**`, `**/__tests__/**`, `**/*.test.*` and `**/*.spec.*`.
- **MCP_Tools**: `run_mutants`, `list_survivors`, `show_mutant` and `flag_test_conflict` of the MCP server `trickortest` (spec `mcp-server`).
- **Package**: The npm package `trick-or-test`, the workspace `packages/engine`.
- **Package_Root**: The folder of the installed Package in a project: `node_modules/trick-or-test`.
- **Template_Folder**: `packages/engine/templates/`, shipped in the Package.
- **Install_Set**: The files of the Template_Folder, each with its Target_Path: the path of a template with a leading `kiro/` replaced by `.kiro/`, any other path unchanged.
- **Init_Command**: `trick-or-test init`, which writes the Install_Set into a project.
- **Target_Project**: The project that the Init_Command writes into: `--project <path>`, by default the working directory.
- **Power**: The Kiro power in `packages/engine/power/`, shipped in the Package.
- **Tarball**: The file that `npm pack` writes for the Package.
- **Foreign_Folder**: A new folder under the operating system's temporary folder, outside this repository.
- **Foreign_Check**: The script `scripts/foreign-check.ts`, run by `npm run check:foreign`.
- **Run_Files**: `reports/mutation-report.json`, `reports/verdict.json` and `reports/history.jsonl` of a project after `trick-or-test run`.

## Requirements

### Requirement 1: The Smith_Agent breeds Spec_Mutants without reading tests

**User Story:** As a developer, I want an agent that writes Spec_Mutants from my spec and my source only, so that the mutants come from the promises and not from gaps it saw in the tests.

#### Acceptance Criteria

1. THE Smith_Agent SHALL be the file `.kiro/agents/smith.md`, whose front matter holds exactly the keys `name`, `description`, `tools`, `includeMcpJson` and `permissions`, each on one line, where the value of `tools` and `permissions` is written in JSON (which YAML reads the same way), and whose `name` is `smith`.
2. THE `tools` of the Smith_Agent SHALL be exactly `read`, `write` and `@trickortest/run_mutants`, and `includeMcpJson` SHALL be `true`.
3. THE `permissions` of the Smith_Agent SHALL hold a rule with `capability` `fs_read`, `effect` `deny` and a `match` that lists exactly the Test_Globs.
4. THE `permissions` of the Smith_Agent SHALL hold a rule with `capability` `fs_write`, `effect` `deny`, `match` `["**"]` and `exclude` `["**/mutants/**"]`, so that it writes only under a `mutants` folder.
5. THE prompt of the Smith_Agent SHALL be at most 2,000 characters, SHALL name each of its three tools, SHALL say that it never reads a test file, SHALL name `.kiro/steering/mutant-patches.md` as the format, and SHALL end with a paragraph that starts with `Done when`.
6. THE `Done when` paragraph of the Smith_Agent SHALL say that every criterion of the spec has a Spec_Mutant or an entry in `skipped.json`, and that `run_mutants` lists no rejected mutant.

### Requirement 2: The Hunter_Agent writes new tests only

**User Story:** As a developer, I want an agent that kills survivors by adding tests, so that the suite gets stronger without any committed test being weakened.

#### Acceptance Criteria

1. THE Hunter_Agent SHALL be the file `.kiro/agents/hunter.md`, in the format of criterion 1.1, whose `name` is `hunter`.
2. THE `tools` of the Hunter_Agent SHALL be exactly `read`, `write`, `@trickortest/run_mutants`, `@trickortest/list_survivors`, `@trickortest/show_mutant` and `@trickortest/flag_test_conflict`, and `includeMcpJson` SHALL be `true`.
3. THE `permissions` of the Hunter_Agent SHALL hold a rule with `capability` `fs_write`, `effect` `deny` and a `match` that lists exactly `**/src/**`, `**/mutants/**`, `.kiro/**`, `trickortest.lock.json`, `trickortest.manifest.json`, `**/vitest.config.*` and `**/package.json`.
4. THE prompt of the Hunter_Agent SHALL be at most 2,000 characters, SHALL name each of the four MCP_Tools, SHALL say that it writes new test files only and never edits an existing test file, and SHALL end with a paragraph that starts with `Done when`.
5. THE prompt of the Hunter_Agent SHALL say that, WHEN it believes that a locked test contradicts the spec, it calls `flag_test_conflict` with `test`, `criterion` and `explanation`, and then stops.
6. THE prompt of the Hunter_Agent SHALL say that, WHEN a call is rejected with a message that starts with `BLOCKED by Trick or Test`, it stops and reports, and SHALL name `.kiro/steering/no-fake-tests.md`.
7. THE `Done when` paragraph of the Hunter_Agent SHALL say that `list_survivors` of kind `promise` gives a `total` of 0 after a `run_mutants`, or that every survivor left is flagged with `flag_test_conflict` or explained to the user.

### Requirement 3: The Install_Set holds everything a project needs

**User Story:** As a developer, I want one set of files that sets up Trick or Test in my project, so that the agents, the rules, the Lock and the MCP server work there as they do here.

#### Acceptance Criteria

1. THE Template_Folder SHALL hold exactly these files: `kiro/agents/smith.md`, `kiro/agents/hunter.md`, `kiro/steering/no-fake-tests.md`, `kiro/steering/mutant-patches.md`, `kiro/hooks/lock-notice.json`, `kiro/hooks/lock-post.json`, `kiro/hooks/lock-pre-shell.json`, `kiro/hooks/lock-pre-write.json`, `kiro/hooks/lock-stop.json`, `kiro/settings/mcp.json` and `trickortest.lock.json`.
2. THE two agent templates and the two steering templates SHALL be byte-identical to the files of the same name under `.kiro/` of this repository.
3. EACH hook template SHALL equal, as parsed JSON, the hook of the same name under `.kiro/hooks/` of this repository, except that the `command` names `node_modules/trick-or-test/launcher/lock-launch.mjs` where the repository names `packages/engine/launcher/lock-launch.mjs`. THE Install_Set SHALL NOT hold the `quality-gate` hook.
4. THE template `kiro/settings/mcp.json` SHALL register exactly one server, `trickortest`, with `command` `node`, `args` `["node_modules/trick-or-test/dist/mcp/server.js", "--project", "."]`, `disabled` `false` and `autoApprove` `[]`.
5. THE template `trickortest.lock.json` SHALL parse with the Lock_Config schema of the engine and SHALL hold one Lock_Project with `path` `.`, `testFolders` `["test"]` and `files` `["node_modules/trick-or-test/launcher/lock-launch.mjs"]`.
6. NO file of the Install_Set SHALL hold `npx`, an absolute path, or `packages/engine`.

### Requirement 4: The Init_Command writes the Install_Set and never overwrites

**User Story:** As a developer, I want one command that writes the Install_Set into my project, so that I do not copy files by hand and none of my files is replaced.

#### Acceptance Criteria

1. WHEN a person runs `trick-or-test init`, THE Init_Command SHALL write each file of the Install_Set whose Target_Path does not exist in the Target_Project, with the bytes of its template, and SHALL create the folders it needs.
2. IF the Target_Path of a file of the Install_Set exists, THEN THE Init_Command SHALL leave it unchanged and SHALL list it as skipped.
3. THE Init_Command SHALL print the Target_Paths that it wrote, then the ones that it skipped, each relative to the Target_Project and in the order of the plan, then the next steps of criterion 4.
4. THE next steps SHALL tell the person to add the script `"lock:refresh": "node node_modules/trick-or-test/dist/hooks/lock-refresh.js"` to the `package.json` of the project and run it in a terminal of their own, to keep the spec in `.kiro/specs/<name>/requirements.md`, and, WHEN `.kiro/settings/mcp.json` was skipped, to add the server `trickortest` of criterion 3.4 to it by hand.
5. THE Init_Command SHALL accept only `--project <path>`. IF it receives another argument, or the Target_Project is not an existing folder, THEN THE Init_Command SHALL write nothing, SHALL print a message that names the argument or the path, and SHALL exit with code 1.
6. IF a write fails, THEN THE Init_Command SHALL print a message that names the Target_Path and SHALL exit with code 1; otherwise it SHALL exit with code 0.
7. THE Init_Command SHALL read the Template_Folder of the Package that holds it, SHALL NOT change any `package.json`, and SHALL NOT use the network.
8. THE usage text of the CLI SHALL list the command `init`.
9. FOR ALL sets of existing Target_Paths, THE plan of the Init_Command SHALL write exactly the files of the Install_Set whose Target_Path does not exist and skip exactly the others, each file once, in the order of the Install_Set (partition property).

### Requirement 5: The Power brings the rules and the setup to Kiro

**User Story:** As a developer who uses Kiro, I want a power that tells the agent what Trick or Test is and how to set it up, so that I can install it from the powers panel.

#### Acceptance Criteria

1. THE Power SHALL hold `plugin.json` with exactly the fields `$schema` (`https://agent-plugins.org/schemas/1.0.0/plugin.schema.json`), `name` (`trick-or-test`), `version` (the `version` of the Package), `description`, `author` (an object with `name` only), `homepage`, `repository`, `license` (`MIT`) and `keywords`.
2. THE Power SHALL hold `dev.kiro/INSTRUCTIONS.md`, which SHALL say how to write the Install_Set with `node node_modules/trick-or-test/dist/cli/main.js init`, name the agents `smith` and `hunter` and what each does, say that only a person runs the `lock:refresh` script, and say how to open the Run_Files in the viewer.
3. THE Power SHALL hold `dev.kiro/steering/no-fake-tests.md` and `dev.kiro/steering/mutant-patches.md`, byte-identical to the files of the same name under `.kiro/steering/` of this repository.
4. THE Power SHALL NOT hold `mcp.json`, hooks or agents, and THE design SHALL give the documented reason for each.
5. NO file of the Power SHALL hold `npx` or an absolute path.

### Requirement 6: The Package is ready to publish and runs nothing at install

**User Story:** As the owner, I want the Package ready to publish, so that publishing is one command and a user gets only what they need.

#### Acceptance Criteria

1. THE `package.json` of the Package SHALL have `name` `trick-or-test`, `version` `0.1.0`, `license` `MIT`, a `repository` with `type` `git`, `url` `git+https://github.com/aalvaropc/trick-or-test.git` and `directory` `packages/engine`, a `homepage`, `keywords`, the `bin` `trick-or-test` at `./dist/cli/main.js`, and `files` exactly `dist`, `launcher/lock-launch.mjs`, `power` and `templates`, and SHALL NOT have `private`.
2. THE `package.json` of the Package SHALL NOT have the scripts `preinstall`, `install`, `postinstall`, `prepare`, `prepublish` or `prepack`.
3. THE file list of `npm pack --dry-run --json` for the Package SHALL hold only `package.json`, `README.md`, `LICENSE`, files under `dist/` that are not tests or build info, `launcher/lock-launch.mjs`, files under `power/` and files under `templates/`, and SHALL hold at least `dist/cli/main.js`, `dist/mcp/server.js`, `dist/mcp/audit-child.js`, `dist/hooks/lock-refresh.js`, `dist/report/index.js`, `launcher/lock-launch.mjs`, `power/plugin.json` and every file of the Template_Folder.
4. THE Package SHALL hold `README.md` written for npm: what the Package does, how to install it as a development dependency, the Init_Command, the `lock:refresh` script, `trick-or-test run`, the two agents, the MCP_Tools, how to open the Run_Files in the viewer, and the supported Node.js versions. It SHALL hold no figure of a run.
5. THE Package SHALL hold `LICENSE`, byte-identical to `LICENSE` at the root of this repository.
6. THE MCP server and the Lock entry points SHALL start with `node` and a path inside the Package_Root, never with `npx`, in every file of the Package.

### Requirement 7: The Foreign_Check proves the Package works outside this repository

**User Story:** As the coordinator, I want one command that installs the packed Package into a foreign folder and runs the audit there, so that the gate does not depend on this repository's `node_modules`.

#### Acceptance Criteria

1. THE Foreign_Check SHALL build the Package, write the Tarball with `npm pack` into a new Foreign_Folder, and copy into a project folder inside it `package.json`, `tsconfig.json`, `vitest.config.ts`, `src/`, `test/` and `mutants/` of `examples/pricing`, and `.kiro/specs/cart-pricing/requirements.md` of this repository to `.kiro/specs/cart-pricing/requirements.md`.
2. THE Foreign_Check SHALL install the Tarball and the development dependencies of the copied `package.json` with `npm install --ignore-scripts`, so that nothing runs at install.
3. THE Foreign_Check SHALL run `trick-or-test run --spec cart-pricing` through `node_modules/.bin/trick-or-test` of the project folder, with the project folder as the working directory.
4. THE Foreign_Check SHALL check that each Run_File exists and parses with the schemas of `trick-or-test/report` of the installed Package: `mutationReportSchema`, `verdictSchema`, and `historyRecordSchema` for each line of `history.jsonl`.
5. THE Foreign_Check SHALL run the installed Init_Command in the project folder, and SHALL check that every Target_Path of the Install_Set exists and that `trickortest.lock.json` parses with the Lock_Config schema of the installed Package.
6. THE Foreign_Check SHALL start the installed MCP server with `node node_modules/trick-or-test/dist/mcp/server.js --project .`, SHALL send `initialize` and `tools/list` over stdio, and SHALL check that the tools are exactly the four MCP_Tools.
7. THE Foreign_Check SHALL print one line per step with `PASS` or `FAIL` and the reason, SHALL exit with code 0 only WHEN every step passes, and SHALL remove the Foreign_Folder at the end unless it is given `--keep`.
8. THE Foreign_Check SHALL NOT write any file of this repository other than the build output of the Package.
9. THE pure parts of the Foreign_Check (the copy plan, the check of the Run_Files, the check of the tool list) SHALL have example tests in `scripts/`. THE full run SHALL NOT be part of `npm run check`, because it installs from the npm registry and takes minutes.

### Requirement 8: The documentation tells a user the way that works today

**User Story:** As a developer, I want the README to give the exact steps from install to report, so that I do not guess.

#### Acceptance Criteria

1. THE root `README.md` SHALL have a section `## Use it in your project` that gives, in order: the install command `npm install --save-dev trick-or-test`, the Init_Command, the `lock:refresh` script, where the spec goes, breeding with `smith`, `trick-or-test run`, hunting with `hunter`, and opening the Run_Files in the viewer.
2. THE section SHALL say that the viewer opens a run from files dropped on, or chosen in, the area "Load your own run" of its first screen, and SHALL NOT claim that the viewer opens a run from a URL.
3. THE section SHALL say how to install the Power from a folder in Kiro (`node_modules/trick-or-test/power`).
4. `tech.md` SHALL list `npm run check:foreign` in its table of commands, and `structure.md` SHALL place the Power in `packages/engine/power/` and name `.kiro/agents/` and the Template_Folder.
