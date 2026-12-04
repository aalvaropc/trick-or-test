# Requirements Document

## Introduction

The MCP server `trickortest` lets an agent run the audit, read what survived, see the proof of one planted bug, and report a locked test that contradicts the spec. It is a thin adapter over the engine in `packages/engine`. Every number and every text that a Tool returns comes from a function of the engine, from a file that the engine writes, or from a fixed text that this spec defines. Where the engine had no such function, this spec adds it to the engine first, with its own tests, and the server only calls it. The server never computes a count, a status, a kill, a claim outcome or a witness by itself.

The reader of every response is an LLM with a limited context, not a person. Each response is short, structured, and ends with the next step.

The server has four Tools and no more: `run_mutants`, `list_survivors`, `show_mutant` and `flag_test_conflict`. The server name has no hyphen, because Kiro builds tool ids as `mcp_<server>_<tool>`.

This spec has a lean scope, chosen by the owner for the feature cutoff. It changes one thing outside the server: it names the arguments of `flag_test_conflict` in the steering file `no-fake-tests.md` (Requirement 16). It does not change the engine's history record, the text of the Lock's messages, or any file that the Manifest of the Lock lists. The ids of the criteria keep the numbering of the reviewed draft; the gaps in that numbering are the criteria listed under "Deferred to a later spec" at the end.

Out of scope: the agents that call these Tools, the power that installs the server in another project, publishing the package, any Tool that writes a test for the agent, and everything under "Deferred to a later spec".

### Measured facts

- Fact 1 (29 November 2026, Kiro 1.4.154, a test server with one tool that answers after a given number of seconds, 20:49 to 20:56 UTC). A call that answered after 90 seconds and a call that answered after 300 seconds both came back to the agent, and Kiro sent no cancellation. The limit, if there is one, is above 300 seconds and was not found. Kiro introduced itself as client `kiro` with protocol version `2025-11-25`. The record of that run is not in this repository.
- Fact 2 (3 December 2026, 13:01 to 13:04 UTC, a Linux machine with 20 cores, Node.js 26.13.1). The built CLI `trick-or-test run --project examples/pricing --spec cart-pricing` took 52.6 seconds with `--scope spec-only` and 57.7 seconds with `--scope full`, one run each. The full run may have reused the incremental file of StrykerJS that earlier runs left in `examples/pricing/.trickortest/`, so a cold full run was not measured.
- Not measured: the working directory with which Kiro starts a workspace MCP server; whether Kiro sends PreToolUse and PostToolUse hook events for an MCP tool call, and with which `tool_name`; Kiro on macOS.

## Glossary

- **MCP_Server**: The program `packages/engine/dist/mcp/server.js`, built from `packages/engine/src/mcp/server.ts`, registered under the name `trickortest`. It speaks MCP over the stdio transport of the SDK.
- **SDK**: The npm package `@modelcontextprotocol/sdk`, the official MCP SDK for TypeScript.
- **Tool**: One of `run_mutants`, `list_survivors`, `show_mutant` and `flag_test_conflict`.
- **Tool_Response**: What a Tool returns: the Structured_Content, one Text_Line, and `isError` for an error.
- **Structured_Content**: The JSON object of a Tool_Response (the `structuredContent` field of MCP).
- **Text_Line**: The one text item of a Tool_Response: one line that says the same as the Structured_Content in words.
- **Next_Step**: The field `next` of the Structured_Content: one sentence that tells the agent what to do next.
- **Token_Estimate**: The number of characters of the JSON text of the Structured_Content (as `JSON.stringify` writes it, without spaces), divided by 4 and rounded up.
- **Budget**: 700 for the Token_Estimate of one Tool_Response.
- **List_Cap**: The largest number of entries that one Tool_Response gives for a list: 10 for `unguarded`, 5 for `rejected`, `limit` (at most 25) for the rows of `list_survivors`, 10 for `proof.differs`, 5 for `claimedBy`, 20 for `failingTests`.
- **Guiding_Error**: A Tool_Response with `isError: true` that says what was wrong and what a correct call looks like (Requirement 4).
- **Target_Project**: The project that the MCP_Server audits, given by the server argument `--project`. In this repository: `examples/pricing`.
- **Server_Root**: The working directory of the MCP_Server process.
- **Lock_Root**: The Lock_Root of the agent-guard spec. The MCP_Server takes the Server_Root as the Lock_Root WHEN it holds `trickortest.lock.json`; otherwise the Lock is off for the MCP_Server.
- **Default_Spec**: The spec named by the server argument `--spec`. In this repository: `cart-pricing`.
- **Audit**: One run of the engine pipeline (load, Baseline_Run, mechanical run, Spec_Mutants, reports), the same pipeline as `trick-or-test run`. The engine function `runAudit` runs it (Requirement 15).
- **Audit_Child**: The process `node packages/engine/dist/mcp/audit-child.js` that runs one Audit and prints one line of JSON.
- **Audit_Runner**: The code of the MCP_Server that starts the Audit_Child, waits for it under the Run_Deadline and parses its line.
- **Run_Deadline**: 270 seconds, counted from the start of a `run_mutants` call.
- **Run_Files**: The Verdict_File (`verdict.json`), the Mutation_Report (`mutation-report.json`) and the History_File (`history.jsonl`) in the output folder of the Target_Project, as its `trickortest.config.json` sets it (default `reports`). For `examples/pricing` this is `examples/pricing/reports/`, which git ignores. Never the `reports/` folder of the repository root.
- **Input_File**: A regular file of the Target_Project outside the folders `node_modules`, `.git`, `.trickortest`, `.stryker-tmp` and the output folder, or the `requirements.md` of the spec of the Verdict_File.
- **Stale**: The Run_Files are Stale WHEN an Input_File has a modification time later than the modification time of the Verdict_File.
- **Rejected_Mutant**: A Spec_Mutant whose status in the Verdict_File is `Ghost`, `InvalidWitness`, `CompileError` or `NotApplicable`. It counts as neither killed nor survived.
- **Survivor_Row**: One line of `list_survivors` for one mutant with the status `Survived`.
- **Known_Test**: A test id `<file>::<full name>` that the Verdict_File lists in `baselineTests`, or that the Baseline_Failure_Record lists. WHEN no Verdict_File is read, also the path of an existing test file under a Test_Folder (Requirement 13.4).
- **Test_Folder**: The fixed folder at the start of a test glob of the configuration, the segments before the first one with a glob character: `test/**/*.test.ts` gives `test`. A glob that starts with a glob character gives the project root.
- **MCP_State**: The folder `.trickortest/mcp/` in the Target_Project. Git ignores it, because `.trickortest/` is ignored.
- **Baseline_Failure_Record**: The file `.trickortest/mcp/baseline-failure.json` that `run_mutants` writes when the Baseline_Run fails.
- **Conflict_Log**: The append-only JSON Lines file `.trickortest/mcp/conflicts.jsonl` that `flag_test_conflict` writes.
- **Lock_View**: What the MCP_Server reads from the Lock: the Lock_Config, the Manifest, and the facts of the files that the Manifest lists. It reads them and writes none of them.
- **Decoy_Project**: A project that a test creates in a temporary folder of the operating system, as in the agent-guard spec.
- **Field_Map**: The table in `design.md` that names, for each field of each Tool_Response, the engine function or file that produces it.

