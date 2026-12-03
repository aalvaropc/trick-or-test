# Implementation Plan: Agents, Power and npm Package

## Overview

The plan writes the two agents first (group 1), then the Install_Set and the Init_Command that writes it (group 2), then the Package and the Power that ships inside it (group 3), and last the Foreign_Check and the documentation (group 4). The language is TypeScript 7, ES modules, as in `design.md`.

There are 7 leaf tasks (the limit for this spec is 8). Every criterion of `requirements.md` is covered by a task. Every task is required. Property 1 of `design.md` is a required property test in its own `*.property.test.ts` file, written in task 2.2.

## Conventions for every task

- Source goes in `packages/engine/src/core/` (pure) and `packages/engine/src/cli/` (with I/O). Engine tests go in `packages/engine/test/`, mirroring `src/`, in the Vitest project `engine`. Tests that read repository files go in `scripts/`, in the Vitest project `scripts`.
- Example tests live in `*.test.ts`, property tests in `*.property.test.ts`. Every test name starts with the criterion id it guards. The property test file opens with `// Feature: agents-power, Property 1: <title>. Validates: Requirements <ids>` and uses the fast-check configuration of `packages/engine/test/setup.ts` without passing `seed` or `numRuns`.
- New tests go in NEW files. A committed test file, a committed helper included, is never edited. IF a task would need to edit one, or finds that one fails, the task stops and reports it.
- Every expected text is written out in the test, not imported from the module that defines it.
- A test that touches the file system works in a folder under `os.tmpdir()`, passed through `realpathSync.native`, and removes it at the end.
- Red first: run the new tests before the code and write their failing output to `.trickortest/ap-<task-id>-red.txt` with the file tools. A test that was not seen to fail is not committed.
- Green: the task's `_Validation:` command, then `npm run check`. A task is done only when both pass.
- Mark the task `[x]` here before the commit. One commit per task, with the repository's default author and no author suffix: the code of this spec is not written by a Kiro task. Conventional Commits, English, imperative, scopes from `AGENTS.md`. No `--no-verify`, no `--amend`, no trailers.
- Files are written with the file tools only, never through a shell command. No absolute machine path in code, tests or documents.
- No new dependency. No locked file changes (`.kiro/hooks/*`, the Launcher, `trickortest.lock.json`, `examples/pricing/test/**`, `examples/pricing/vitest.config.ts`, `scripts.test` of `examples/pricing/package.json`). IF a task finds that it must change one, it stops and asks the owner.
- Nothing is published to npm, nobody logs in to npm, and Kiro is not used.

## Tasks

- [x] 1. The agents
  - [x] 1.1 Write the agents `smith` and `hunter`
    - Tests first, in `scripts/kiro-agents.test.ts`: it reads `.kiro/agents/smith.md` and `.kiro/agents/hunter.md`, splits the front matter (one `key: value` per line, JSON values for `tools` and `permissions`) from the body, and checks the keys, the tools, the rules, the prompt length, the names of the tools and files in the prompt, the forbidden and required sentences, and the `Done when` paragraph at the end. It also checks that `.kiro/agents/` holds no other file.
    - Create the two Agent_Files as `design.md` shows.
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7_
    - _Validation: npx vitest run --project scripts scripts/kiro-agents.test.ts passes_
    - _Commit: `feat(kiro): add the smith and hunter agents`_

- [x] 2. The Install_Set and the Init_Command
  - [x] 2.1 Write the Install_Set in `packages/engine/templates/`
    - Tests first, in `scripts/install-set.test.ts`: the exact list of files; the byte equality of the agents and the steering; each hook against the repository's hook with the one command path changed, and no `quality-gate`; the MCP registration; the Lock_Config template parsed with `lockConfigSchema` of `packages/engine/src/report/lock-config.ts`; no `npx`, no absolute path and no `packages/engine` in any template.
    - Create the 11 templates with the file tools.
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6_
    - _Validation: npx vitest run --project scripts scripts/install-set.test.ts passes_
    - _Commit: `feat(power): add the install set of agents, steering, lock hooks and mcp registration`_

  - [x] 2.2 Add the Init_Command, with Property 1
    - Tests first, in `packages/engine/test/core/install-plan.test.ts`, `packages/engine/test/core/install-plan.property.test.ts` and `packages/engine/test/cli/init.test.ts`. Examples: `targetPathOf`; the plan of an empty project and of a project that has some files; the next steps with and without the skipped `.kiro/settings/mcp.json` (written out). `init.test.ts` runs `runInit` on a folder under `os.tmpdir()` with the real Template_Folder: the files and their bytes, a second run that skips all and changes nothing, an existing file left as it was, an unknown option, a missing value, a missing folder, a failing write, the printed text, and the usage line of `init`; and `main.js init` through the built CLI.
    - Create `src/core/install-plan.ts` and `src/cli/init.ts`; dispatch `init` in `src/cli/main.ts` before `parseArgs`; add the usage line in `src/cli/args.ts`.
    - **Property 1: The install plan partitions the Install_Set. Validates: Requirements 4.1, 4.2, 4.9**
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 4.7, 4.8, 4.9_
    - _Validation: npm run build -w trick-or-test && npx vitest run --project engine packages/engine/test/core/install-plan.test.ts packages/engine/test/core/install-plan.property.test.ts packages/engine/test/cli/init.test.ts packages/engine/test/cli passes_
    - _Commit: `feat(engine): add the init command that writes the install set into a project`_

