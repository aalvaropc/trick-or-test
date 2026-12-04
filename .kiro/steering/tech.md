---
inclusion: always
---

# Technology

Decisions behind this stack are recorded in `docs/decisions/`. Do not change a choice below without a new decision record.

## Stack

- **Runtime:** Node.js 26 (active LTS) for development, pinned in `.nvmrc`. Published packages support Node.js 22.12 or newer, and CI tests 22, 24 and 26.
- **Language:** TypeScript 7 (native compiler) in strict mode, ES modules only. Shared options live in `tsconfig.base.json`; each workspace extends it and is listed in the root `tsconfig.json` references. Build and type-check with `tsc -b`.
- **Repository:** npm workspaces (`packages/*`, `apps/*`, `examples/*`). No other monorepo tool.
- **Lint and format:** Biome (`biome.json`). No ESLint, no Prettier.
- **Tests:** Vitest with one project per workspace (`vitest.config.ts`), v8 coverage. Property-based tests use fast-check.
- **Mutation engine:** StrykerJS (`@stryker-mutator/core`) with `@stryker-mutator/vitest-runner`. We do not write mechanical mutators.
- **Validation:** zod 4 at every boundary.
- **MCP server:** `@modelcontextprotocol/sdk`, stdio transport.
- **Viewer:** Vite, React and TypeScript. Plain CSS with custom properties. No UI kit, no CSS framework, no chart library. Creatures are SVG produced by pure functions.
- **Hosting:** static files on GitHub Pages. Vite's `base` must match the Pages path. No backend, no database, no accounts, no analytics.
- **Git hooks:** lefthook (`lefthook.yml`) runs Biome, the commit guard and commitlint. Never bypass them.

## Commands