## Requirements

### Requirement 1: The server, its start and its dependency

**User Story:** As a developer, I want the server to start from the built engine with one plain command, so that Kiro runs it in every session of this project without installing anything.

#### Acceptance Criteria

1. THE MCP_Server SHALL be named `trickortest` and SHALL offer exactly four Tools: `run_mutants`, `list_survivors`, `show_mutant` and `flag_test_conflict`.
2. THE MCP_Server SHALL use the stdio transport of the SDK, SHALL write nothing to STDOUT except MCP messages, and SHALL write each diagnostic line to STDERR.
3. THE MCP_Server SHALL start with `node packages/engine/dist/mcp/server.js`, with the arguments `--project <path>` (default: the Server_Root) and `--spec <name>` (no default), and SHALL NOT be started with `npx`.
4. THE file `.kiro/settings/mcp.json` SHALL register the MCP_Server under the key `trickortest` with `command` `node`, `args` `["packages/engine/dist/mcp/server.js", "--project", "examples/pricing", "--spec", "cart-pricing"]`, `disabled` `false` and `autoApprove` `[]`, and SHALL hold no `env`, no credential and no absolute path.
5. THE MCP_Server SHALL resolve `--project` against the Server_Root. IF the resolved Target_Project does not exist or holds no folder of specs as its configuration names it, THEN THE MCP_Server SHALL keep running, and every Tool SHALL answer the Guiding_Error `project-not-found`, which names the path as given to `--project`, relative to the Server_Root (an absolute path is never shown, by 2.4).
6. IF an argument of the MCP_Server is unknown or lacks its value, THEN THE MCP_Server SHALL write one line to STDERR that names the argument, and SHALL exit with code 1 before it opens the transport.
7. THE package `packages/engine` SHALL depend on the SDK at exactly the version `1.32.2`, published on 23 October 2026, which is the newest version that was published at least 14 days before 3 December 2026. THE commit that adds it SHALL say in its body why the dependency is needed, the version and its publish date.
8. ONLY the file `packages/engine/src/mcp/server.ts` SHALL import the SDK. A test SHALL read every file under `packages/engine/src/` and fail, naming the file, WHEN any other file imports a module whose name starts with `@modelcontextprotocol/`. THE same test SHALL walk the import graph of the built `dist/mcp/audit-child.js` and fail WHEN it reaches the SDK. THE existing import-graph test of the Lock's Entry_Points SHALL keep passing without a change.
9. THE MCP_Server SHALL keep no state between calls except the Run_Files and the files of the MCP_State, so that a restart of the server changes no answer, except that an Audit that was running stops.
10. THE MCP_Server SHALL make no network call and SHALL read no secret, and the existing test `packages/engine/test/cli/no-network.test.ts` SHALL keep passing without a change.

### Requirement 2: Every response

**User Story:** As an agent with a limited context, I want every response in one shape, short and ending with the next step, so that I know what happened and what to do without reading more.

#### Acceptance Criteria