- [x] 3. The Package and the Power
  - [x] 3.1 Make the Package ready to publish
    - Tests first, in `scripts/npm-package.test.ts`: the fields of `packages/engine/package.json`, no install script, no `private`; `npm pack --dry-run --json -w trick-or-test` lists only allowed files and at least the required ones outside `power/`; `README.md` names each item of 6.4 and holds no percentage or count of a run; `LICENSE` equals the root `LICENSE`; no file of the Package (outside `dist/`) holds `npx`.
    - Change `packages/engine/package.json`; create `packages/engine/README.md` and `packages/engine/LICENSE` with the file tools. The viewer pins the workspace engine at its exact version, so `apps/viewer/package.json` moves from `0.0.0` to `0.1.0` with it, and `npm install --package-lock-only --ignore-scripts` updates those two lines of `package-lock.json` and nothing else.
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5, 6.6_
    - _Validation: npm run build -w trick-or-test && npx vitest run --project scripts scripts/npm-package.test.ts passes_
    - _Commit: `feat(engine): prepare the trick-or-test package for npm`_

  - [x] 3.2 Add the Power
    - Tests first, in `scripts/power.test.ts`: the fields of `plugin.json` and its version equal to the Package's; the items of 5.2 in `INSTRUCTIONS.md`; the byte equality of the two steering files; no `mcp.json`, no hooks and no agents in the Power; no `npx` and no absolute path; and `npm pack --dry-run --json -w trick-or-test` lists `power/plugin.json`, `power/dev.kiro/INSTRUCTIONS.md` and both steering files.
    - Create the Power with the file tools.
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 6.3_
    - _Validation: npm run build -w trick-or-test && npx vitest run --project scripts scripts/power.test.ts passes_
    - _Commit: `feat(power): add the trick-or-test power`_

- [ ] 4. Evidence and documentation
  - [x] 4.1 Add the Foreign_Check
    - Tests first, in `scripts/foreign-check.test.ts`, on the pure parts of `scripts/foreign-check-core.ts`: the copy plan; the check of the Run_Files with valid files, a missing file, a file that does not parse and a history line that does not match; the check of a `tools/list` answer with the four tools, with three, and with an error; the Tarball name from the output of `npm pack --json`; the `PASS` and `FAIL` lines.
    - Create `scripts/foreign-check-core.ts` and `scripts/foreign-check.ts`, and the script `check:foreign` in the root `package.json`. Run `npm run check:foreign` once and keep its output in `.trickortest/ap-4.1-foreign.txt`.
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 7.6, 7.7, 7.8, 7.9_
    - _Validation: npx vitest run --project scripts scripts/foreign-check.test.ts passes, and npm run check:foreign exits with code 0_
    - _Commit: `feat(repo): check the packed package in a folder outside the repository`_

  - [ ] 4.2 Document the way from install to report
    - Tests first, in `scripts/readme-install.test.ts`: the section `## Use it in your project` of `README.md` with its steps in order, the drop zone, no claim of a URL, the Power from a folder; the row of `npm run check:foreign` in `tech.md`; the Power, `.kiro/agents/` and the Template_Folder in `structure.md`.
    - Change `README.md`, `.kiro/steering/tech.md` and `.kiro/steering/structure.md` with the file tools.
    - _Requirements: 8.1, 8.2, 8.3, 8.4_
    - _Validation: npx vitest run --project scripts scripts/readme-install.test.ts scripts/kiro-config.test.ts passes_
    - _Commit: `docs(repo): document the way from install to report in another project`_

## Notes

- **Leaf tasks: 7** (the limit is 8).
- Order constraints: 1.1 before 2.1 (byte equality); 2.1 before 2.2 (the Init_Command reads the templates) and before 3.2; 3.1 before 3.2 (the version of `plugin.json`); every task before 4.1; 4.1 before 4.2.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["2.1"] },
    { "id": 2, "tasks": ["2.2", "3.1"] },
    { "id": 3, "tasks": ["3.2"] },
    { "id": 4, "tasks": ["4.1"] },
    { "id": 5, "tasks": ["4.2"] }
  ]
}
```
