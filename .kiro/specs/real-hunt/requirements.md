# Requirements Document

## Introduction

This spec prepares the first real hunt: the agent `hunter` of the spec `agents-power`, in Kiro, with the Lock on and the MCP server `trickortest` registered, hunts the survivor `oath-7.4-negative-discount-allowed` of `examples/pricing` by writing a new test file. The coordinator runs the hunt; this spec gives the runbook and the script that later puts the Run_Files of the hunt in the place of the viewer's demo "after".

Out of scope: running Kiro, running the script on real data, a change to the viewer, a new block of the History screen (it needs a mockup that the owner approves), and a change to any locked file.

## Glossary

- **Hunt_Clone**: a fresh clone of `main`, after the merges of the specs `mcp-server` and `agents-power`, outside this working copy.
- **Hunt_Runbook**: `reports/hunt/RUNBOOK.md`.
- **Run_Files**: `mutation-report.json`, `verdict.json` and `history.jsonl`, as in the spec `agents-power`.
- **Hunt_Run_Files**: the Run_Files that `run_mutants` writes in `examples/pricing/reports/` of the Hunt_Clone.
- **Demo_After**: `apps/viewer/public/demo/after/`.
- **Demo_After_Script**: `scripts/demo-after.ts`.
- **Survivor_7_4**: the spec mutant `oath-7.4-negative-discount-allowed`.
- **Not_Measured_Points**: the seven rows of the table "Not measured" of `.kiro/specs/agents-power/design.md`.

## Requirements

### Requirement 1: The Hunt_Runbook

**User Story:** As the coordinator, I want the exact steps of the hunt, so that the hunt is run once, with nothing decided on the spot.

#### Acceptance Criteria

1. THE Hunt_Runbook SHALL say where the hunt runs: a Hunt_Clone, with `npm ci`, `npm run build`, the Lock on (the Manifest of `main` and the Manifest_Copy adopted on the first hook), and the server `trickortest` of `.kiro/settings/mcp.json`.
2. THE Hunt_Runbook SHALL say how to skip breeding and hunt the committed spec mutants, and how to breed with `smith` IF new spec mutants are needed.
3. THE Hunt_Runbook SHALL give the one message for `hunter`: hunt Survivor_7_4 with the four MCP tools only, and write one new test file.
4. THE Hunt_Runbook SHALL give one step for each Not_Measured_Point, with what counts as a yes and what counts as a no.
5. THE Hunt_Runbook SHALL list what is kept: the chat text, the Lock_Log, the Conflict_Log and the Hunt_Run_Files.
6. THE Hunt_Runbook SHALL give the exact commands and the commit message for the new test file, and SHALL say that the owner refreshes the Lock after the commit.
7. THE Hunt_Runbook SHALL say how the Demo_After_Script puts the Hunt_Run_Files in the Demo_After.
8. THE Hunt_Runbook SHALL say whether the History screen can show lock events today, and that a block for them needs a mockup approved by the owner.
9. THE Hunt_Runbook SHALL hold no absolute path of a machine.

### Requirement 2: The Demo_After_Script

**User Story:** As the owner, I want the demo "after" to be the real hunt, copied byte for byte, so that the viewer shows nothing that the run did not write.

#### Acceptance Criteria

1. THE command `node scripts/demo-after.ts <folder>` SHALL read the three Run_Files from the folder, and SHALL parse `mutation-report.json` with `mutationReportSchema`, `verdict.json` with `verdictSchema` and each line of `history.jsonl` with `historyRecordSchema` of `trick-or-test/report`.
2. THE Demo_After_Script SHALL check that `metadata.specName` of the verdict is `cart-pricing`, that `metadata.timestamp` of the verdict equals the `time` of the last line of `history.jsonl`, and that the mutation report holds Survivor_7_4.
3. IF a file is missing, does not parse or fails a check of criterion 2, THEN THE Demo_After_Script SHALL write nothing, SHALL print the file and the reason, and SHALL exit with code 1.
4. WHEN every check passes, THE Demo_After_Script SHALL copy the three files byte for byte to the Demo_After, or to the folder given with `--to <folder>` (for its tests), SHALL write no other file, and SHALL print the status of Survivor_7_4 in the mutation report.
5. THE Demo_After_Script SHALL accept `--dry-run`, which runs every check and writes nothing.
6. `tech.md` SHALL list the command, and SHALL say that the Demo_After is written by `npm run demo` or by this command from the Hunt_Run_Files, and never by hand.
7. THE Demo_After_Script SHALL also check what the committed tests of the viewer (`apps/viewer/test/demo/demo-files.test.ts`) hold for the Demo_After: `history.jsonl` has exactly two lines and the first equals the line of `apps/viewer/public/demo/before/history.jsonl`; Survivor_7_4 is `Killed` in the mutation report and its id is in `newlyKilledIds` of the second line; and no file holds `/home/`, `/Users/`, `/tmp/`, a drive letter path or `.trickortest`. IF one fails, THEN it SHALL write nothing, SHALL name the file and the test of the viewer that would fail, and SHALL exit with code 1, because those tests are committed and are not edited.
8. THE Demo_After_Script SHALL also check what `scripts/run-agreement.test.ts` (11.12) holds for the Demo_After: at least one test file is in `baselineTests` of the verdict and not in those of `apps/viewer/public/demo/before/verdict.json`, and at least one mechanical mutant (a verdict mutant whose species is not `Oathbreaker`) has a killing test in such a file. IF not, THEN it SHALL write nothing, name `verdict.json` and the test 11.12, and exit with code 1.