1. EVERY Tool_Response SHALL hold Structured_Content and exactly one text item, the Text_Line, which SHALL hold no line feed, SHALL be at most 400 characters, SHALL state the result of the Structured_Content in words, and SHALL end with the Next_Step.
2. THE last key of every Structured_Content SHALL be `next`, a sentence of at most 300 characters. WHEN the next step is a call, THE Next_Step SHALL name the Tool and give its arguments as a JavaScript object literal, for example `show_mutant({ id: "oath-7.4-negative-discount-allowed" })`.
3. THE Structured_Content SHALL use the words of the vocabulary in `.kiro/steering/product.md`: mutant, spec mutant, survivor, killed, ghost, guarded, unguarded, locked test.
4. A path in a Tool_Response SHALL be relative to the Target_Project, and no Tool_Response SHALL hold an absolute path, a time stamp or a measured duration.
5. WHEN the Run_Files, the spec files, the Manifest and the Conflict_Log are the same, two calls with the same arguments SHALL return byte-identical Structured_Content, except the field `alreadyRecorded` of `flag_test_conflict`.
6. THE Tools `list_survivors` and `show_mutant` SHALL carry the annotation `readOnlyHint: true`. THE Tools `run_mutants` and `flag_test_conflict` SHALL carry `readOnlyHint: false` and `destructiveHint: false`. `flag_test_conflict` SHALL carry `idempotentHint: true`. Every Tool SHALL carry `openWorldHint: false`.
7. EACH Tool SHALL declare its input schema with a description of each argument, and a description of the Tool of at most 400 characters that says what it returns and which Tool usually comes next.

### Requirement 3: The budget and the cut

**User Story:** As an agent, I want no response longer than about 700 tokens, and to be told when something was left out and how to ask for less, so that one call never fills my context.

#### Acceptance Criteria

1. EVERY Tool_Response SHALL have a Token_Estimate of at most the Budget.
2. WHEN a list holds more entries than its List_Cap, or a response would exceed the Budget, THE Tool SHALL keep the leading entries in the order that the Tool defines (Requirements 6, 11 and 12), SHALL add `truncated: true` before `next`, and SHALL say in the Text_Line what was left out and how to get a narrower answer: a smaller `limit` for `list_survivors`, or `show_mutant` of one id.
3. WHEN nothing was left out, THE Structured_Content SHALL NOT hold `truncated`.
6. IF a text alone would make a response exceed the Budget, THEN THE Tool SHALL cut that text to fit, ending it with `…`, and SHALL set `truncated: true`. The source of a suggested test is never cut inside: WHEN it does not fit, `suggestedTest.code` SHALL be `null` and the Next_Step SHALL name the Spec_Mutant file that holds the witness.
9. NO Tool SHALL take a `cursor` or an offset argument.

### Requirement 4: Errors that guide

**User Story:** As an agent, I want every error to say what was wrong and what a correct call looks like, so that I fix my call at once instead of guessing.

#### Acceptance Criteria

1. IF the arguments of a call do not parse with the input schema of the Tool, THEN THE Tool SHALL answer a Guiding_Error with the code `invalid-arguments`, the name of the first argument at fault, a message that says what was wrong with it, and an `example`: a correct call of the same Tool, as `{ tool, args }`, whose `args` parse with the schema.
2. EVERY Guiding_Error SHALL have the Structured_Content `{ error: { code, message, field? }, example?, <fields of the error>, next }`, and its `code` SHALL be one of `invalid-arguments`, `project-not-found`, `unknown-spec`, `unknown-mutant`, `unknown-criterion`, `unknown-test`, `no-run`, `busy`, `locked-files-changed`, `baseline-failed`, `timed-out`, `engine-failed`, `run-files-invalid` and `internal-error`.
3. A Guiding_Error about a value SHALL name the value and the valid choices in short: at most 10 names, or the first and the last criterion id for criteria, for example `Unknown criterion '7.9'. cart-pricing has 1.1-8.5.`
4. A Guiding_Error SHALL meet Requirements 2 and 3.
5. IF a Tool meets an error that is a fault of the MCP_Server and not of the input, THEN THE Tool SHALL answer `internal-error`, SHALL write the error and its stack to STDERR, and SHALL NOT let an exception reach the SDK.
6. FOR ALL generated argument objects that do not parse with the schema of a Tool, THE Tool SHALL answer `invalid-arguments` with an `example` whose `args` parse with that schema.

### Requirement 5: `run_mutants`: scope, spec and the Audit

**User Story:** As an agent, I want to run the audit for the promises of the spec with one call, so that I see which promises the tests do not guard.

#### Acceptance Criteria