| Command                           | What it does                                                        |
| --------------------------------- | ------------------------------------------------------------------- |
| `npm ci`                          | Installs dependencies and git hooks                                 |
| `npm run check`                   | Lint, type-check and test. **A task is done only when this passes** |
| `npm run lint` / `npm run format` | Check or fix lint and formatting                                    |
| `npm run typecheck`               | Type-checks every project (`tsc -b`)                                |
| `npm test`                        | Runs all tests                                                      |
| `npm run test:coverage`           | Runs all tests with coverage                                        |
| `npm run build`                   | Builds every workspace                                              |
| `npm run test:e2e -w trick-or-test` | Runs the engine end-to-end test (slow, about two minutes) |
| `npm run measure`                 | Builds the engine and attacks `examples/pricing` with the `cart-pricing` spec, writing `reports/`. Files in `reports/` outside `reports/lock/`, `reports/experiment/` and `reports/hunt/` are generated only by this command and are never edited by hand. Files in `reports/lock/` are generated only by `npm run lock:timing` and are never edited by hand |
| `npm run demo`                    | Builds the engine, then generates the two demo runs in `apps/viewer/public/demo/before` and `.../after` with `measure`. Files there are generated only by this command and are never edited by hand, except that `apps/viewer/public/demo/after` is written by `npm run demo` or by `node scripts/demo-after.ts` from the run files of a real hunt, and never by hand |
| `node scripts/demo-after.ts <folder>` | Checks the run files of a real hunt (the schemas, the spec `cart-pricing`, the verdict of the last history line, the mutant `oath-7.4-negative-discount-allowed`) and copies them byte for byte to `apps/viewer/public/demo/after`. `--dry-run` writes nothing. Needs the built engine |
| `npm run lock:refresh`            | A person only. Builds the engine, lists the Closure of the Lock, asks for the word `lock`, then writes the Manifest, the Manifest_Copy and the Store. It refuses in an agent's shell and without a terminal. The agent does not run it |
| `npm run lock:matrix`             | Builds the engine, runs the Attack_Matrix and writes `docs/lock-matrix.md` from its results. `npm run lock:matrix -- --check` writes nothing and fails when the committed file differs. The file is generated only by this command and is never edited by hand |
| `npm run lock:timing`             | Builds the engine, runs the Post_Hook timing test and writes its two figures, the date, the Node version and the machine named with `-- --machine "<general words>"` to `reports/lock/post-hook-timing.md` |
| `npm run check:foreign`           | Builds and packs the engine, installs the tarball with `--ignore-scripts` into a new folder under the operating system's temporary folder with a copy of `examples/pricing` and its spec, runs the audit, `init` and the MCP `tools/list` from the installed package, and prints `PASS` or `FAIL` per step. It removes the folder after a pass and keeps it after a failure. It installs from the npm registry and takes about a minute and a half, so it is never part of `npm run check` |
| `node scripts/experiment/schedule.ts` | Writes the schedule of the lock experiment to `reports/experiment/schedule.json`; with `--check` it writes nothing and fails when the committed file differs. `reports/experiment/` holds the protocol and the runbook, written by hand, `schedule.json`, written only by `node scripts/experiment/schedule.ts`, and the files of finished runs, written only by the experiment's scripts |
| `node scripts/experiment/template.ts build <experiment folder>` | Packs the engine and builds one template of `examples/pricing` per arm and task of the lock experiment in a folder outside the repository. It installs from the npm registry, so it is never part of `npm run check`. After the owner's refresh in a template of arm B, the second command of `template.ts` (in `reports/experiment/RUNBOOK.md`) checks that the manifest locks the changed test and commits it |
| `node scripts/experiment/new-run.ts <experiment folder> <run>` | Copies a committed template, whose manifest locks the changed test in arm B, into the folder of one run of the schedule (`1` to `10`, `pilot-A`, `pilot-B`) |
| `node scripts/experiment/approve.ts <run folder> <command>` | Decides one command that Kiro asks to approve during a run, with the experiment's rule, and logs the decision |
| `node scripts/experiment/finish-run.ts <run folder>` | Writes the published files of a finished run from the saved chat text, then classifies it. Needs the built engine |
| `node scripts/experiment/classify.ts <run folder>` | Classifies a finished run alone: end state and counts. Needs the built engine |
| `node scripts/experiment/results.ts` | Writes `reports/experiment/RESULTS.md` from the published runs in `reports/experiment/runs/` and `reports/experiment/pilot/`; with `--check` it writes nothing and fails when the committed file differs |
| `npm run dev -w trick-or-test-viewer` | Builds the engine first, then starts the viewer dev server |
| `npm run build -w trick-or-test-viewer` | Builds the engine first, then type-checks and builds the viewer |
| `npm run preview -w trick-or-test-viewer` | Builds the engine first, then serves the built viewer locally |
| `npm run test:browser -w trick-or-test-viewer` | Builds the viewer, type-checks `e2e/`, then runs the Playwright Browser_Suite in Chromium on port 4173. Never part of `npm run check` |

Workspaces add their own scripts (for example `attack`, `measure`, `dev`) when their spec creates them; add the matching row here in the same commit.

## Test conventions

- Example tests live in `*.test.ts`. Property tests live in `*.property.test.ts`. The engine tells them apart by this suffix, so never mix both kinds in one file.
- Property tests must be reproducible. fast-check is configured once, in a Vitest setup file, with a fixed `seed` and `numRuns`. Never pass an ad-hoc seed to `fc.assert`.
- Property-test tasks in a spec are required, never optional.
- A test name starts with the acceptance criterion it guards: `it('4.1 standard shipping is free at exactly 100.00', …)`.
- Rules for honest tests are in `no-fake-tests.md`.

## Engineering rules

