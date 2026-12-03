# trick-or-test

Audit the tests your AI coding agent writes. Trick or Test breeds small deliberate bugs, called mutants, from every acceptance criterion of a [Kiro](https://kiro.dev) spec, runs your Vitest suite against each one, and shows which promises would break without any test noticing.

- **Mechanical mutants** come from [StrykerJS](https://stryker-mutator.io/).
- **Spec mutants** ("Oathbreakers") are written from the spec, one per acceptance criterion, each with an executable witness. Trick or Test never calls a model: an agent writes them, and the engine validates and runs them.
- **Requirement coverage**: not which lines ran, but which promises in the spec would be noticed if they were broken.

Site and viewer: https://aalvaropc.github.io/trick-or-test/

## Requirements

- Node.js 22.12 or newer.
- A TypeScript or JavaScript project tested with Vitest, with its tests under `test/`.
- A spec in `.kiro/specs/<name>/requirements.md` whose acceptance criteria are numbered (`1.1`, `1.2`, …).

## Install

```bash
npm install --save-dev trick-or-test
node_modules/.bin/trick-or-test init
```

`init` writes these files into the project and never overwrites one that exists:

| File | What it is |
| --- | --- |
| `.kiro/agents/smith.md` | The Kiro agent `smith`: breeds spec mutants from the spec and `src/`, and is denied reading test files |
| `.kiro/agents/hunter.md` | The Kiro agent `hunter`: kills survivors by writing new test files with the MCP tools |
| `.kiro/steering/no-fake-tests.md` | The rules for honest tests |
| `.kiro/steering/mutant-patches.md` | The format of a spec mutant file |
| `.kiro/hooks/lock-*.json` | The Lock: five hooks that stop an agent from changing a locked test |
| `.kiro/settings/mcp.json` | The MCP server `trickortest`, started with `node` from `node_modules/trick-or-test` |
| `trickortest.lock.json` | The Lock_Config: the test folder of the project and the files it protects |

Then add this script to your `package.json`:

```json
"lock:refresh": "node node_modules/trick-or-test/dist/hooks/lock-refresh.js"
```

Run `npm run lock:refresh` yourself, in a terminal, once your tests are committed. It lists the files it will lock and asks you to type `lock`. It refuses to run inside an agent's shell, so only a person can move the Lock.

## Use

1. **Breed.** In Kiro, choose the agent `smith` and ask it to breed mutants for your spec. It writes `mutants/<spec>/<id>.json`, one file per broken promise.
2. **Audit.**

   ```bash
   node_modules/.bin/trick-or-test run --spec <name>
   ```

   The run writes `reports/mutation-report.json`, `reports/verdict.json` and `reports/history.jsonl`. `--scope spec-only` skips StrykerJS and runs only the spec mutants.
3. **Hunt.** In Kiro, choose the agent `hunter`. It writes new test files until the surviving spec mutants are killed. When it believes a locked test contradicts the spec, it reports it with `flag_test_conflict` and stops.
4. **Look.** Open https://aalvaropc.github.io/trick-or-test/, go to "Load your own run", and drop the three files of `reports/` there, or choose them with the file picker. The files are read in your browser; nothing is uploaded.

## The MCP server `trickortest`

| Tool | What it does |
| --- | --- |
| `run_mutants` | Runs the audit and answers with the counts and the unguarded criteria |
| `list_survivors` | Lists the surviving mutants of the last run |
| `show_mutant` | Shows one mutant: its change, its criterion and the proof of its witness |
| `flag_test_conflict` | Records that a locked test contradicts the spec, with `test`, `criterion` and `explanation` |

No tool takes a path to write. The server is registered in `.kiro/settings/mcp.json` with `autoApprove: []`, so Kiro asks before each call.

## The Kiro power

The package carries a Kiro power in `node_modules/trick-or-test/power`. In Kiro, open the Powers panel, choose **Add Custom Power**, then **Import power from a folder**, and pick that folder. The power brings the steering and tells the agent how to set the project up with `init`.

## What the Lock does

The Lock blocks writes to locked tests through the write tools and through the shell commands that it recognises, restores locked files after any other change, keeps the bytes that it found, and reports each restore. It protects tests only, never source code.

## Licence

MIT