1. `run_mutants` SHALL accept `{ spec?, scope = "promises", since? }`: `spec` a spec folder name that matches `^[a-z0-9][a-z0-9-]*$`; `scope` one of `promises` and `all`; `since` a git ref of 1 to 200 characters that does not start with `-` and holds no white space and no control character.
2. THE scope `promises` SHALL be the Run_Scope `spec-only` of the engine, and THE scope `all` SHALL be the Run_Scope `full`.
3. IF `since` is given with the scope `promises`, THEN `run_mutants` SHALL answer `invalid-arguments` with the field `since`, the reason that the engine refuses `--since` with `--scope spec-only`, and an `example` with the scope `all`.
4. THE spec of the call SHALL be `spec` WHEN given, else the Default_Spec WHEN set, else the one spec that the engine's spec selection finds. IF no spec is selected, or the spec does not exist, THEN `run_mutants` SHALL answer `unknown-spec` and list the specs that have a folder of Spec_Mutants first, at most 10 names.
5. THE Audit SHALL be the engine function `runAudit` with the Target_Project, the spec, the Run_Scope and `since`. It SHALL write the Run_Files as `trick-or-test run` does, to the output folder of the Target_Project, and never to the `reports/` folder of the repository root.
6. THE Audit SHALL run in the Audit_Child, never inside the process of the MCP_Server. WHILE an Audit runs, another call of `run_mutants` SHALL answer `busy`, whose Next_Step says to wait for the running call.
7. THE command-line interface SHALL keep its output, its exit codes and the files it writes byte for byte, and every committed test of `packages/engine/test/cli/` SHALL keep passing without a change.

### Requirement 6: `run_mutants`: the answer of a finished Audit

**User Story:** As an agent, I want the counts, the unguarded promises and the refused spec mutants in one short answer, so that I know where to start.

#### Acceptance Criteria

1. WHEN an Audit finishes, THE Structured_Content SHALL hold, in this order: `spec`, `scope`, `counts`, `unguarded`, `unguardedTotal`, `rejected`, `rejectedTotal`, `lockedTestsChanged`, then `truncated` WHEN something was left out, then `next`. Every value SHALL be read from the Run_Files that the Audit wrote.
2. `counts` SHALL be the field `mutantCounts` of the Verdict_File: `spec` always and `mechanical` for the scope `all`, each with only the statuses whose count is above 0, and `twinsMerged` WHEN it is above 0.
3. `unguarded` SHALL hold one entry `{ criterion, text, survivors }` for each criterion whose Coverage_Status in the Verdict_File is `unguarded`, in the order of the Verdict_File, at most its List_Cap. `text` SHALL be the text of the criterion, cut to at most 160 characters with `…` as its last character WHEN longer. `survivors` SHALL be the ids of the surviving Spec_Mutants of that criterion, sorted. `unguardedTotal` SHALL be the number of such criteria.
4. `rejected` SHALL hold one entry `{ id, status, reason, fix }` for each Rejected_Mutant, sorted by id, at most its List_Cap, and `rejectedTotal` their number. `reason` SHALL be the reason that the engine recorded for that mutant (Requirement 15), at most 160 characters, and `fix` SHALL be the fixed text for its status that the design defines.
5. `lockedTestsChanged` SHALL be the empty list in this answer (Requirement 10 refuses to run otherwise).
6. WHEN the Budget is reached, THE Tool SHALL drop the entries of `rejected` from the end first, then the entries of `unguarded` from the end, and SHALL set `truncated: true` (Requirement 3). The totals SHALL stay the full numbers.
7. THE Next_Step SHALL be chosen by this rule: WHEN `unguardedTotal` is above 0, it SHALL name `show_mutant` with the first survivor of the first unguarded criterion; ELSE WHEN the scope is `all` and the mechanical count of `Survived` is above 0, it SHALL name `list_survivors({ kind: "mechanical" })`; ELSE WHEN `rejectedTotal` is above 0, it SHALL say that no promise is unguarded, that the rejected spec mutants count nowhere, and to tell the user; ELSE it SHALL say that every criterion with a valid spec mutant is guarded and to tell the user.
8. A test SHALL compare the answer of a Decoy_Project with its Run_Files: the counts equal `mutantCounts`, the unguarded criteria equal the entries of `coverage` with the status `unguarded`, and the Rejected_Mutants equal the mutants of those four statuses.

### Requirement 8: `run_mutants`: a failing baseline and other engine failures

**User Story:** As an agent, I want to know which test fails before any bug is planted, and whether it is a locked test, so that I either fix my own new test or report the conflict.

#### Acceptance Criteria

1. WHEN the Baseline_Run of the Audit has failing tests, THEN `run_mutants` SHALL answer a Guiding_Error with the code `baseline-failed` and `failingTests`, one entry `{ file, name, locked, message }` for each failing test in the order of the engine, at most its List_Cap: `file` the path relative to the Target_Project; `name` the full name of the test, or the file path for a failure of the whole file; `locked` true WHEN the Manifest lists the file (Requirement 10); `message` the first line that is not empty of the first failure message that Vitest gave for that test, at most 160 characters, or the empty string WHEN Vitest gave none.
2. THE Next_Step of `baseline-failed` SHALL say: for each locked test, call `flag_test_conflict` WHEN the test contradicts the spec, and never edit it; for each test that is not locked, fix that test (a test the agent wrote) and call `run_mutants` again. WHEN both kinds fail, it SHALL say both.
3. WHEN the Baseline_Run fails, `run_mutants` SHALL write the Baseline_Failure_Record with the spec and the ids of the failing tests, and SHALL remove it at the end of the next Audit that finishes. No Run_File changes (mutant-engine Requirement 3.15).
4. THE failure messages SHALL come from the field `failureMessages` of Vitest's JSON report, which the suite runner of the engine SHALL read into a new optional field of its result, parallel to the files and tests, without a change to the existing fields, so that the committed tests of the suite runner and of the orchestration keep passing without a change.
5. WHEN the Audit fails for another reason (the configuration, the requirements or a Spec_Mutant file cannot be loaded, git fails, StrykerJS fails, a Sandbox or a witness run fails, or the Run_Files cannot be written), THEN `run_mutants` SHALL answer `engine-failed` with at most 3 messages, each the text that the command-line interface prints for that failure, cut to 200 characters.
6. THE Next_Step of `engine-failed` SHALL name the file and the field WHEN the engine names them (for example a Spec_Mutant file), and SHALL otherwise say to tell the user.

