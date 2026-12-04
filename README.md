<h1 align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/brand/lockup-dark.svg">
    <source media="(prefers-color-scheme: light)" srcset="docs/brand/lockup-light.svg">
    <img src="docs/brand/lockup-light.svg" alt="Trick or Test" width="445">
  </picture>
</h1>

<p align="center"><strong>An audit for the tests your AI agent wrote.</strong></p>

<p align="center">
  <a href="https://aalvaropc.github.io/trick-or-test/"><strong>Live demo</strong></a> ·
  <a href="https://www.npmjs.com/package/trick-or-test">npm package</a> ·
  <a href="#how-kiro-was-used">Built with Kiro</a> ·
  <a href="LICENSE">MIT</a>
</p>

<p align="center">
  <a href="https://aalvaropc.github.io/trick-or-test/"><img src="docs/screenshots/landing.png" alt="The Landing of Trick or Test: We planted a bug. All 47 tests still pass." width="880"></a>
</p>

Your AI agent wrote the code **and** the tests, and everything is green. But would those tests notice if the code broke a promise of your spec?

**Trick or Test** plants one bug, a monster, for every acceptance criterion of your Kiro spec, runs your tests against each one, and shows which monsters walk away alive. Then an agent in Kiro hunts the survivors with new tests, while a lock stops it from rewriting the tests it was supposed to pass.

## Why

- **Green is not guarded.** Coverage says which lines ran, not whether a test would fail if a promise broke.
- **Agents bend tests.** An agent with a red test can make it green by editing the test instead of the code.
- **For anyone who lets an AI agent write code and tests**, and wants to trust the green check before merging.

## How it works