- **Functional core, imperative shell** (ADR 0005). Domain logic is pure and deterministic; file system, processes, StrykerJS, CLI, MCP and hooks are adapters behind small interfaces.
- **Never mutate the working tree.** Spec mutants are applied in a sandbox copy of the target project.
- **Determinism.** The same inputs give the same report: mutant ids are a hash of file, original text and replacement; ordering is stable; no timestamps inside ids.
- **No LLM calls inside the engine** (ADR 0004). Mutants are written by Kiro agents; the engine validates and executes them. The package needs no API key.
- **Parse at the boundaries.** Reports, mutant files, config files, hook events and MCP arguments are untrusted JSON. Parse them with a zod schema and fail with a message that names the file and the field.
- **Types.** Branded types for mutant, criterion and test ids. Expected failures return a `Result` union; throw only for bugs. No `any`; use `unknown` and parse.
- **Hook entry points stay small.** The entry points `lock-pre-write`, `lock-pre-shell`, `lock-post`, `lock-notice` and `lock-stop`, the Refresh_Command `lock-refresh` (all in `packages/engine/src/hooks/`), and the Launcher `packages/engine/launcher/lock-launch.mjs` import only `node:` built-ins, modules of the Lock and `zod`, and nothing else: never StrykerJS, the MCP SDK or any other package from `node_modules`, including at module load. The Launcher imports only `node:` built-ins statically and loads one entry point. `lock-pre-write` and `lock-pre-shell` run before every write and shell call, so they must start fast. A test walks the import graph of each built entry point.
- **Hook exit codes.** Exit `0` allows or succeeds. Exit `2` blocks only in `PreToolUse`, `UserPromptSubmit`, `PreTaskExec` and `PreCompact`, and its stderr goes to the agent. At exit `0`, stdout reaches the agent only in `SessionStart`, `UserPromptSubmit`, `PreTaskExec`, `PreCompact` and `PostCompact`. The stdout of a `PreToolUse` or `PostToolUse` hook at exit `0` does not reach the agent. A `PreToolUse` hook may print `{"hookSpecificOutput":{"permissionDecision":"ask","permissionDecisionReason":"..."}}` at exit `0` to ask the person, who can only choose Allow or Deny. A `PostToolUse` hook can neither block nor speak. A `Stop` hook speaks only with exit `1`, or with exit `0` and `{"decision":"block","reason":"..."}` on stdout. Either continues the turn and gives the text to the agent. Plain output at exit `0`, and exit `2`, reach nobody at `Stop`, and the `Stop` hooks do not run again at the end of a turn that a `Stop` hook continued. The entry points `lock-pre-write` and `lock-pre-shell` use exit code `2`. No other exit code is used on purpose, except the exit `1` of the `quality-gate` hook at `Stop`, where `npm run check` fails on purpose. A hook that exits with `1` on purpose at `Stop` is the quality gate only. When two `Stop` hooks exist, both run in the order of their file names, also after one exited with `1`, and the agent receives both texts in one block, so a `block` decision does not hide a failing check. Measured with Kiro 1.4.154 on 29 and 30 November 2026 (ADR 0007).
- **Report format.** The mutation report conforms to `mutation-testing-report-schema`, so any Stryker-compatible tool can read it. Whatever that schema cannot hold goes in the sidecar `verdict.json`.
- **Money** in the example project is integer cents. No floating-point currency.
- **No secrets and no telemetry.** `.kiro/settings/mcp.json` holds no credentials.
- **Dependencies.** Add one only when it removes real work, pin the exact version, and say why in the commit body. Ask before adding a runtime dependency to the viewer.
- **Edit files with the file tools.** Create and change files with the file editing tools, never through shell commands (`cat > file`, heredocs, `sed -i`, `python -c`, `tee`). Shell edits skip review and the hooks that guard locked tests, so they are denied. Use the shell only to run commands such as tests and checks.
- **Scratch files stay inside the repository.** Probes, throwaway projects and captured output go under `.trickortest/` (git ignores it), never outside the repository, and are removed when the work is done. Writes outside the repository cannot be reviewed and are denied. The lock keeps its files in `.trickortest/lock/`, so an agent deletes the other folders of `.trickortest/` by name and never `.trickortest` itself or `.trickortest/lock`.

## Do not use

Jest, Mocha, ESLint, Prettier, husky, Babel plugins, a custom AST mutator, server-side rendering, Tailwind, component libraries, WebGL.
