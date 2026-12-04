# Design Document

## Overview

The MCP server `trickortest` is four thin Tool handlers over the engine, one stdio entry point that is the only importer of the MCP SDK, and one child process that runs the audit. The handlers read the files that the engine writes (the Verdict_File, the Mutation_Report), the spec files that the engine reads, and the Manifest of the Lock, and they call engine functions to select and shape what they return. They never compute a count, a status, a kill, a Claim outcome or a witness. Where the engine had no function for a field, this design adds one to the engine, tested on its own, before the handler that uses it. The Field_Map below names the source of every field.

Two decisions shape the design:

1. **The audit runs in a child process.** `run_mutants` starts `node packages/engine/dist/mcp/audit-child.js`, which calls the new engine function `runAudit`, the same pipeline as `trick-or-test run`. The child prints one line of JSON. The server process stays small and responsive, and the Run_Deadline is enforced by the engine's own process runner, which kills a whole process group. On SIGTERM the child runs the engine's existing shutdown handler, which stops its own children and removes its Sandboxes.
2. **Every answer is built from the files.** After an Audit, `run_mutants` reads the Run_Files that the Audit wrote and summarises them with engine functions. `list_survivors` and `show_mutant` read the same files. So the agent reads the same truth as the report and the viewer.

The scope is lean (the owner's decision of 3 December 2026): no cache, no Cursor, no end-to-end task (one end-to-end test of the Audit_Child stays inside task 2.2), and no change to the Lock. The criteria that this leaves out are listed under "Deferred to a later spec" in `requirements.md`.

## Measured facts and what is not measured

- **Kiro waits at least 300 seconds for one MCP call (measured on 29 November 2026).** With Kiro 1.4.154 and a test server whose one tool answers after a given number of seconds (20:49 to 20:56 UTC): the call of 90 seconds answered after 90.077 s and the call of 300 seconds answered after 300.075 s. Both answers came back to the agent, and Kiro sent no cancellation before either. The limit, if there is one, is above 300 seconds and was not found. Kiro introduced itself as client `kiro` with protocol version `2025-11-25`. The record of the run is not in this repository. This design treats 300 seconds as the budget of one call.
- **The engine takes about a minute on the example project (measured on 3 December 2026).** On a Linux machine with 20 cores and Node.js 26.13.1, between 13:01 and 13:04 UTC, the built CLI `node packages/engine/dist/cli/main.js run --project examples/pricing --spec cart-pricing` took 52.6 s with `--scope spec-only` and 57.7 s with `--scope full`, one run each. The full run may have used the StrykerJS incremental file that earlier runs left in `examples/pricing/.trickortest/`, so a cold full run was not measured. Both runs found 25 Spec_Mutants (24 killed, 1 survived: `oath-7.4-negative-discount-allowed`); the full run also found 86 mechanical mutants (82 killed, 4 survived). The examples in this document use these values.
- **Not measured:**
  - the working directory with which Kiro starts a workspace MCP server. The registration uses paths relative to the repository root, and the server checks them at start and names the resolved path in its error (Requirement 1.5);
  - whether Kiro sends PreToolUse and PostToolUse hook events for an MCP call, and with which `tool_name`. If it does, the Post_Hook of the Lock logs the call as `event-not-understood` (agent-guard Requirement 11.2), allows it, and runs Layer 3 as for any tool. This design does not change the Lock;
  - Kiro on macOS;
  - whether Kiro validates `structuredContent` against an `outputSchema`. The Tools declare no `outputSchema`, which MCP allows, so an error response, whose shape differs, is never rejected by a client.

## Architecture

```mermaid
flowchart TB
    Agent[agent in Kiro] -- stdio, MCP --> Server["mcp/server.ts\n(only SDK importer)"]
    Server --> Tools["mcp/tools/*.ts\nrun-mutants, list-survivors,\nshow-mutant, flag-test-conflict"]
    Tools --> Layer["mcp/ schemas, response, texts,\nrun-files, lock-view, state"]
    Tools --> Core["engine core (pure)\nrun-summary, rejected, survivors,\nmutant-view, suggest-test-path, stale,\nwitness-test, claims, coverage, totals"]
    Tools --> Runner["mcp/audit-runner.ts\n(ProcessRunner, Run_Deadline)"]
    Runner -- "node dist/mcp/audit-child.js" --> Child["mcp/audit-child.ts"]
    Child --> Audit["cli/audit.ts runAudit\n= load, baseline, StrykerJS,\nspec mutants, writeReports"]
    Audit --> RunFiles[("Run_Files\nverdict.json, mutation-report.json,\nhistory.jsonl")]
    Layer --> RunFiles
    Layer --> LockFiles[("trickortest.lock.json,\ntrickortest.manifest.json\n(read only)")]
    Layer --> State[(".trickortest/mcp/\nbaseline-failure.json,\nconflicts.jsonl")]
    CLI["cli/main.ts runCli"] --> Audit
```

### Modules

| Path under `packages/engine/` | Kind | Contents |
| --- | --- | --- |
| `src/cli/audit.ts` | imperative (new) | `runAudit(options, deps)`: the body of `runCli` from the realpath of the project to `writeReports`, returning `Result<AuditSuccess, AuditFailure>` instead of printing. `formatAuditFailure(failure)`: the texts that the CLI prints today, moved here from the private formatters of `cli/main.ts`. `runCli` becomes `parseArgs`, `runAudit`, then printing, with the same output and exit codes. |
| `src/adapters/vitest-suite-runner.ts` | adapter (changed) | Reads `failureMessages` of each assertion from Vitest's JSON report into the new optional field `SuiteResult.failureMessages`, parallel to `files` and `tests` like `testTitles`. No existing field changes. |
| `src/core/baseline-failures.ts` | pure (new) | `baselineFailures(suite)`: `{ file, name, message }` for each failing test, in the order and with the names that `runBaselineAndMechanical` uses for `failingTests`. |
| `src/core/rejected.ts` | pure (new) | `rejectedReason(...)` and `REJECTED_FIX`, the fixed text per status. |
| `src/core/run-summary.ts` | pure (new) | `runSummary(verdict, report, specMutants)`: `counts`, `unguarded`, `rejected` of Requirement 6, as full lists (the caps belong to the MCP layer). |
| `src/core/survivors.ts` | pure (new) | `survivorRows(verdict, report, kind)`: the Survivor_Rows of Requirement 11, as a full ordered list. |
| `src/core/mutant-view.ts` | pure (new) | `mutantChange(report, id, specMutant?)`, `witnessCall(witness)`, `outcomeDifferences(expectation, outcome)`, `claimsOf(baselineTests, criterion)`. |
| `src/core/suggest-test-path.ts` | pure (new) | `suggestTestPath({ criterion, mutantId, testGlobs, existing })`. |
| `src/core/stale.ts` | pure (new) | `isStale(verdictMtimeMs, inputMtimesMs)`: true when one input time is later than the verdict time. |
| `src/lock/shell/compare-and-restore.ts` | Lock (changed) | Exports `testScriptFact`, which today is private, so that the Lock_View builds the fact of a `scripts.test` key exactly as Layer 3 does. No behaviour changes. |
| `src/mcp/schemas.ts` | pure (new) | The zod input schemas of the four Tools, of the server arguments, of the Audit_Child line, of the Baseline_Failure_Record and of a Conflict_Log line. |
| `src/mcp/texts.ts` | pure (new) | Every fixed text of the MCP layer: Next_Step texts, rules, error messages, Text_Line templates, and the correct `example` of each Tool. |
| `src/mcp/response.ts` | pure (new) | `tokenEstimate`, `capList`, `fitToBudget`, `guidingError`, `toolResult`: the shape of Requirements 2 to 4. |
| `src/mcp/run-files.ts` | imperative (new) | `readRunFiles(outputDir)`: reads and parses the Verdict_File and the Mutation_Report with `verdictSchema` and `mutationReportSchema`, or returns an error that names the file and the field. `inputMtimes(projectRoot, outputDir, requirementsPath)`: the modification times of the Input_Files. |
| `src/mcp/lock-view.ts` | imperative, read only (new) | `readLockView(lockRoot, projectRoot)`: the Lock_Config through `readLockConfig`, the Manifest through `readJsonFile` and `manifestSchema`, the facts through `fileFact` and `testScriptFact`, and `diffAgainstManifest`. |
| `src/mcp/state.ts` | imperative (new) | The Baseline_Failure_Record and the Conflict_Log in `.trickortest/mcp/`, the append under `withLockFile` (the mutex of the Lock, on the path `.trickortest/mcp/mcp.lock`). |
| `src/mcp/audit-runner.ts` | imperative (new) | `runAuditChild(request, { deadlineMs, childPath, graceMs })`: starts the Audit_Child through `createProcessRunner({ graceMs: 10000 })`, sends SIGTERM through its `killAll` when the deadline passes, parses its one line with zod. |
| `src/mcp/audit-child.ts` | entry point (new) | Built to `dist/mcp/audit-child.js`. Reads its request from `argv[2]`, installs the shutdown handler of `cli/shutdown.ts`, calls `runAudit` with `createDefaultDeps()`, prints one line of JSON and exits with 0. Imports no SDK. |
| `src/mcp/context.ts` | imperative (new) | The server context: the Server_Root, the Target_Project, the Lock_Root, the Default_Spec, the `busy` flag, and the dependencies that tests replace (the Audit_Runner above all). |
| `src/mcp/tools/run-mutants.ts`, `list-survivors.ts`, `show-mutant.ts`, `flag-test-conflict.ts` | handlers (new) | `(args: unknown, ctx) => Promise<ToolResult>`, where `ToolResult` is `{ structured, text, isError }`. They import no SDK, so tests call them in process. |
| `src/mcp/server.ts` | entry point (new) | Built to `dist/mcp/server.js`. The only importer of the SDK: the low-level `Server`, `StdioServerTransport` and the request schemas `ListToolsRequestSchema` and `CallToolRequestSchema`. |

The engine package `exports` and `bin` do not change. The power of a later spec can add a `bin` entry for the server.

## Field_Map: the engine behind every field

"Exists" means the function or the data is in the engine today (3 December 2026, `main` at e3b40ac). "New (task n)" means a task of `tasks.md` adds it, tested on its own, before the Tool that uses it.

### `run_mutants`

| Field | Produced by | Status |
| --- | --- | --- |
| `spec` | `selectSpec` (`core/select-spec.ts`) through `loadProject` (`cli/orchestrate.ts`); in an answer, `metadata.specName` of the Verdict_File, written by `buildVerdict` (`core/report.ts`, mutant-engine 8.25) | exists |
| `scope` | the Run_Scope `spec-only` or `full` (`RunScope`, `core/types.ts`), read with `scopeOf` (`core/run-scope.ts`) from `metadata.scope`; shown as `promises` or `all` | exists |
| `counts` | `mutantCounts` of the Verdict_File, computed by `computeMutantCounts` (`core/totals.ts`) inside `buildVerdict` | exists |
| `unguarded[].criterion`, `.text` | `coverage` of the Verdict_File: the status from `computeCoverage` (`core/coverage.ts`), the text from `parseRequirements` (`core/requirements.ts`) through `writeReports` (mutant-engine 8.18) | exists |
| `unguarded[].survivors` | `mutants` of the Verdict_File with `requirement` equal to the criterion and status `Survived` (statuses from `runSpecMutants`); selected by `runSummary` | data exists; selector new (1.2) |
| `unguardedTotal`, `rejectedTotal` | lengths of the full lists of `runSummary` | new (1.2) |
| `rejected[].id`, `.status` | `mutants` of the Verdict_File with status `Ghost`, `InvalidWitness`, `CompileError` or `NotApplicable` | exists |
| `rejected[].reason` | see "Rejected mutants": the `message` of `runOneSpecMutant` (`cli/orchestrate.ts`), which `writeReports` writes into the `description` of the Mutation_Report as `<why> (<message>)`; the `invalidWitness` record of the Verdict_File; a fixed text for `Ghost` | data exists; `rejectedReason` new (1.2) |
| `rejected[].fix` | `REJECTED_FIX` (`core/rejected.ts`), a fixed text per status | new (1.2) |
| `lockedTestsChanged` | `diffAgainstManifest` (`lock/core/manifest.ts`) over facts from `fileFact` (`lock/shell/fs-io.ts`) and `testScriptFact` (`lock/shell/compare-and-restore.ts`), with `readLockConfig` and `readJsonFile` + `manifestSchema` | exists; the export of `testScriptFact` is new (2.2) |
| `failingTests[].file`, `.name` | the `SuiteResult` of the Baseline_Run (`adapters/vitest-suite-runner.ts`), filtered and named as `runBaselineAndMechanical` does for `failingTests` | exists |
| `failingTests[].message` | `SuiteResult.failureMessages` (Vitest's `failureMessages`) through `baselineFailures` | new (1.1) |
| `failingTests[].locked` | membership in the Manifest, through the Lock_View | exists (Lock) |
| `error.message` of `engine-failed` | the texts the CLI prints: `formatLoadError`, `formatMechanicalError`, `formatSpecError`, `formatReportError` (private in `cli/main.ts` today), moved into `formatAuditFailure` | moved (1.1) |
| `timed-out` | `createProcessRunner` and its `killAll("SIGTERM")` (`adapters/process-runner.ts`), `installShutdown` (`cli/shutdown.ts`), `removeLeftoverSandboxes` (`adapters/sandbox.ts`) | exists; the Audit_Child is new (2.2) |

### `list_survivors`

| Field | Produced by | Status |
| --- | --- | --- |
| the set of rows | `mutants` of the Verdict_File with status `Survived` | exists |
| `kind` split | `isSpecMutantId` (`core/run-scope.ts`) | exists |
| `criterion`, `text` | `requirement` of the mutant; `coverage[].text` of the Verdict_File | exists |
| `file`, `line`, `replacement` | the Mutation_Report: the file key, `location.start.line` and `replacement` of the mutant (`buildMutationReport`, `core/report.ts`) | exists |
| `species` | `species` of the Verdict_File (`classifySpecies`, `core/species.ts`) | exists |
| order and selection | `survivorRows` | new (1.2) |
| `total` | length of the full list of `survivorRows` | new (1.2) |
| `stale` | `isStale` over the modification times of the Verdict_File and of the Input_Files | new (1.2, 2.3) |
| `mechanicalLeftOut` | `mutantCounts.mechanical.Survived` of the Verdict_File (`computeMutantCounts`); `null` when `mutantCounts.mechanical` is absent (Run_Scope `spec-only`) | exists |

### `show_mutant`

| Field | Produced by | Status |
| --- | --- | --- |
| `status`, `species` | `mutants` of the Verdict_File | exists |
| `criterion.id`, `.text` | `requirement` of the mutant, `coverage[].text` | exists |
| `change.file`, `.original`, `.mutated` (Spec_Mutant) | the Spec_Mutant file, loaded with `loadSpecMutants` and `validateSpecMutant` (`core/spec-mutants.ts`) | exists |
| `change.line` | `location.start.line` in the Mutation_Report | exists |
| `change.original`, `.mutated` (mechanical) | `files[file].source` of the Mutation_Report at `location`, and `replacement`; sliced by `mutantChange` | new (1.2) |
| `proof.call` | `witnesses[id]` of the Verdict_File (`export`, `args`); text by `witnessCall` | new (1.2) |
| `proof.differs` | `witnesses[id]` (`expected` or `expectedError`, and `mutatedOutcome`, mutant-engine 8.19); listed by `outcomeDifferences`, which agrees with `matchesExpectation` (`core/witness-compare.ts`) by Property 3 | new (1.2) |
| `claimedBy` | `baselineTests[].claims` of the Verdict_File, computed by `attachClaims` and `computeClaimOutcome` (`core/claims.ts`), with the test `kind` from `classifyTest`; selected by `claimsOf` | data exists; selector new (1.2) |
| `suggestedTest.code` | `buildWitnessTest` (`core/witness-test.ts`, mutant-engine Requirement 12) | exists |
| `suggestedTest.path` | `suggestTestPath` over the project listing (`FileSystem.listEntries`) and `testGlobs` of the configuration (`validateConfig`, `core/config.ts`) | new (1.2) |
| `rules` | fixed texts (`mcp/texts.ts`) | new (2.1) |
| `stale` | `isStale` | new (1.2, 2.3) |

### `flag_test_conflict`

| Field | Produced by | Status |
| --- | --- | --- |
| the criteria, `<first>-<last>`, `criterionText` | `parseRequirements` on the `requirements.md` of the spec | exists |
| the spec | the Default_Spec, else `metadata.specName` of the Verdict_File, else the one spec of `readProjectInfo` (`onlySpec`, `mcp/tools/common.ts`, shared with `run_mutants`) | the last step is new (2.7) |
| the Known_Tests | `baselineTests[].id` of the Verdict_File (`buildBaselineTests`, ids from `toTestId`, `core/baseline-tests.ts`) and the Baseline_Failure_Record; without a Verdict_File, also an existing file under a Test_Folder (`fixedFolder` of `core/suggest-test-path.ts` on `testGlobs`, then `lstat`) | exists; the record is new (2.3); the path form is new (2.7) |
| `locked` | membership in the Manifest, through the Lock_View | exists (Lock) |
| `id`, `recorded`, `alreadyRecorded` | the Conflict_Log (`mcp/state.ts`) | new (2.5) |
| `next` | the fixed text `Stop. Do not edit the test or the code. Tell the user.` | new (2.1) |

### The gaps, and where the engine fills them

1. **No function returns an audit as data.** `runCli` prints. Task 1.1 extracts `runAudit`, and `runCli` calls it.
2. **No failure message for a failing test.** `SuiteResult` holds names and statuses only, and `baseline-failed` holds ids only. Task 1.1 adds the parallel field `failureMessages` and `baselineFailures`. The committed tests that compare `SuiteResult.files` and the `baseline-failed` error with `toEqual` keep passing, because neither of them changes (`runAudit` keeps the `SuiteResult` of the Baseline_Run through a recording wrapper around the suite adapter).
3. **No `lockedTestsChanged` function in the Lock.** The Lock compares and restores in one function. Task 2.2 reads the same facts and calls the same `diffAgainstManifest`, without restoring, and exports `testScriptFact` for that.
4. **No reason or fix for a refused Spec_Mutant as data, and no run summary.** The reason exists only inside the `description` of the Mutation_Report and the `invalidWitness` record. Task 1.2 adds `rejectedReason`, the fixed texts and `runSummary`.
5. **No survivor rows, mutant change, proof text, proof differences, Claims per criterion, test path or staleness check.** Task 1.2 adds them as pure functions.

## Components and interfaces

### `runAudit` (`src/cli/audit.ts`)

```ts
type AuditOptions = { project: string; spec?: string; scope?: RunScope; since?: string; output?: string };
type AuditSuccess = { reportPath: string; verdictPath: string; historyPath: string;
  coverage: CoverageSummary; scope: RunScope; unmatchedKillingTests?: number;
  unrunTestFiles?: { count: number; paths: string[] } };
type AuditFailure =
  | { kind: "root"; message: string }
  | { kind: "load"; errors: LoadStageError[] }
  | { kind: "mechanical"; error: MechanicalStageError; failures?: BaselineFailure[] }
  | { kind: "spec"; error: SpecMutantStageError }
  | { kind: "report"; error: ReportStageError }
  | { kind: "crash"; message: string };
runAudit(options: AuditOptions, deps: CliDeps): Promise<Result<AuditSuccess, AuditFailure>>
formatAuditFailure(failure: AuditFailure): string  // the exact text runCli prints today
```

`runAudit` runs the body of today's `runCli` from the realpath of the project to `writeReports`, in the same order (the shutdown handler before any adapter, as `main-shutdown.test.ts` checks). It wraps `deps.suite` in a recorder that keeps the first `SuiteResult` (the Baseline_Run), so that on `baseline-failed` it adds `failures: baselineFailures(recorded)` next to the unchanged error. `runCli` prints exactly what it prints today: the summary lines from `AuditSuccess`, or `formatAuditFailure` on standard error, with exit code 0 or 1.

### The failure messages (`adapters/vitest-suite-runner.ts`, `core/baseline-failures.ts`)

The report schema of the suite runner reads `failureMessages: z.array(z.string()).optional()` of each assertion result. `SuiteResult.failureMessages` is `readonly (readonly (string | null)[])[]`, parallel to `files[k].tests[i]`, `null` where Vitest gave none. `baselineFailures(suite)` walks `files` in order and gives `{ file, name, message }` for each test with the status `failed`, with `name` equal to the file path for a file-level failure, as `runBaselineAndMechanical` names it. `message` is the first line of the first message that is not empty after trimming, cut to 160 characters with `…`, or `""`.

### Rejected mutants (`core/rejected.ts`)

`rejectedReason({ status, description, why, invalidWitness })`:

| Status | `reason` |
| --- | --- |
| `NotApplicable`, `CompileError` | `<message>` when `description` is exactly `<why> (<message>)` for the `why` of the current Spec_Mutant file (that is the form `writeReports` writes); otherwise `description`. Examples of the engine's messages: `original text appears 0 times in src/price.ts, expected 1`, and the first compiler error line. |
| `InvalidWitness` with `invalidWitness` in the Verdict_File | `on the original code the witness gave <outcome>, but it expects <expected>`, with `<outcome>` and `<expected>` as compact JSON or `throws <Class>` |
| `InvalidWitness` without it | `<message>` as for `NotApplicable` (for example `witness produced no outcome`) |
| `Ghost` | `the witness gives the same outcome on the original and on the mutated code` |

Every reason is cut to 160 characters with `…`. The answer of `run_mutants` is built right after the Audit that wrote the Run_Files, so the Spec_Mutant file has the `why` that the run saw.

`REJECTED_FIX`:

| Status | `fix` |
| --- | --- |
| `NotApplicable` | `Copy original from the current source, character for character, so that it occurs exactly once in file.` |
| `CompileError` | `Change mutated so that the project still type-checks.` |
| `InvalidWitness` | `Fix the witness: on the original code, export(...args) must give expected or throw expectedError.` |
| `Ghost` | `Choose witness args for which the mutated code gives a different outcome.` |

### `runSummary` (`core/run-summary.ts`)

`runSummary(verdict, report, specMutants)` returns `{ counts, unguarded, rejected }` as full lists: `counts` from `mutantCounts` with the zero statuses left out; `unguarded` in the order of `coverage`, each `{ criterion, text, survivors }` with the text cut to 160 characters; `rejected` sorted by id with `rejectedReason` and `REJECTED_FIX`. A Verdict_File without `mutantCounts` (written before mutant-engine 8.22) gives `counts` computed by `computeMutantCounts` from its `mutants`, the engine function that writes the field, never by the MCP layer.

### `survivorRows` (`core/survivors.ts`)

Promise rows in the order of `coverage` (the document order of the criteria), then by id: `{ id, criterion, file, line, text }`, `text` cut to 100 characters. Mechanical rows ordered by file, line, id: `{ id, species, file, line, replacement }`, `replacement` cut to 60 characters. `file` and `line` come from the entry of the mutant in the Mutation_Report. A mutant that the Mutation_Report lacks gets `file: ""` and `line: 0`.

### The mutant view (`core/mutant-view.ts`, `core/suggest-test-path.ts`)

- `mutantChange(report, id, specMutant?)` returns `{ file, line, original, mutated }`: for a Spec_Mutant the fields of its file and the line of the report; for a mechanical mutant the slice of `files[file].source` from `location.start` to `location.end` (1-based lines and columns, as the report stores them) and `replacement`. Each text is cut to 300 characters with `…`.
- `witnessCall(witness)` returns `<export>(<args as JSON, without the outer brackets of the list>)`, cut to 200 characters with `…`.
- `outcomeDifferences(expectation, outcome)` returns the sorted `{ path, spec, bug }` list. For `expected` against a `value` outcome, it walks both values in their JSON form (as `matchesExpectation` compares them): object keys from the union of both key sets, array indexes up to the longer length, a missing side as the text `(missing)`, and a leaf where the two differ as one entry. The path is `a.b[0].c`. For any other pair (an expected value against an error, a timeout or no outcome; an `expectedError` against anything that is not that class), it returns one entry with the path `""`, `spec` the expected value or `throws <Class>`, and `bug` the value, `throws <Class>`, `timeout` or `no outcome`. A string value longer than 80 characters is cut.
- `claimsOf(baselineTests, criterion)` returns `{ test, kind, outcome }` for each test with a Claim for the criterion, in the order of `baselineTests`.
- `suggestTestPath({ criterion, mutantId, testGlobs, existing })` takes `<folder>` as the leading segments of the first test glob before its first segment that holds `*`, `?`, `[` or `{` (`test/**/*.test.ts` gives `test`), and returns the first free path of Requirement 12.7.

### `stale` (`core/stale.ts`, `mcp/run-files.ts`)

`inputMtimes` walks the Target_Project with `node:fs` and skips the folders `node_modules`, `.git`, `.trickortest`, `.stryker-tmp` and the output folder, the same folders the Sandbox skips (`planSandboxCopy`). It collects the `mtimeMs` of every regular file, and adds the `requirements.md` of the spec of the Verdict_File. `isStale(verdictMtimeMs, times)` is true when one time is later than the verdict time. A deleted Input_File leaves no time behind, so a deletion alone does not make the Run_Files Stale. A copy that keeps an old modification time does not either. This is the plain comparison of times that the owner accepted for the lean scope.

### The MCP layer (`src/mcp/`)

**Schemas.** Every input schema is a `z.strictObject` with the defaults of the requirements, so an unknown argument is an error that names it. `since` is `z.string().min(1).max(200).regex(/^[A-Za-z0-9_./~^@{}+:][A-Za-z0-9_./~^@{}+:-]*$/)`, an allow-list of ref characters that cannot start with `-` and holds no white space and no control character (Biome forbids control characters in a regular expression). The engine's Git adapter also refuses a ref that starts with `-` (`Git.diff`), so a `since` such as `--output=src/x.ts` can never reach `git diff` as an option. The JSON Schema that `tools/list` advertises is `z.toJSONSchema` of the same zod schema, so the advertised and the enforced schema cannot differ.

**Responses, caps and the budget.** `toolResult(structured, text, isError)` checks the shape of Requirement 2: `next` last, one line of at most 400 characters. `capList(list, cap)` returns the first `cap` entries and whether it left some out. `fitToBudget(build, droppers)` builds the Structured_Content, and while its Token_Estimate is above 700, applies the droppers of the Tool in their order (remove the last entry of a list, or set `suggestedTest.code` to `null`), each time setting `truncated: true`. The Text_Line says what was left out and how to ask for less.

**Guiding errors.** `guidingError(code, message, { field?, example?, extra?, next })`. For `invalid-arguments` the `example` is a fixed correct call of the Tool, from `texts.ts`, that a test parses with the schema of that Tool (Property 7).

**The Lock_View.** `readLockView(lockRoot, projectRoot)` returns `{ on: false }` when the Lock_Root has no Lock_Config, or when the Manifest is missing or not valid. Otherwise it returns `{ on: true, locked: Set<project-relative path>, changed: string[] }`. The project prefix is the path of the Target_Project relative to the Lock_Root (`examples/pricing`). The Manifest keys under it become project-relative, and the key `examples/pricing/package.json#scripts.test` becomes `package.json#scripts.test`. It reads facts without the Lock_File, because it changes nothing. A read during a restore of Layer 3 can therefore see a file mid-change, and `run_mutants` then answers `locked-files-changed`, which a second call resolves.

**State files.** `.trickortest/mcp/baseline-failure.json` and `.trickortest/mcp/conflicts.jsonl` are written with `writeFileSync` and `appendFileSync` after `mkdirSync({ recursive: true })`, and the append of a conflict runs under `withLockFile` of the Lock (`lock/shell/lock-file.ts`) on the path `.trickortest/mcp/mcp.lock`, so two equal reports at the same time leave one line (Requirement 13.10). The MCP layer never writes in `.trickortest/lock/`.

### The Audit_Child and the Audit_Runner

The request of the child is one argument, JSON: `{ "project": <absolute path>, "spec": <name>, "scope": "spec-only" | "full", "since"?: <ref> }`. The child prints exactly one line on standard output and exits with 0:

```json
{"schemaVersion":1,"ok":true}
{"schemaVersion":1,"ok":false,"kind":"baseline-failed","failures":[{"file":"test/price.test.ts","name":"…","message":"…"}]}
{"schemaVersion":1,"ok":false,"kind":"engine-failed","messages":["…"]}
```

`runAuditChild` starts `process.execPath` with the child path through `createProcessRunner({ graceMs: 10_000 })`, with `cwd` the Target_Project. It does not use the `timeoutMs` of the process runner, which sends SIGKILL at once and would leave the child no time to stop its own children. Instead its own timer calls `killAll("SIGTERM")` when the time that is left of the Run_Deadline has passed, and `killAll` sends SIGKILL after the grace time. It parses the last line of standard output with zod. A child that ended without a valid line, or with a code other than 0, becomes `engine-failed` with the last line of its standard error. A child stopped by the timer becomes `timed-out`. The constant `RUN_DEADLINE_MS = 270_000` lives in `audit-runner.ts`. Tests pass a small deadline and a child path of their own.

### The server entry (`src/mcp/server.ts`) and its registration

`main(argv)` parses `--project` and `--spec` with the server schema (an unknown or empty argument ends the process with code 1 and one line on standard error, before the transport opens), builds the context, and creates the low-level `Server` of the SDK with the name `trickortest`, the engine version and the capability `tools`. `ListToolsRequestSchema` answers the four Tools with their description, their `inputSchema` (from `z.toJSONSchema`) and their annotations. `CallToolRequestSchema` calls the handler of the named Tool with the raw `arguments` and maps the `ToolResult` to `{ content: [{ type: "text", text }], structuredContent, isError }`. An unknown Tool name answers `invalid-arguments` with the four names. A handler that throws answers `internal-error` and logs the stack to standard error (Requirement 4.5). The low-level `Server` is used, and not the high-level `McpServer`, so that the SDK never rejects arguments before the handler sees them: the handler returns the Guiding_Error of Requirement 4.1 itself.

`.kiro/settings/mcp.json`:

```json
{
  "mcpServers": {
    "trickortest": {
      "command": "node",
      "args": ["packages/engine/dist/mcp/server.js", "--project", "examples/pricing", "--spec", "cart-pricing"],
      "disabled": false,
      "autoApprove": []
    }
  }
}
```

The SDK is `@modelcontextprotocol/sdk` at exactly `1.32.2`, published on 23 October 2026 at 18:11 UTC. `npm view @modelcontextprotocol/sdk time --json` on 3 December 2026 lists no later version, so 1.32.2 is both the newest version and the newest that is at least 14 days old (41 days). Its `zod` range is `^3.25 || ^4.0`, which the engine's `zod` 4.6.7 meets. It also depends on HTTP packages (`express`, `hono`, `cors` and others) for its HTTP transports. The server imports only `server/index.js`, `server/stdio.js` and `types.js`, and `packages/engine/test/cli/no-network.test.ts` scans `src/` only, so it keeps passing. The commit body of task 2.6 says this.

## Tool responses, with the run of Fact 2

### `run_mutants({ scope: "promises" })`, after an Audit

```json
{
  "spec": "cart-pricing",
  "scope": "promises",
  "counts": { "spec": { "Killed": 24, "Survived": 1 } },
  "unguarded": [
    {
      "criterion": "7.4",
      "text": "THE Price_Calculator SHALL return every Breakdown field as a non-negative integer.",
      "survivors": ["oath-7.4-negative-discount-allowed"]
    }
  ],
  "unguardedTotal": 1,
  "rejected": [],
  "rejectedTotal": 0,
  "lockedTestsChanged": [],
  "next": "Call show_mutant({ id: \"oath-7.4-negative-discount-allowed\" }) to see the proof and a test that would catch it."
}
```

Text_Line: `cart-pricing, scope promises: 25 spec mutants, 24 killed, 1 survived; 1 unguarded criterion: 7.4. Next: show_mutant({ id: "oath-7.4-negative-discount-allowed" }).`

### `baseline-failed`

```json
{
  "error": { "code": "baseline-failed", "message": "1 test fails before any bug is planted." },
  "failingTests": [
    { "file": "test/price.test.ts", "name": "<full name>", "locked": true, "message": "<first line of Vitest's message>" }
  ],
  "next": "test/price.test.ts is a locked test: if it contradicts the spec, call flag_test_conflict({ test, criterion, explanation }) and never edit it."
}
```

### `timed-out`

```json
{
  "error": { "code": "timed-out", "message": "The audit of scope all took longer than 270 s and was stopped. Nothing was written." },
  "next": "Ask the person to run npx --no-install trick-or-test run --project examples/pricing --spec cart-pricing --scope full in a terminal; then call list_survivors({ kind: \"mechanical\" })."
}
```

The command text carries `--no-install`, which the committed scanner of `npx` in `src/` (`packages/engine/test/cli/no-npx.lock-runners.test.ts`) requires.

### `list_survivors({ kind: "promise" })`

```json
{
  "kind": "promise",
  "rows": [
    { "id": "oath-7.4-negative-discount-allowed", "criterion": "7.4", "file": "src/price.ts", "line": 24, "text": "THE Price_Calculator SHALL return every Breakdown field as a non-negative integer." }
  ],
  "total": 1,
  "stale": false,
  "mechanicalLeftOut": 4,
  "next": "Call show_mutant({ id: \"oath-7.4-negative-discount-allowed\" })."
}
```

`mechanicalLeftOut` is 4 after the full run of Fact 2, and `null` after a run of the scope `promises`.

### `show_mutant({ id: "oath-7.4-negative-discount-allowed" })`

```json
{
  "id": "oath-7.4-negative-discount-allowed",
  "status": "Survived",
  "stale": false,
  "criterion": { "id": "7.4", "text": "THE Price_Calculator SHALL return every Breakdown field as a non-negative integer." },
  "change": { "file": "src/price.ts", "line": 24, "original": "return Math.max(0, Math.min(raw, subtotal));", "mutated": "return Math.min(raw, subtotal);" },
  "proof": {
    "call": "priceCart({\"lines\":[{\"quantity\":1,\"unitPriceCents\":1000}],\"coupon\":{\"kind\":\"fixed\",\"amountCents\":-100,\"minSubtotalCents\":0},\"shipping\":\"standard\",\"taxBps\":0})",
    "differs": [
      { "path": "discountCents", "spec": 0, "bug": -100 },
      { "path": "totalCents", "spec": 1799, "bug": 1899 }
    ]
  },
  "claimedBy": [
    { "test": "test/price.test.ts::priceCart breakdown invariants fields are non-negative integers, discount <= subtotal, and total identity holds", "kind": "property", "outcome": "not-held" }
  ],
  "suggestedTest": { "path": "test/guard-7.4.test.ts", "code": "<the 694 characters that buildWitnessTest returns for this witness and path>" },
  "rules": [
    "Add a new test file. Locked tests cannot be edited.",
    "Then generalise it to a property whose generator reaches this input."
  ],
  "next": "Write suggestedTest.code as the new file test/guard-7.4.test.ts, run it, then call run_mutants({ scope: \"promises\" })."
}
```

Every value above is from the Run_Files of Fact 2 and from `buildWitnessTest`, which was run on 3 December 2026 on this witness and path and returned 694 characters. The whole Structured_Content is estimated at about 600 of the 700 tokens.

### `flag_test_conflict`

```json
{ "recorded": true, "id": "<16 hex>", "test": "test/price.test.ts::<full name>", "criterion": "4.1", "locked": true, "alreadyRecorded": false, "next": "Stop. Do not edit the test or the code. Tell the user." }
```

An unknown criterion: `Unknown criterion '7.9'. cart-pricing has 1.1-8.5.` (the first and last criteria of `cart-pricing` today).

## The 300-second budget and the scope `all`

The Run_Deadline is 270 seconds from the start of the call. When it passes, the Audit_Runner's process runner sends SIGTERM to the process group of the Audit_Child and SIGKILL 10 seconds later. The child's shutdown handler stops the child's own process groups (Vitest, `tsc`, StrykerJS) and removes the Sandboxes. The answer `timed-out` leaves at most about 282 seconds after the start: 270 s, up to 10 s of grace, and the time to build the answer. That is inside the 300 seconds of Fact 1. The scope `promises` on `examples/pricing` took 52.6 s (Fact 2), so it is far inside the deadline.

For the scope `all` when a run would take longer, `run_mutants` gives no partial result. It answers `timed-out` and tells the agent to ask the person to run the CLI in a terminal (the owner's decision: no background job). The CLI runs the same Audit and writes the same Run_Files, so `list_survivors` and `show_mutant` then read the result. An interrupted Audit can leave the Run_Files half written, because `writeReports` writes the report, then the verdict, then the history; `list_survivors` and `show_mutant` then answer from what they find, or `run-files-invalid`. If the grace time ends before the child finishes its cleanup, a grandchild can run on until it finishes by itself. The next Audit removes leftover Sandboxes at its start (mutant-engine 5.20).

## Data models

| File | Writer | Shape |
| --- | --- | --- |
| `.trickortest/mcp/baseline-failure.json` | `run_mutants` | `{ "schemaVersion": 1, "spec": "cart-pricing", "tests": ["test/price.test.ts::<full name>"] }`, removed after the next Audit that finishes |
| `.trickortest/mcp/conflicts.jsonl` | `flag_test_conflict` | one line per report: `{ "schemaVersion": 1, "id", "time", "spec", "test", "criterion", "criterionText", "explanation", "locked" }`, `time` an ISO 8601 UTC string taken in `mcp/state.ts` |
| `.trickortest/mcp/mcp.lock` | `flag_test_conflict` | the mutual-exclusion file of `withLockFile`, removed after each append |
| `.kiro/settings/mcp.json` | a task, with the file tools | as above; read by Kiro |

## The steering and the README

**`no-fake-tests.md`.** The section "When a test and the spec disagree" today says: call the `flag_test_conflict` tool of the `trickortest` MCP server "with the test name, the criterion id and one sentence that explains the contradiction". That matches the Tool in substance: `test` accepts a test name (Requirement 13.4), `criterion` a criterion id, `explanation` one sentence. Task 4.1 makes the argument names explicit: "with `test` (the test name, or `<file>::<name>`), `criterion` (the criterion id, for example `4.3`) and `explanation` (one sentence that explains the contradiction)". No committed test reads that section (`scripts/words-no-fake-tests.test.ts` reads others), and the file is not in the Manifest.

**README.** A section "MCP server" with a table of the four Tools, the start command, `.kiro/settings/mcp.json`, and the sentence about Fact 1 with its date. `.kiro/steering/structure.md` already says that an MCP tool goes in `packages/engine/src/mcp/` with a row in the README.

## Files that change, locked files, and committed tests

- **Locked files.** The Manifest lists `.kiro/hooks/*`, the Launcher, `trickortest.lock.json`, `examples/pricing/test/**`, `examples/pricing/vitest.config.ts` and `scripts.test` of `examples/pricing/package.json`. No task changes any of them, so no task needs `npm run lock:refresh`. `.kiro/settings/mcp.json` is outside the Closure of the Lock.
- **Generated files.** `reports/`, `apps/viewer/public/demo/` and `package-lock.json` are not edited by hand. `package-lock.json` changes once, through `npm install` of the pinned SDK in task 2.6.
- **Committed tests.** None is edited, and none is expected to break:
  - `vitest-suite-runner.test.ts`, `vitest-suite-runner.file-failure.test.ts` and `vitest-suite-runner-titles.test.ts` compare `files` and `testTitles`, which do not change (the messages go to a new parallel field).
  - `orchestrate-mechanical.test.ts` compares the `baseline-failed` error with `toEqual`. The error does not change: `runAudit` keeps the messages beside it.
  - `cli/*.test.ts` check the output of `runCli`, which does not change.
  - The tests of the Lock assert the text of agent-guard 9.1. The Lock does not change.
  - `cli/no-npx.lock-runners.test.ts` scans `src/` for `npx` without `--no-install`. The only `npx` in the new texts is `npx --no-install trick-or-test`.
  - `cli/no-network.test.ts` scans `src/` for network imports, `fetch(` and API key names. The new files hold none.
  - If a task finds a committed test that fails, it stops and names the file and the test, as `AGENTS.md` says.

## Error handling

| Failure | Tool | Answer |
| --- | --- | --- |
| Arguments do not parse, unknown argument, unknown Tool | any | `invalid-arguments` with `field`, the reason and a correct `example` |
| Target_Project missing, or no specs folder | any | `project-not-found` naming the resolved path and the Server_Root |
| No spec selected, or unknown spec | `run_mutants` | `unknown-spec`, specs with a folder of Spec_Mutants first, at most 10 |
| `since` with `promises` | `run_mutants` | `invalid-arguments` for `since`, example with `scope: "all"` |
| An Audit is running | `run_mutants` | `busy`: wait for the running call |
| Locked files differ from the Manifest | `run_mutants` | `locked-files-changed` with `lockedTestsChanged` |
| Baseline_Run fails | `run_mutants` | `baseline-failed` with `failingTests`; writes the Baseline_Failure_Record |
| Load, git, StrykerJS, Sandbox, witness or report failure | `run_mutants` | `engine-failed` with the CLI's texts (at most 3, 200 characters each) |
| Child ended without a valid line or with another exit code | `run_mutants` | `engine-failed` with the last line of the child's standard error |
| Run_Deadline passed | `run_mutants` | `timed-out`; no counts |
| No Verdict_File | `list_survivors`, `show_mutant` | `no-run` with the example `run_mutants({ scope: "promises" })` |
| No Default_Spec, no Verdict_File, and not exactly one spec | `flag_test_conflict` | `no-run`: with two or more specs, the message names them and the example is `run_mutants({ spec: "<first>" })`; with none, the example `run_mutants({ scope: "promises" })` (13.2) |
| A Run_File does not parse | `run_mutants` (after its Audit), `list_survivors`, `show_mutant` | `run-files-invalid` naming the file and the field |
| Unknown mutant id | `show_mutant` | `unknown-mutant`, example `list_survivors({ kind: "promise" })` |
| Unknown criterion | `flag_test_conflict` | `unknown-criterion`: `Unknown criterion '<id>'. <spec> has <first>-<last>.` |
| Unknown or ambiguous test | `flag_test_conflict` | `unknown-test`, at most 5 files or ids; without a Verdict_File, the message names the Test_Folders and asks for the path of a test file (13.4) |
| Conflict_Log line does not parse; mutex not obtained | `flag_test_conflict` | `internal-error` naming the line or the mutex file; nothing appended |
| A handler throws | any | `internal-error`; the stack goes to standard error |

## Correctness properties

Each property is a required property test in its own `*.property.test.ts` file, with fast-check and the global seed of `packages/engine/test/setup.ts`, and opens with `// Feature: mcp-server, Property <n>: <title>. Validates: Requirements <ids>`. The numbers keep those of the reviewed draft; Properties 1 and 8 (the cache) are deferred.

### Property 2: Every response fits the Budget, and a cut says so

For all generated responses (heads within the caps of Requirements 6, 11 and 12, and lists of any length with entries of any size, as the unguarded criteria, Rejected_Mutants, survivors, differences, Claims and suggested test sources are), the Structured_Content that `capList` and `fitToBudget` build has a Token_Estimate of at most 700, holds `truncated: true` exactly when an entry was left out or a value was set to `null`, keeps the entries it gives in their order and as a prefix of the full list, and has `next` as its last key.

**Validates: Requirements 2.1, 2.2, 3.1, 3.2, 3.3, 3.6, 6.6, 11.7, 12.10**

### Property 3: The differences of a proof agree with the engine's comparison

For all generated witness expectations and outcomes (values of any JSON shape, errors, timeouts, no outcome), `outcomeDifferences(expectation, outcome)` is empty if and only if `matchesExpectation(expectation, outcome)` is true, and every entry with a non-empty path names a place where the two JSON forms differ.

**Validates: Requirements 12.4, 12.5**

### Property 4: No sequence of calls changes the source, the tests or the Spec_Mutants of a Decoy_Project

For all generated sequences of 1 to 8 calls of the four Tools with valid and invalid arguments, on a Decoy_Project under `os.tmpdir()` with an Audit_Runner double that writes the three Run_Files to the output folder, the SHA-256 of the paths and bytes of `src/`, `test/` and `mutants/` after the calls equals the value before, and no file under `.trickortest/lock/` exists that did not exist before.

**Validates: Requirements 10.4, 13.8, 14.1, 14.2, 14.3, 14.5**

### Property 5: The Conflict_Log holds one line per distinct report

For all generated sequences of `flag_test_conflict` calls (repeats, valid and invalid inputs, interleaved), the Conflict_Log afterwards holds exactly one line for each distinct valid report, in the order of the first call of each, and every answer to a repeat has `alreadyRecorded: true` and the same `id`.

**Validates: Requirements 13.5, 13.6, 13.11**

### Property 6: The Survivor_Rows of both kinds are the survivors, each once

For all generated Verdict_Files and Mutation_Reports, the rows of `survivorRows` of the kinds `promise` and `mechanical` together are the mutants with the status `Survived`, each exactly once, a promise row's id is a Spec_Mutant id, and each row has a Token_Estimate of at most 60.

**Validates: Requirements 11.3, 11.4, 11.10**

### Property 7: Every argument error guides to a correct call

For all generated argument values that do not parse with the input schema of a Tool (wrong types, unknown keys, out-of-range numbers, bad patterns), the handler answers `invalid-arguments` with a `field`, and the `args` of its `example` parse with the schema of the same Tool.

**Validates: Requirements 4.1, 4.2, 4.6**

### Reflection on redundant properties

- Properties 2 and 6 both bound sizes. Property 6 bounds one row and checks the partition, which the generator of Property 2 does not cover. They stay separate.
- Property 4 drives the handlers with a double for the Audit, because a real Audit per generated case would take minutes. The real Audit_Child is exercised once by the end-to-end test of task 2.2.

## Testing strategy

- **Pure engine functions** (tasks 1.1 and 1.2) get example tests for each criterion and the Properties 3 and 6.
- **`runAudit`** gets example tests with fake adapters like those of the existing CLI tests: a success, each failure kind with the same text as `runCli`, and `failures` with messages on `baseline-failed`. The committed CLI tests stay as they are and must still pass.
- **The suite runner** gets one new test file on the existing fixture `test/fixtures/suite-runner/fail.test.ts`, which asserts the new field.
- **The MCP layer** gets example tests for each Guiding_Error code and each Next_Step rule, and Properties 2 and 7.
- **The handlers** are called in process against Decoy_Projects under `os.tmpdir()`, with Run_Files written by test helpers or by an Audit_Runner double, never by the real engine, so that `npm run check` stays fast.
- **The Audit_Runner** is tested with small child scripts in a temporary folder: one that prints a valid line, one that prints nothing, one that exits with 1, and one that sleeps past a 1-second deadline. The last one checks `timed-out`, that the process group is gone, and that no Run_File changed. One end-to-end test (`npm run test:e2e -w trick-or-test`, not part of `npm run check`) runs the built Audit_Child once on a small Decoy_Project with the repository's `node_modules` linked in.
- **The server** is tested through the SDK's in-memory transport and `Client` in a test file (tests may import the SDK; `src/` may not, except `server.ts`): `tools/list` gives four Tools with their annotations and schemas, a call gives `structuredContent` and one text item, bad arguments give `isError` with the Guiding_Error. A second test starts `node dist/mcp/server.js` with an unknown argument and checks the exit code 1 and the one line on standard error.
- **Red first.** Each task writes its failing output to `.trickortest/mcp-<task-id>-red.txt` with the file tools and quotes the failing line in its summary.

## Non-goals and honest limits

- The server does not prevent anything. It writes no test and no source, takes no write path, and reports conflicts. Property 4 shows that no sequence of calls changes `src/`, `test/` or `mutants/` of a Decoy_Project. The Lock remains the only guard of locked tests.
- `lockedTestsChanged` is a check at the start of `run_mutants`. It restores nothing; Layer 3 of the Lock does that.
- Every `run_mutants` call runs an Audit (about a minute on the example project): there is no cache in this scope.
- A list longer than its List_Cap is cut, and the rest is not reachable through the Tool in this scope (no Cursor). `list_survivors` gives at most 25 rows of a kind.
- `stale` compares modification times. A deleted Input_File, or a file copied with an old time, does not make the Run_Files Stale.
- The scope `all` can take longer than 300 seconds on a larger project. Then the person runs the CLI. There is no background job.
- The Token_Estimate is characters divided by 4, not a real tokenizer, so "about 700 tokens" is an estimate.
- Each MCP call may appear in the Lock_Log as `event-not-understood`, if Kiro sends hook events for MCP calls (not measured).
- If the grace time of 10 seconds ends before the Audit_Child has stopped its children, a grandchild process can run on until it finishes by itself.
- The working directory with which Kiro starts the server is not measured. The registration relies on the repository root.

## Decisions of the owner (3 December 2026)

1. **Lean scope, at most 10 leaf tasks**, because of the feature cutoff of 4 December 2026, 08:00 UTC. Dropped: the cache with its Inputs_Fingerprint and history field, the Cursor and Rest_Calls, the end-to-end task, and the line after the Lock's denial. They are listed under "Deferred to a later spec" in `requirements.md`.
2. **`lockedTestsChanged`** means the locked files of the Target_Project that differ from the Manifest now, and `run_mutants` refuses to run while that list is not empty.
3. **`autoApprove`** stays `[]` in `.kiro/settings/mcp.json`: Kiro asks before every call.
4. **The scope `all` over the deadline** answers `timed-out` with the Next_Step that asks the person to run the CLI in a terminal. There is no background job.
5. **The text of agent-guard 9.1** stays as it is. The steering file names `flag_test_conflict` and its three arguments.
6. **`stale`** is kept as a plain comparison of modification times against the Verdict_File.