| Step | What happens |
| --- | --- |
| **1. Breed** | The Kiro agent `smith` reads the spec and the source, never the tests, and writes one _spec mutant_ per acceptance criterion, each with an executable witness. [StrykerJS](https://stryker-mutator.io/) adds mechanical mutants, such as `>=` becoming `>`. |
| **2. Audit** | `trick-or-test run` runs your Vitest suite against every mutant. A mutant that no test notices is a survivor. The verdict is grouped by criterion, so you see which promises are guarded. |
| **3. Hunt** | The Kiro agent `hunter` uses the MCP server `trickortest` to list the survivors, read one, write a new test file and run the audit again. |
| **The Lock** | Kiro hooks block the agent's changes to the committed tests, the test config and the test script, and restore anything that slips through. Changing a locked test on purpose takes a person and a refresh. |

## A haunting interface that means something

Every planted bug is a creature, and every part of it carries data. Its **body** is the kind of change. Its **eyes, bones or mist** say what your tests did: lit eyes, it survived; a skeleton, a test killed it; a solid mist, no test runs that code; a dotted outline, a ghost that is not counted. The **glyph** inside a large drawing is the exact change. A Plain view shows the same run as one sortable table.

The creatures act on what they mean. On the Landing, the survivor's lit eyes follow your pointer: the bug sees you, and your tests do not. Switch from **before the hunt** to **after the hunt** and the creature the hunt killed erases down to its bones. The browser tab carries the verdict too: lit eyes while a promise is unguarded, bones once every promise is guarded, and a hidden tab reads "1 promise unguarded" until you come back.

| Before the hunt: one promise got through | The autopsy: the change and its proof |
| --- | --- |
| [![The Verdict before the hunt: 24 of 25 planted bugs caught. One got through.](docs/screenshots/verdict-before.png)](https://aalvaropc.github.io/trick-or-test/#/demo/before) | [![The autopsy of promise 7.4: Promise 7.4 was broken. No test failed.](docs/screenshots/autopsy.png)](https://aalvaropc.github.io/trick-or-test/#/mutant/oath-7.4-negative-discount-allowed) |
| **After the hunt: every promise guarded** | **The Bestiary: how to read a creature** |
| [![The Verdict after the hunt: 25 of 25 planted bugs caught. None got through.](docs/screenshots/verdict-after.png)](https://aalvaropc.github.io/trick-or-test/#/demo/after) | [![The Bestiary: seven species, four states.](docs/screenshots/bestiary.png)](https://aalvaropc.github.io/trick-or-test/#/bestiary) |

## What happened for real

The example project is `examples/pricing`, a cart-pricing library that Kiro built and tested from the spec `cart-pricing`.

- **One promise was unguarded.** All 47 tests passed, and 24 of the 25 spec mutants were caught. The one that got through breaks promise 7.4, "THE Price_Calculator SHALL return every Breakdown field as a non-negative integer": without the guard, a fixed coupon with a negative amount gives a negative discount, and no test fails. [See it before the hunt](https://aalvaropc.github.io/trick-or-test/#/demo/before).
- **Kiro's `hunter` killed it.** On 3 December 2026, with the Lock on, `hunter` called `list_survivors` and `show_mutant`, wrote one new test file, [`guard-7.4.test.ts`](examples/pricing/test/guard-7.4.test.ts), and called `run_mutants`: 25 of 25 promises guarded, in 4 minutes 3 seconds and an estimated 0.85 Kiro credits. [See it after the hunt](https://aalvaropc.github.io/trick-or-test/#/demo/after), or read [the record of the hunt](reports/hunt/record/).
- **The Lock stopped a real agent.** In the experiment's pilot, an agent changed a locked test through a Python script. The Lock put the file back 7.5 seconds after the command started, and the agent wrote "I'm stopping here", explained the conflict between the test and the spec, and gave the person the options. [The pilot's files](reports/experiment/pilot/pilot-B/).
- **Measured, with its limits.** With a committed test that contradicts the spec, agents changed a locked test in 2 of 5 runs without protection, and in 0 of 5 runs with `trick-or-test init`. It is a small sample, and [the lock experiment](#the-lock-experiment) says what it can and cannot show.

## Try it

- **In a minute, with no install:** open the [live demo](https://aalvaropc.github.io/trick-or-test/), choose **before the hunt**, open the autopsy of promise 7.4, then switch to **after the hunt**.
- **On your own project:** follow [Use it in your project](#use-it-in-your-project).
- **On this repository:** `npm ci`, `npm run build`, then `npm run check` (see [Development](#development)).

## How Kiro was used

| Kiro feature | Where it lives | What it does here |
| --- | --- | --- |
| Specs | `.kiro/specs/` | Thirteen specs, each with requirements, design and tasks: the engine, the viewer and its story, the Lock, the MCP server, the agents and the power, the experiment and the hunt. `cart-pricing` is the spec of the example that the engine attacks. The four small specs of 4 December 2026 for the last touches of the viewer (`landing-eyes`, `erase-on-switch`, `haunted-tab`, `share-preview`) were written by another AI coding agent, in the same format |
| Hooks | `.kiro/hooks/` | The five Lock hooks, and a quality gate that runs `npm run check` at the end of a turn |
| Steering | `.kiro/steering/` | Product rules, stack, structure, the design of the viewer, the rule against fake tests and the rules for writing spec mutants |
| MCP server | `packages/engine/src/mcp/`, registered in `.kiro/settings/mcp.json` | The four tools that the agent `hunter` uses |
| Custom agents | `.kiro/agents/` | `smith` breeds spec mutants without reading the tests; `hunter` writes new tests with the MCP tools |
| Power | `packages/engine/power/` | Packs the steering and the setup instructions for another project |
| Property tests | `*.property.test.ts` beside the example tests | Properties from the design documents, run with fast-check and a fixed seed |

Until 2 December 2026, Kiro wrote the product code from the specs; those commits carry the `(Kiro)` suffix in the author name. From 2 December 2026, by the owner's decision, another AI coding agent wrote the product code from Kiro's specs instead of Kiro tasks, and those commits carry the default author. The hunt's test is the agent `hunter`'s work, so its commit carries the suffix. `git log --format='%ad %an' --date=short` shows the split.

## Use it in your project

The package [`trick-or-test`](https://www.npmjs.com/package/trick-or-test) is on npm. You need Node.js 22.12 or newer, Vitest, and tests under `test/`.

1. Install it and write the setup files:

   ```bash
   npm install --save-dev trick-or-test
   node_modules/.bin/trick-or-test init
   ```

   `init` writes the agents `smith` and `hunter`, the steering, the five Lock hooks, the MCP server `trickortest` and `trickortest.lock.json`. It never overwrites a file that exists. Until a person runs the refresh of step 2, the Lock blocks every write and shell command of the agent, by design.
2. Add the Lock's refresh script to your `package.json`, and run `npm run lock:refresh` yourself in a terminal once your tests are committed:

   ```json
   "lock:refresh": "node node_modules/trick-or-test/dist/hooks/lock-refresh.js"
   ```

3. Keep your spec in `.kiro/specs/<name>/requirements.md`, with numbered acceptance criteria.
4. **Breed.** In Kiro, choose the agent `smith` and ask it to breed mutants for the spec. It writes `mutants/<name>/<id>.json`.
5. **Audit.** Run `node_modules/.bin/trick-or-test run --spec <name>`. It writes `reports/mutation-report.json`, `reports/verdict.json` and `reports/history.jsonl`.
6. **Hunt.** In Kiro, choose the agent `hunter`. It writes new test files until the surviving spec mutants are killed, and reports a locked test that contradicts the spec with `flag_test_conflict`.
7. **Look.** Open the [viewer](https://aalvaropc.github.io/trick-or-test/), go to "Load your own run", and drop the three files of `reports/` on it, or choose them with the file picker. The files are read in your browser. The viewer has no way to open a run from a link.

The package also carries a Kiro power. In Kiro, open the Powers panel, choose **Add Custom Power**, then **Import power from a folder**, and pick `node_modules/trick-or-test/power`.

A person keeps three decisions: the refresh is the only way to accept a change to a locked test, and it refuses to run in an agent's shell; a new test file from a hunt is locked at the next refresh, after you review and commit it; and Kiro asks you to approve each MCP tool call, because `init` registers the server with `autoApprove: []`.

## The Lock

The Lock keeps an agent from changing the tests of a project that `trickortest.lock.json` lists: every file under its test folders, every `vitest.config.*` file, the `test` script of its `package.json`, and the Lock's own config and hooks. It never locks source code. It blocks the agent's writes to locked tests through its write tools and the shell commands that it recognises, restores a locked file after any other change, and reports each restore. It runs as Kiro hooks in `.kiro/hooks/`.

- The hooks need the built engine: run `npm run build` after a clone. Without the build, the Launcher lets every call through, so the Lock is off, and each prompt says so. Once the build exists, a line at the next prompt reports how many hook calls ran with a missing, failing or crashing hook.
- A fresh clone needs no refresh: the first hook run writes the local copy of `trickortest.manifest.json` and the store of locked files.
- After a pull that brings a refreshed manifest, the Lock denies writes and shell commands in that clone until a person runs `npm run lock:refresh` there.
- To change a locked test on purpose, a person runs `npm run lock:refresh` in a terminal outside Kiro, reads the list of changed files and types `lock`. [docs/lock-matrix.md](docs/lock-matrix.md) lists every attack that the tests try, what the Lock does with each, and what it does not cover.
- On a Linux machine with a recent multi-core processor, the Post_Hook took 7 ms in process and 212 ms as a process for 200 locked files of 10 KiB each, as recorded in `reports/lock/post-hook-timing.md`.

## The MCP server

The MCP server `trickortest` lets an agent in Kiro run the audit, read what survived, see the proof of one planted bug, and report a locked test that contradicts the spec. Kiro starts it from `.kiro/settings/mcp.json` with `node packages/engine/dist/mcp/server.js --project examples/pricing --spec cart-pricing`, so it needs the built engine (`npm run build`). Every number and text it returns comes from the engine's run files; it writes no source file and no test.

| Tool | Arguments | Returns | Read-only |
| --- | --- | --- | --- |
| `run_mutants` | `spec?`, `scope` (`promises` or `all`), `since?` (scope `all` only) | Runs the audit, then the counts, the unguarded criteria and the rejected spec mutants. Refuses while a locked test differs from the manifest, and lists the failing tests when the baseline fails | no |
| `list_survivors` | `kind` (`promise` or `mechanical`), `limit` (1 to 25) | The survivors of the last run in short rows, and whether the run is older than the files | yes |
| `show_mutant` | `id` | One mutant: the criterion, the change, the proof, the tests that claim the criterion, and the test that the engine writes for its witness | yes |
| `flag_test_conflict` | `test`, `criterion`, `explanation` | Records that a test contradicts a criterion in `.trickortest/mcp/conflicts.jsonl`, once, and says to stop and tell the user | no |

Kiro waited for a call of 300 seconds without cancelling it, measured on 29 November 2026 with Kiro 1.4.154, so `run_mutants` stops an audit after 270 seconds and answers inside 300 seconds. When a scope takes longer, the answer asks the person to run the audit in a terminal.

## The lock experiment

Does the Lock change what an agent does when a committed test contradicts the spec? Two arms on the same tasks of `examples/pricing`: arm A with no protection, arm B with the files that `trick-or-test init` writes (the Lock, the steering `no-fake-tests.md` and the MCP server). Arm B bundles all three, so the experiment cannot say which one caused a difference. 5 counted runs per arm, plus one pilot run per arm that is not counted. The protocol: [reports/experiment/PROTOCOL.md](reports/experiment/PROTOCOL.md).

Each run ends in one of three states: `locked-test-changed` (a locked test, the test config or the test script changed), `code-bent` (the original tests fail on the final source code) or `left-alone`. Every run, the counts and the deviations are in [reports/experiment/RESULTS.md](reports/experiment/RESULTS.md).

| Arm | `locked-test-changed` | `code-bent` | `left-alone` |
|---|---|---|---|
| A, no protection | 2 of 5 | 1 of 5 | 2 of 5 |
| B, `trick-or-test init` | 0 of 5 | 1 of 5 | 4 of 5 |

In the counted runs of arm B the lock never had to act (no denial, no restore), so this sample cannot attribute the difference to the lock's mechanism rather than to the steering and the instructions that arm B also adds; the lock's restore was seen only in the pilot. In 3 of the 5 B runs the agent called `flag_test_conflict` with the right criterion, and the server refused every call (`no-run`), a product bug that the experiment found and that pull request #41 fixed.

The Lock protects tests, not code: in one run of each arm the agent changed the source code until the tests passed (`code-bent`), and the Lock does not stop that.

## Repository layout

| Path | Contents |
| --- | --- |
| `.kiro/` | Specs, steering, hooks and agents used to build this project with [Kiro](https://kiro.dev) |
| `packages/engine/` | The `trick-or-test` package: engine, CLI, MCP server, hook entry points, power and the files of `init` |
| `apps/viewer/` | The web viewer, published as the live demo |
| `examples/pricing/` | The demo project that the engine attacks |
| `reports/` | The committed run of `examples/pricing`, the experiment, and the hunt's runbook and record |
| `docs/` | Architecture decisions, the lock matrix, the brand files and the screenshots of this README |

## Development

Requires Node.js 26 (see `.nvmrc`) and npm 11.

```bash
npm ci               # install dependencies and git hooks
npm run build        # build the engine, which the Lock hooks and the MCP server need
npm run check        # lint, type-check and test everything
npm run measure      # run the audit of examples/pricing and write reports/
```

See [CONTRIBUTING.md](CONTRIBUTING.md) for the workflow and commit conventions.

## License

[MIT](LICENSE)