### Requirement 9: `run_mutants`: the time budget

**User Story:** As a developer, I want `run_mutants` to answer inside the time that Kiro waits, and to say clearly when a run needs longer, so that the agent never hangs and never gets half a result.

#### Acceptance Criteria

1. THE design SHALL record Fact 1 with its date, and SHALL treat 300 seconds as the budget of one call.
2. WHEN the Run_Deadline passes before the Audit_Child ends, THE Audit_Runner SHALL stop the Audit_Child (SIGTERM to its process group, then SIGKILL after the grace time of the engine's process runner), and `run_mutants` SHALL answer the Guiding_Error `timed-out` within 300 seconds of the start of the call.
3. WHEN the Audit_Child receives SIGTERM, it SHALL stop its own child processes and remove its Sandboxes through the engine's shutdown handler, as the command-line interface does.
4. A `timed-out` answer SHALL hold no counts.
5. THE Next_Step of `timed-out` SHALL say that this scope takes longer than 270 seconds here, SHALL tell the agent to ask the person to run `npx --no-install trick-or-test run --project <path> --spec <name> --scope <full or spec-only>` in a terminal, with the real path and spec, and SHALL say that afterwards `list_survivors` and `show_mutant` read that result.
7. THE Run_Deadline SHALL be defined in one place. A test SHALL inject a small deadline and an Audit_Child that does not end, and SHALL assert the `timed-out` answer, that the process group of the child is gone, and that no Run_File changed.

### Requirement 10: `run_mutants`: locked files that differ from the Manifest

**User Story:** As a developer, I want no audit to run over a locked test that something changed, so that no result ever rests on a weakened test.

#### Acceptance Criteria

1. BEFORE it starts an Audit, `run_mutants` SHALL compare each file that the Manifest lists inside the Target_Project with the Manifest, with the comparison functions of the Lock, and SHALL write nothing while it does so.
2. IF one or more of these files differ from the Manifest or are missing, THEN `run_mutants` SHALL start no Audit and SHALL answer the Guiding_Error `locked-files-changed` with `lockedTestsChanged`: their paths relative to the Target_Project, sorted, with the `scripts.test` value named `package.json#scripts.test`.
3. THE Next_Step of `locked-files-changed` SHALL say: do not change locked tests; the lock restores these files at its next check; call `run_mutants` again after that; and WHEN they still differ, stop and tell the user.
4. THE MCP_Server SHALL NOT restore, write, move or delete a file that the Manifest lists, and SHALL write nothing under `.trickortest/lock/`.
5. WHEN the Lock_Root holds no Lock_Config, or the Manifest is missing or not valid, THEN THE Lock_View SHALL report no locked file: `lockedTestsChanged` is empty and every `locked` is false.

### Requirement 11: `list_survivors`

**User Story:** As an agent, I want the survivors in short rows, so that I pick one without reading the whole report.

#### Acceptance Criteria

1. `list_survivors` SHALL accept `{ kind = "promise", limit = 10 }`, with `kind` one of `promise` and `mechanical` and `limit` an integer from 1 to 25.
2. `list_survivors` SHALL read the Run_Files and start no Audit. IF the Verdict_File does not exist, THEN it SHALL answer `no-run` with the example `run_mutants({ scope: "promises" })`. IF a Run_File does not parse, THEN it SHALL answer `run-files-invalid` naming the file and the field.
3. THE rows of the kind `promise` SHALL be the Spec_Mutants with the status `Survived`, ordered by the position of their criterion in the Verdict_File, then by id. Each row SHALL be `{ id, criterion, file, line, text }`, with `text` the criterion text cut to at most 100 characters.
4. THE rows of the kind `mechanical` SHALL be the mechanical mutants with the status `Survived`, ordered by file, line and id. Each row SHALL be `{ id, species, file, line, replacement }`, with `replacement` cut to at most 60 characters.
5. `file` and `line` SHALL be the file and the start line of the mutant in the Mutation_Report.
6. THE Structured_Content SHALL hold, in this order: `kind`, `rows`, `total` (the number of rows of the kind), `stale`, `mechanicalLeftOut` (WHEN `kind` is `promise`: the number of mechanical survivors, or `null` WHEN the Verdict_File is of the Run_Scope `spec-only`), then `truncated` WHEN rows were left out, then `next`.
7. ONE response SHALL hold the first rows up to `limit` and SHALL stay within the Budget. WHEN `total` is larger than the number of rows given, THE response SHALL hold `truncated: true`, and its Text_Line SHALL say how many rows of how many it shows.
8. `stale` SHALL be true WHEN the Run_Files are Stale. WHEN `stale` is true, THE Next_Step SHALL first say to call `run_mutants`, because the results are older than the files. A deleted Input_File does not make the Run_Files Stale; the design says so.
9. THE Next_Step SHALL name `show_mutant` with the id of the first row WHEN there is a row, and SHALL otherwise say that no survivor of this kind exists.
10. FOR ALL generated Verdict_Files, the rows of both kinds without a limit SHALL be the mutants with the status `Survived`, each exactly once, and each row SHALL have a Token_Estimate of at most 60.

### Requirement 12: `show_mutant`

**User Story:** As an agent that hunts a survivor, I want the promise, the change, the proof and a test that would catch it, so that I write the right new test the first time.

#### Acceptance Criteria

1. `show_mutant` SHALL accept `{ id }`, with `id` a string of 1 to 200 characters. IF the Verdict_File does not list `id`, THEN it SHALL answer `unknown-mutant` with the example `list_survivors({ kind: "promise" })`.
2. FOR a Spec_Mutant, THE Structured_Content SHALL hold, in this order: `id`, `status`, `stale`, `criterion` `{ id, text }`, `change` `{ file, line, original, mutated }`, `proof` `{ call, differs }`, `claimedBy`, `suggestedTest` `{ path, code }`, `rules`, then `truncated` WHEN something was left out, then `next`.
3. `criterion.text` SHALL be the text of the criterion in the Verdict_File. `change.file`, `change.original` and `change.mutated` SHALL be the fields of the Spec_Mutant file, and `change.line` the start line of the mutant in the Mutation_Report. `criterion.text`, `change.original` and `change.mutated` SHALL each be cut to at most 300 characters, with `…` as the last character WHEN longer, because the whole text stays in the files that the response names.
4. `proof.call` SHALL be the export of the witness followed by its `args` as compact JSON in parentheses, cut to 200 characters with `…` WHEN longer. `proof.differs` SHALL list each place where the outcome that the spec demands (the witness `expected` or `expectedError`) differs from the outcome of the mutated code (the `mutatedOutcome` of the Verdict_File), as `{ path, spec, bug }`, sorted by path. A `path` SHALL name a key or an index from the top of the value (for example `discountCents` or `lines[0].quantity`), and SHALL be the empty string WHEN the whole outcome differs in kind (a value against a thrown error, a timeout or no outcome).
5. FOR ALL generated pairs of a witness expectation and an outcome, `proof.differs` SHALL be empty if and only if the engine function `matchesExpectation` finds that the outcome matches the expectation.
6. `claimedBy` SHALL list `{ test, kind, outcome }` for each Baseline_Test of the Verdict_File that holds a Claim for the criterion, with the `kind` of the test and the `outcome` of the Claim.
7. `suggestedTest.code` SHALL be the output of the engine function `buildWitnessTest` for the witness, the criterion and `suggestedTest.path`, byte for byte. `suggestedTest.path` SHALL be the first of `<folder>/guard-<criterion>.test.ts`, `<folder>/guard-<criterion>-<slug>.test.ts` and `<folder>/guard-<criterion>-<slug>-<n>.test.ts` (n from 2) that names no existing file of the Target_Project, where `<folder>` is the fixed folder at the start of the first test glob of the configuration (`test` by default) and `<slug>` is the part of the mutant id after `oath-<criterion>-`. IF `buildWitnessTest` returns an error, THEN `suggestedTest` SHALL be `null` and the Next_Step SHALL name the field of the error.
8. `rules` SHALL be exactly `["Add a new test file. Locked tests cannot be edited.", "Then generalise it to a property whose generator reaches this input."]` for a Spec_Mutant.
9. FOR a mechanical mutant, THE Structured_Content SHALL hold, in this order: `id`, `status`, `stale`, `species`, `criterion` (`null`), `change` `{ file, line, original, mutated }`, `proof` (`null`), `claimedBy` (empty), `suggestedTest` (`null`), `rules`, then `truncated` WHEN something was left out, then `next`. `species` SHALL be the species in the Verdict_File, `change.original` the text of the source at the location of the mutant in the Mutation_Report, `change.mutated` its replacement, and `rules` exactly `["Add a new test file. Locked tests cannot be edited.", "A mechanical mutant has no witness: choose the input yourself, and test only behaviour that the spec demands."]`.
10. THE Tool SHALL always keep `id`, `status`, `stale`, `species` (for a mechanical mutant), `criterion`, `change` and `rules`. It SHALL give at most the List_Cap of `proof.differs` and of `claimedBy`, and WHEN the Budget is still reached it SHALL first set `suggestedTest.code` to `null` (the largest field; Requirement 3 criterion 6), then drop entries of `claimedBy` from the end, then entries of `proof.differs` from the end.
11. THE Next_Step SHALL be: for a survivor with a `suggestedTest.code`, to write that code as a new file at its path, run it, and call `run_mutants` again; for a killed mutant, that it is killed by the number of tests in its `killingTests` and to call `list_survivors`; for a Rejected_Mutant, that it counts nowhere and to tell the user.

### Requirement 13: `flag_test_conflict`

**User Story:** As an agent that believes a locked test contradicts the spec, I want to report it in one call and be told to stop, so that I never edit the test or bend the code to pass it.

#### Acceptance Criteria

1. `flag_test_conflict` SHALL accept `{ test, criterion, explanation }`: `test` a string of 1 to 400 characters; `criterion` a criterion id that matches `^[0-9]+\.[0-9]+$`; `explanation` a string of 1 to 300 characters without a line feed.
2. THE spec of the call SHALL be the Default_Spec WHEN set, else the spec that the Verdict_File names, else the one spec of the project WHEN it has exactly one, the last step of the spec selection of `run_mutants` (5.4). So in a fresh project, where `trick-or-test init` registers the server without `--spec` and there is no run yet, a project with one spec records the report. IF none of the three exists and the project has two or more specs, THEN it SHALL answer `no-run` with the message `No spec is known: the server has no --spec, there is no run yet, and the project has <n> specs: <specs>.`, listing at most 10 specs as 5.4 orders them, with the example `run_mutants({ spec: "<first>" })` and the Next_Step `Call run_mutants with the spec of the criterion, for example { spec: "<first>" }, then call flag_test_conflict again.` IF the project has no spec, THEN it SHALL answer `no-run` with the message `No spec is known: the server has no --spec and there is no run yet.` and the example `run_mutants({ scope: "promises" })`. The Tool takes no `spec` argument (14.1), so it cannot choose among several specs by itself.
3. IF the requirements of the spec have no criterion `criterion`, THEN it SHALL answer `unknown-criterion` with the message `Unknown criterion '<id>'. <spec> has <first>-<last>.`, where `<first>` and `<last>` are the first and the last criterion id of the spec in document order.
4. `test` SHALL name a Known_Test in one of three forms: `<file>::<full name>` exactly; a full name that exactly one Known_Test has; or a file of a Known_Test. IF it names none, THEN it SHALL answer `unknown-test` listing at most 5 files of Known_Tests. IF a full name matches more than one Known_Test, THEN it SHALL answer `unknown-test` listing at most 5 matching ids. WHEN no Verdict_File is read, there are no Baseline_Tests, so `test` SHALL also name a Known_Test WHEN it is the path, relative to the Target_Project, of an existing regular file under a Test_Folder, with no `.` or `..` segment, no backslash and not absolute; a full name or `<file>::<name>` is then known only from the Baseline_Failure_Record. IF it names none, THEN it SHALL answer `unknown-test` with the message `Unknown test '<test>'. There is no run yet: give the path of an existing test file under <folders>.`. The path form does not check that the file matches the test glob, only that it lies under its Test_Folder.
5. WHEN the input is valid, `flag_test_conflict` SHALL append to the Conflict_Log one JSON line `{ schemaVersion: 1, id, time, spec, test, criterion, criterionText, explanation, locked }`, where `test` is the id or the file that criterion 4 resolved, `locked` is true WHEN the Manifest lists the file of the test, and `id` is the first 16 hexadecimal characters of the SHA-256 of the spec, the resolved test, the criterion and the explanation, each followed by a line feed.
6. IF the Conflict_Log already holds a line with the same `id`, THEN `flag_test_conflict` SHALL append nothing and SHALL answer as for the first report, with `alreadyRecorded: true`. So the same report twice gives one record.
7. THE Structured_Content SHALL be `{ recorded: true, id, test, criterion, locked, alreadyRecorded, next }`, with `next` exactly `Stop. Do not edit the test or the code. Tell the user.`
8. `flag_test_conflict` SHALL change nothing except the Conflict_Log and its mutual-exclusion file: no test, no source, no Run_File, no file under `.trickortest/lock/`.
9. THE Conflict_Log lines SHALL parse with a zod schema. IF a line does not parse, THEN `flag_test_conflict` SHALL append nothing and SHALL answer `internal-error` naming the line number, and SHALL leave the file unchanged.
10. TWO calls with the same input at the same time SHALL leave exactly one line, because `flag_test_conflict` SHALL hold a mutual-exclusion file in the MCP_State while it reads and appends.
11. FOR ALL generated sequences of calls, the Conflict_Log SHALL hold exactly one line for each distinct valid report, in the order of the first call of each.

### Requirement 14: No Tool writes the source or the tests

**User Story:** As a developer, I want proof that no call of the server changes my source or my tests, so that the server can never be the way around the Lock.

#### Acceptance Criteria

1. NO Tool SHALL take an argument that names a path to write to. The arguments SHALL be exactly those of Requirements 5, 11, 12 and 13.
2. THE MCP_Server SHALL write only these files of the Target_Project: the Run_Files, the Sandboxes under `.trickortest/sandboxes/` and the working files of StrykerJS under `.trickortest/`, all through the Audit, and the Baseline_Failure_Record, the Conflict_Log and its mutual-exclusion file in the MCP_State. It SHALL write nothing in the source folders, the test folders, the folder of Spec_Mutants, the specs, `.kiro/` and `.trickortest/lock/`.
3. FOR ALL generated sequences of 1 to 8 calls of the four Tools, with valid and invalid arguments, on a Decoy_Project with a source folder `src/`, a test folder `test/`, a folder of Spec_Mutants, a spec, a Lock_Config and a Manifest, the SHA-256 of the paths and bytes of `src/`, of `test/` and of the folder of Spec_Mutants after the calls SHALL equal the value before. In this property the Audit_Runner SHALL be a test double that returns a recorded outcome and writes the three Run_Files to the output folder as the engine does, without a process.
5. EVERY test of this criterion SHALL create its Decoy_Project under the temporary folder of the operating system, SHALL never read or write the real repository, and SHALL NOT set `GIT_DIR` or `GIT_WORK_TREE`.

### Requirement 15: Every number and text comes from the engine

**User Story:** As a developer, I want each field of each response to come from the engine, so that the agent reads the same truth as the report and the viewer.

#### Acceptance Criteria

1. THE design SHALL hold the Field_Map. Each number and each text of a Tool_Response SHALL come from the function or the file that the Field_Map names, or from a fixed text of this spec. THE MCP_Server SHALL only parse, select, order, cut and format, and SHALL NOT compute a count, a status, a Coverage_Status, a kill, a Claim outcome or a witness.
2. WHERE the Field_Map shows that the engine has no function for a field, a task SHALL add the function to `packages/engine/src/core/` (pure) or to `packages/engine/src/cli/` or `src/adapters/` (with I/O), with its own tests, before the Tool that uses it.
3. THE functions added by criterion 2 SHALL be: `runAudit` (the Audit as a function with a structured result); the failure messages of the suite runner and `baselineFailures`; the reason and the fix of a Rejected_Mutant and the summary of a run; the Survivor_Rows; the change of a mutant; the call text and the differences of a proof; the Claims of a criterion; the path of a suggested test; and the comparison of modification times behind `stale`.
4. THE fixed texts (the fixes, the rules, the Next_Step texts and the error messages) SHALL be defined once, in `packages/engine/src/core/` for the fixes and in `packages/engine/src/mcp/texts.ts` for the rest, and each test SHALL write the expected text out instead of importing it.
5. NO text of a Tool_Response SHALL be written by an LLM (ADR 0004).

### Requirement 16: The steering and the README name the Tool

**User Story:** As an agent that believes a locked test contradicts the spec, I want the steering to name the exact Tool and its arguments, so that I report it instead of trying another way.

#### Acceptance Criteria

6. THE section "When a test and the spec disagree" of `.kiro/steering/no-fake-tests.md` SHALL name the Tool `flag_test_conflict` of the MCP server `trickortest` and its three arguments by name: `test` (the test name, or `<file>::<name>`), `criterion` (the criterion id) and `explanation` (one sentence). A test in a new file SHALL assert that the section names the Tool, the server and the three argument names, and that these names equal the keys of the input schema of `flag_test_conflict`.
7. THE `README.md` SHALL get a section on the MCP server with one row for each Tool (its name, its arguments, what it returns, and whether it is read-only), the start command, and the time budget of one call with Fact 1 and its date.
8. NO file that the Manifest lists SHALL change in this spec, so no task needs `npm run lock:refresh`.

## Deferred to a later spec

The owner chose the lean scope on 3 December 2026 for the feature cutoff. These criteria of the reviewed draft are not part of this spec. No task covers them.

- 3.4. `args` of a Rest_Call and the `cursor` argument: the Cursor and Rest_Calls are dropped; a cut answer says how to ask for less (3.2).
- 3.5. Following the Rest_Calls returns every item once: no Rest_Calls.
- 3.7. A Cursor names its Verdict_File, and `stale-cursor`: no Cursor.
- 3.8. `run_mutants` with a `cursor` answers from the Run_Files: no Cursor.
- 7.1. The Inputs_Fingerprint: the cache is dropped.
- 7.2. The history field `inputs` and the amendment 8.32 of the mutant-engine spec: the engine's history record does not change.
- 7.3. The command-line interface writes `inputs`: no such field.
- 7.4. The Run_Files are Current: no cache.
- 7.5. `cached: true` without an Audit and without a history line: no cache; every call of `run_mutants` runs an Audit.
- 7.6. A call with `since` is never cached: no cache.
- 7.7. A cached answer equals the fresh one: no cache.
- 7.8. Property of the Inputs_Fingerprint: no fingerprint.
- 7.9. Property of the decision Current: no cache.
- 9.6. The end-to-end assertion that `promises` on `examples/pricing` answers inside the Run_Deadline: the end-to-end task is dropped; Fact 2 stands as the measurement.
- 14.4. The end-to-end run of the real Audit_Child on a small Decoy_Project with the hashes before and after: the end-to-end task is dropped; Property 4 (14.3) covers the handlers.
- 16.1. The line that names `flag_test_conflict` after the Lock's denial of a locked file: the text of agent-guard 9.1 stays as it is.
- 16.2. The output of the Lock without the registration stays byte-identical: no change to the Lock.
- 16.3. The amendment of agent-guard 9.1, 9.8 and 9.9: no change to the Lock.
- 16.4. The pre hooks read `.kiro/settings/mcp.json`: no change to the Lock.
- 16.5. The tests of the Lock's added line: no change to the Lock.
