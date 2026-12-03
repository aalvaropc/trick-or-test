# Trick or Test

> Audit the tests your AI agent writes: breed a monster from every promise in your Kiro spec and see which ones survive.

**Status: under construction.** Nothing here is ready to install yet.

## What it will do

When an AI coding agent writes code, it also writes the tests that say "everything passes". Trick or Test checks whether those tests would notice a real bug:

1. **Breed mutants.** Small deliberate bugs, from two sources: mechanical changes made by [StrykerJS](https://stryker-mutator.io/) (for example `>=` becomes `>`), and _spec mutants_, one per acceptance criterion in a Kiro spec, each with an executable witness.
2. **Show who survives.** A mutant survives when every test still passes with the bug in place. Results are grouped by requirement, so you see which promises in your spec are actually guarded.
3. **Hunt without cheating.** An agent writes new tests until the survivors are killed, while locks stop it from rewriting committed tests or editing source code.

## Repository layout

| Path                | Contents                                                                                   |
| ------------------- | ------------------------------------------------------------------------------------------ |
| `.kiro/`            | Specs, steering, hooks and agents used to build this project with [Kiro](https://kiro.dev) |
| `packages/engine/`  | The `trick-or-test` package: engine, CLI, MCP server and hook entry points                 |
| `apps/viewer/`      | Static web viewer for mutation reports                                                     |
| `examples/pricing/` | Demo project that the engine attacks                                                       |
| `docs/decisions/`   | Architecture decision records                                                              |

## Development

Requires Node.js 26 (see `.nvmrc`) and npm 11.

```bash
npm ci          # install dependencies and git hooks
npm run check   # lint, type-check and test everything
```

See [CONTRIBUTING.md](CONTRIBUTING.md) for the workflow and commit conventions.

## The Lock

The Lock keeps an agent from changing the tests of a project that `trickortest.lock.json` lists. It blocks writes to locked tests through the agent's write tools and the shell commands that it recognises, restores locked files after any other change, keeps the bytes that it found, and reports each restore. It runs as Kiro hooks in `.kiro/hooks/`.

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
