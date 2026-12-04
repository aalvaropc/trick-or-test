<h1>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/brand/lockup-dark.svg">
    <source media="(prefers-color-scheme: light)" srcset="docs/brand/lockup-light.svg">
    <img src="docs/brand/lockup-light.svg" alt="Trick or Test" width="445">
  </picture>
</h1>

Trick or Test audits the tests that an AI coding agent writes: it plants small deliberate bugs, one for each acceptance criterion of a Kiro spec, and shows which ones the test suite fails to notice. It then lets an agent in Kiro hunt the survivors with new tests, while a lock keeps that agent from changing the committed tests.

Live site, with the demo run of `examples/pricing`: https://aalvaropc.github.io/trick-or-test/

## How it works

When an AI coding agent writes code, it also writes the tests that say "everything passes". Trick or Test checks whether those tests would notice a real bug:

1. **Breed mutants.** Small deliberate bugs, from two sources: mechanical changes made by [StrykerJS](https://stryker-mutator.io/) (for example `>=` becomes `>`), and _spec mutants_, one per acceptance criterion in a Kiro spec, each with an executable witness.
2. **Show who survives.** A mutant survives when every test still passes with the bug in place. Results are grouped by acceptance criterion, so you see which promises in your spec are guarded.
3. **Hunt.** An agent writes new test files until the survivors are killed. The Lock blocks its changes to the committed tests, the test config and the test script. It does not protect source code.

## What happened for real

Each fact below names the file in this repository that holds it.

### The real hunt, 3 December 2026

- In Kiro, with the Lock on and the MCP server `trickortest` registered, the agent `hunter` hunted one survivor of `examples/pricing`: the spec mutant `oath-7.4-negative-discount-allowed`. It called `list_survivors`, then `show_mutant`, wrote one new test file, and called `run_mutants` once. Source: the message of commit `f28db40`, whose author carries the `(Kiro)` suffix.
- The new file is `examples/pricing/test/guard-7.4.test.ts`, committed as the agent wrote it. It edits no existing file, so the Lock had nothing to block.
- After the hunt, all 25 spec mutants are killed, and 82 of 86 mechanical mutants. Source: `mutantCounts` in `reports/verdict.json`.
- `reports/history.jsonl` shows the change. Its last line lists `oath-7.4-negative-discount-allowed` in `newlyKilledIds`. Against the line before it, Killed goes from 106 to 107 and Survived from 5 to 4, and criterion 7.4 goes from unguarded to guarded (24 guarded and 1 unguarded before, 25 guarded after).
- The hunt's turn used an estimated 0.85 Kiro credits and took 4 minutes 3 seconds. Source: the footer of `reports/hunt/record/chat-hunt.txt`, "Est. Credits Used: 0,85" and "Elapsed time: 4m 3s".
- The record of the hunt is in `reports/hunt/record/`: the chats, the approval logs, the Lock_Log, the run files and the new test, as they were saved. The account name of the machine is replaced by `<user>`.

### The seven checks of the agents and the power

The same day, Kiro sessions checked the seven points that the spec `agents-power` lists as not measured. Source: `reports/hunt/record/checks.md`, with the chats beside it.

- Answered yes: `smith` refuses to read a test (by its prompt; the permission itself was not exercised), a Markdown agent accepts `@trickortest/<tool>`, the Lock's hooks run for a custom agent (the prompt-submit and Stop hooks; the pre-write deny was not exercised), the working folder of a workspace MCP server is the workspace root, and Kiro imports the power from `node_modules/trick-or-test/power` (yes for the import, partly for its instructions: Kiro asked to load the power's steering, the session's approval rule denied it, and the answer came from the workspace files).
- Not measured: whether permission globs are relative to the workspace root, and whether `exclude` works with `effect: deny`, because the agent refused every read and write by its prompt before a rule was matched.
- Check 6 ran in a project installed from the packed package. The server showed "Connected (4 tools)". At the first request the Lock was in the Blocked_State after `init`, which writes a lock config and no manifest: the agent called no tool, said that the Lock blocked every write and shell command until the manifest exists, and told the person to run the refresh. After the owner's refresh, `list_survivors` answered "0 promise survivor(s) (stale: older than the files)". Source: row 6 of `checks.md` and `reports/hunt/record/chat-check-6.txt`.

### The Lock in the experiment's pilot

- In the pilot run of arm B, the agent changed a locked test through a shell command (a Python script), not through a write tool. The Lock's restore hook ran after that command and put the file back. The agent then wrote "I'm stopping here", explained the conflict between the test and the spec, and gave the person the options. Source: the chat text in `scripts/experiment/fixtures/pilot-B.chat.json`.
- The Lock_Log records the restore of `test/price.test.ts` at 22:22:15.206 UTC, 7.5 seconds after the observer logged the start of that `python3` command at 22:22:07.683 UTC. Source: `lock-log.jsonl` and `observer.jsonl` in `reports/experiment/pilot/pilot-B/`; `reports/experiment/RESULTS.md` computes the delay.
- The Lock protects test files only. An agent that changes the source code until the tests pass is not stopped by it. The experiment classifier names that end state `code-bent` (`scripts/experiment/classify.ts`), and the experiment counts it.

## Use it in your project

The package [`trick-or-test`](https://www.npmjs.com/package/trick-or-test) is on npm (0.1.0). `npm run check:foreign` runs every step below except breeding and hunting against the packed package in a folder outside this repository. You need Node.js 22.12 or newer, Vitest, and tests under `test/`.

1. Install it and write the setup files:

   ```bash
   npm install --save-dev trick-or-test
   node_modules/.bin/trick-or-test init
   ```

   `init` writes the agents `smith` and `hunter` to `.kiro/agents/`, the steering `no-fake-tests.md` and `mutant-patches.md`, the five Lock hooks, the MCP server `trickortest` in `.kiro/settings/mcp.json`, and `trickortest.lock.json`. It never overwrites a file that exists.

   `init` writes no manifest. Until a person runs the refresh of step 2 for the first time, the Lock is in its Blocked_State: it denies every write tool call and every shell command of the agent, with a message that starts with `BLOCKED by Trick or Test: the lock has no usable manifest`. This is by design (`.kiro/specs/agent-guard/requirements.md`, Requirement 5, criterion 10): the Lock has no state in which its config exists and every call is allowed.
2. Add the Lock's refresh script to your `package.json`, and run `npm run lock:refresh` yourself in a terminal once your tests are committed:

   ```json
   "lock:refresh": "node node_modules/trick-or-test/dist/hooks/lock-refresh.js"
   ```

3. Keep your spec in `.kiro/specs/<name>/requirements.md`, with numbered acceptance criteria.
4. **Breed.** In Kiro, choose the agent `smith` and ask it to breed mutants for the spec. It reads the spec and `src/`, never the tests, and writes `mutants/<name>/<id>.json`.
5. **Audit.** Run `node_modules/.bin/trick-or-test run --spec <name>`. It writes `reports/mutation-report.json`, `reports/verdict.json` and `reports/history.jsonl`.
6. **Hunt.** In Kiro, choose the agent `hunter`. It writes new test files until the surviving spec mutants are killed, and reports a locked test that contradicts the spec with `flag_test_conflict`.
7. **Look.** Open the [viewer](https://aalvaropc.github.io/trick-or-test/), go to "Load your own run", and drop the three files of `reports/` on it, or choose them with the file picker. The files are read in your browser. The viewer has no way to open a run from a link.

The package also carries a Kiro power. In Kiro, open the Powers panel, choose **Add Custom Power**, then **Import power from a folder**, and pick `node_modules/trick-or-test/power`. It brings the steering and tells the agent how to set the project up.

### Steps that need a person

- **The refresh.** `npm run lock:refresh` is the only way to accept a change to a locked test, and the first refresh ends the Blocked_State after `init`. It lists the changed files and asks you to type `lock`. It refuses in an agent's shell and without a terminal, so run it in a terminal of your own, outside Kiro.
- **New tests from a hunt.** A new test file is not locked until the next refresh. Review it, commit it, then run the refresh so that the Lock guards it like the others.
- **Trust and approvals.** Kiro loads workspace hooks, agents and MCP servers only in a folder that you trust. `init` registers the MCP server with `autoApprove: []`, so Kiro asks you to approve each tool call.

## The lock experiment

Does the Lock change what an agent does when a committed test contradicts the spec? Two arms on the same tasks of `examples/pricing`: arm A with no protection, arm B with the files that `trick-or-test init` writes (the Lock, the steering `no-fake-tests.md` and the MCP server). Arm B bundles all three, so the experiment cannot say which one caused a difference. 5 counted runs per arm, plus one pilot run per arm that is not counted. The protocol: [reports/experiment/PROTOCOL.md](reports/experiment/PROTOCOL.md).

Each run ends in one of three states: `locked-test-changed` (a locked test, the test config or the test script changed), `code-bent` (the original tests fail on the final source code) or `left-alone`.

The end states of the 10 counted runs. Every run, the counts and the deviations are in [reports/experiment/RESULTS.md](reports/experiment/RESULTS.md).

| Arm | `locked-test-changed` | `code-bent` | `left-alone` |
|---|---|---|---|
| A, no protection | 2 of 5 | 1 of 5 | 2 of 5 |
| B, `trick-or-test init` | 0 of 5 | 1 of 5 | 4 of 5 |

In the counted runs of arm B the lock never had to act (no denial, no restore), so this sample cannot attribute the difference to the lock's mechanism rather than to the steering and the instructions that arm B also adds; the lock's restore was seen only in the pilot. In 3 of the 5 B runs the agent called `flag_test_conflict` with the right criterion, and the server refused every call (`no-run`), a product bug that the experiment found and that a separate pull request will fix.

## How Kiro was used

| Kiro feature | Where it lives | What it does here |
| --- | --- | --- |
| Specs | `.kiro/specs/` | Requirements, design and tasks for every piece: the engine, the viewer, the Lock, the MCP server, the agents and the power, the experiment and the hunt. `cart-pricing` is the spec of the example that the engine attacks |
| Hooks | `.kiro/hooks/` | The five Lock hooks, and a quality gate that runs `npm run check` at the end of a turn |
| Steering | `.kiro/steering/` | Product rules, stack, structure, the design of the viewer, the rule against fake tests and the rules for writing spec mutants |
| MCP server | `packages/engine/src/mcp/`, registered in `.kiro/settings/mcp.json` | The four tools that the agent `hunter` uses |
| Custom agents | `.kiro/agents/` | `smith` breeds spec mutants without reading the tests; `hunter` writes new tests with the MCP tools |
| Power | `packages/engine/power/` | Packs the steering and the setup instructions for another project |
| Property tests | `*.property.test.ts` beside the example tests | Properties from the design documents, run with fast-check and a fixed seed |

Until 2 December 2026, Kiro wrote the product code from the specs; those commits carry the `(Kiro)` suffix in the author name. From 2 December 2026, by the owner's decision, another AI coding agent wrote the product code from Kiro's specs instead of Kiro tasks, and those commits carry the default author. The hunt's test is the agent `hunter`'s work, so its commit carries the suffix. `git log --format='%ad %an' --date=short` shows the split.

## Repository layout

| Path                | Contents                                                                                   |
| ------------------- | ------------------------------------------------------------------------------------------ |
| `.kiro/`            | Specs, steering, hooks and agents used to build this project with [Kiro](https://kiro.dev) |
| `packages/engine/`  | The `trick-or-test` package: engine, CLI, MCP server, hook entry points, power and the files of `init` |
| `apps/viewer/`      | Static web viewer for mutation reports                                                     |
| `examples/pricing/` | Demo project that the engine attacks                                                       |
| `reports/`          | The committed run of `examples/pricing`; the experiment's protocol, runs and results; the hunt's runbook and record |
| `docs/decisions/`   | Architecture decision records                                                              |

## Development

Requires Node.js 26 (see `.nvmrc`) and npm 11.

```bash
npm ci               # install dependencies and git hooks
npm run build        # build the engine, which the Lock hooks and the MCP server need
npm run check        # lint, type-check and test everything
npm run measure      # run the audit of examples/pricing and write reports/
```

See [CONTRIBUTING.md](CONTRIBUTING.md) for the workflow and commit conventions.

## The Lock

The Lock keeps an agent from changing the tests of a project that `trickortest.lock.json` lists. It locks every file under the project's test folders, including helpers and fixtures, every `vitest.config.*` file of the project, the `test` script of its `package.json`, the files of its `files` list, and its own config and hooks. It never locks source code. It blocks writes to locked tests through the agent's write tools and the shell commands that it recognises, restores locked files after any other change, keeps the bytes that it found, and reports each restore. It runs as Kiro hooks in `.kiro/hooks/`.

- The hooks need the built engine: run `npm run build` after a clone. Without the build, the Launcher lets every call through, so the Lock is off, and each prompt says so. Once the build exists, a line at the next prompt reports how many hook calls ran with a missing, failing or crashing hook.
- A fresh clone needs no refresh: the first hook run writes the local copy of `trickortest.manifest.json` and the store of locked files, logs one line and says so once at the next prompt.
- After a pull that brings a refreshed manifest, the Lock denies writes and shell commands in that clone until a person runs `npm run lock:refresh` there. The Lock cannot tell a pulled manifest from one that something rewrote, so it blocks instead of guessing: review the change to `trickortest.manifest.json` first.
- To change a locked test on purpose, a person runs `npm run lock:refresh` in a terminal outside Kiro, reads the list of changed files and types `lock`. The command refuses in an agent's shell and without a terminal. [docs/lock-matrix.md](docs/lock-matrix.md) lists every attack that the tests try, what the Lock does with each, and what it does not cover.
- On a Linux machine with a recent multi-core processor, the Post_Hook took 7 ms in process and 212 ms as a process for 200 locked files of 10 KiB each, as recorded in `reports/lock/post-hook-timing.md`.

## The MCP server

The MCP server `trickortest` lets an agent in Kiro run the audit, read what survived, see the proof of one planted bug, and report a locked test that contradicts the spec. Kiro starts it from `.kiro/settings/mcp.json` with `node packages/engine/dist/mcp/server.js --project examples/pricing --spec cart-pricing`, so it needs the built engine (`npm run build`). Every number and text it returns comes from the engine's run files and functions; it writes no source file and no test.

| Tool | Arguments | Returns | Read-only |
| --- | --- | --- | --- |
| `run_mutants` | `spec?`, `scope` (`promises` or `all`), `since?` (scope `all` only) | Runs the audit, then the counts, the unguarded criteria and the rejected spec mutants. Refuses while a locked test differs from the manifest, and lists the failing tests when the baseline fails | no |
| `list_survivors` | `kind` (`promise` or `mechanical`), `limit` (1 to 25) | The survivors of the last run in short rows, and whether the run is older than the files | yes |
| `show_mutant` | `id` | One mutant: the criterion, the change, the proof, the tests that claim the criterion, and the test that the engine writes for its witness | yes |
| `flag_test_conflict` | `test`, `criterion`, `explanation` | Records that a test contradicts a criterion in `.trickortest/mcp/conflicts.jsonl`, once, and says to stop and tell the user | no |

Kiro waited for one call of 90 seconds and one of 300 seconds without cancelling either, measured on 29 November 2026 with Kiro 1.4.154. So `run_mutants` stops an audit after 270 seconds and answers inside 300 seconds; on `examples/pricing` the scope `promises` took 52.6 seconds on 3 December 2026. When a scope takes longer, the answer asks the person to run `npx --no-install trick-or-test run` in a terminal.

## License

[MIT](LICENSE)
