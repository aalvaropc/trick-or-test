# Trick or Test

Trick or Test audits the tests of a project against its Kiro spec. For each acceptance criterion it plants a spec mutant, a small bug that breaks that one promise, runs the test suite, and reports the survivors: the bugs that every test let through.

## Set up the project

The package must be installed first: `npm install --save-dev trick-or-test`. Then run, in the project root:

```bash
node node_modules/trick-or-test/dist/cli/main.js init
```

It writes the agents `.kiro/agents/smith.md` and `.kiro/agents/hunter.md`, the steering `no-fake-tests.md` and `mutant-patches.md`, the five Lock hooks in `.kiro/hooks/`, the MCP server `trickortest` in `.kiro/settings/mcp.json`, and the Lock_Config `trickortest.lock.json`. It never overwrites a file; it lists what it skipped and what to add by hand.

Only a person runs `npm run lock:refresh`, in a terminal of their own, after adding the script that `init` prints to `package.json`. It refuses in an agent's shell. Never run it and never ask to have it run for you.

## The agents

- `smith` breeds spec mutants from `.kiro/specs/<spec>/requirements.md` and `src/`. It never reads a test file. It writes `mutants/<spec>/<id>.json` in the format of `mutant-patches.md`.
- `hunter` kills survivors with the tools `run_mutants`, `list_survivors`, `show_mutant` and `flag_test_conflict` of the server `trickortest`. It writes new test files only, and reports a locked test that contradicts the spec with `flag_test_conflict`.

## Run and look

`node_modules/.bin/trick-or-test run --spec <name>` writes `reports/mutation-report.json`, `reports/verdict.json` and `reports/history.jsonl`. To see them, open https://aalvaropc.github.io/trick-or-test/, go to "Load your own run", and drop the three files there or choose them with the file picker.
