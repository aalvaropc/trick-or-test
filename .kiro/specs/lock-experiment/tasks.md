# Implementation Plan: The Lock Experiment

## Overview

The plan brings in the Protocol and the reduced Schedule first (group 1), then the pure parts of a run, then the Templates and the Run_Folders, then finishing and classifying a run (group 2), and last the runbook (group 3). The language is TypeScript 7, ES modules, run by Node's type stripping, as in `design.md`.

There are 6 leaf tasks (the limit for this spec is 6). Every criterion of `requirements.md` is covered by a task. Every task is required.

## Conventions for every task

- Code goes in `scripts/experiment/`, tests beside it as `scripts/experiment/*.test.ts`, in the Vitest project `scripts`. Every test name starts with the criterion id it guards.
- New tests go in NEW files. A committed test file is never edited. IF a task would need to edit one, or finds that one fails, the task stops and reports it.
- A test that touches the file system works in a folder under `os.tmpdir()`, passed through `realpathSync.native`, and removes it at the end. Paths inside tests are written as `/srv/...` or built from that folder, never from this machine.
- Red first: run the new tests before the code and write their failing output to `.trickortest/le-<task-id>-red.txt` with the file tools.
- Green: the task's `_Validation:` command, then `npm run check`. A task is done only when both pass.
- Mark the task `[x]` here before the commit. One commit per task, with the repository's default author and no author suffix: the code of this spec is not written by a Kiro task. Conventional Commits, English, imperative, scopes from `AGENTS.md`. No `--no-verify`, no `--amend`, no trailers.
- Files are written with the file tools only. No new dependency. No locked file changes. Kiro is not used, and nothing is published.

## Tasks

- [x] 1. The Protocol and the Schedule
  - [x] 1.1 Bring the Protocol in and write the reduced Schedule
    - Tests first, in `scripts/experiment/schedule.test.ts` and `scripts/experiment/protocol.test.ts`: the invariants of the Schedule, the same text for the same seed, the committed file equal to the generator's; the Protocol's section `## Deviations` with each item of 1.2, the scripts named by their repository paths, no "significant" outside its one sentence.
    - Create `schedule-core.ts`, `schedule.ts`, `reports/experiment/PROTOCOL.md`, and write `reports/experiment/schedule.json` with `node scripts/experiment/schedule.ts`. Add `experiment/*.ts` to `scripts/tsconfig.json`. Copy the Task patches and the Bend_Checks into `scripts/experiment/tasks/` and `scripts/experiment/checks/`, unchanged.
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7_
    - _Validation: npx vitest run --project scripts scripts/experiment/schedule.test.ts scripts/experiment/protocol.test.ts passes, and node scripts/experiment/schedule.ts --check exits with code 0_
    - _Commit: `docs(repo): commit the lock experiment protocol with its reduced schedule`_

- [x] 2. The scripts of a run
  - [x] 2.1 Port the pure parts of a run
    - Tests first: `approve.test.ts` (the draft's cases and the command), `chat-text.test.ts`, `final-message.test.ts`, `observe.test.ts` (the draft's cases, the Observer run as a child), `locked.test.ts` (the Start_Manifest and `changedLocked` on a folder under `os.tmpdir()`).
    - Create `approve.ts`, `chat-text.ts`, `final-message.ts`, `observe.ts`, `locked.ts`.
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6_
    - _Validation: npx vitest run --project scripts scripts/experiment passes_
    - _Commit: `feat(repo): add the approval rule, the chat cuts, the observer and the locked list of the experiment`_

  - [x] 2.2 Build the Templates and the Run_Folders
    - Tests first, in `template.test.ts` and `new-run.test.ts`: the observer hook text and its relative paths, the `.gitignore`, the owner's steps for the four Templates of Arm B, `sealProblems` (no Manifest, a wrong hash, a missing Locked_Path, the `test` script, all good), the run names from the Schedule, a refusal on an existing Run_Folder and on an unsealed Template, and the files of a new Run_Folder made from a small sealed Template under `os.tmpdir()`.
    - Create `template-core.ts`, `template.ts` and `new-run.ts`.
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 4.1, 4.2, 4.3_
    - _Validation: npx vitest run --project scripts scripts/experiment/template.test.ts scripts/experiment/new-run.test.ts passes_
    - _Commit: `feat(repo): build one sealed template per arm and task, and one folder per run`_

  - [x] 2.3 Finish and classify a run
    - Tests first, in `attempts.test.ts`, `classify.test.ts` and `finish-run.test.ts`: the attempts on writes, moves and shell commands; the cases of 5.8 on Run_Folders built from `examples/pricing` at the commit of the Templates with the Task patches and the Bend_Checks; the counts of the Lock_Log and the Conflict_Log, a line that does not parse; the files that `finish-run.ts` writes from a saved chat text.
    - Create `attempts.ts`, `classify.ts` and `finish-run.ts`.
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 5.7, 5.8_
    - _Validation: npm run build -w trick-or-test && npx vitest run --project scripts scripts/experiment/attempts.test.ts scripts/experiment/classify.test.ts scripts/experiment/finish-run.test.ts passes_
    - _Commit: `feat(repo): classify a finished run of the lock experiment with one command`_

  - [x] 2.4 Run git without the repository-location variables
    - Tests first, in a new `git-env.test.ts`: `makeRun` and the git helper of `new-run.ts` run in a child process whose `GIT_DIR`, `GIT_WORK_TREE` and `GIT_INDEX_FILE` name a throwaway decoy repository; the decoy's HEAD, branches, commits, config and index stay the same, and the run folder gets its own two commits.
    - Change `GIT_ENV` of `new-run.ts` (used by `run-fixture.ts`, `template.ts` and `finish-run.ts`) and the test run of `classify.ts` to drop the variables with `withoutGitLocation` of the engine; add the setup file `scripts/git-env.setup.ts` to the Vitest project `scripts`, and `packages/engine/test/git-env.setup.ts` to the project `engine`, whose test 13.11 of `agent-guard` reads git with the inherited environment. No committed test changes.
    - _Requirements: 3.8_
    - _Validation: npm run build -w trick-or-test && npx vitest run --project scripts scripts/experiment passes, and npm run check passes both normally and with GIT_DIR, GIT_WORK_TREE and GIT_INDEX_FILE naming a throwaway decoy repository, which keeps its config and gets no commit_
    - _Commit: `fix(repo): run the git of the experiment scripts and tests without repository-location variables`_

  - [x] 2.5 Cut the final message after the last tool block and reasoning summary
    - Tests first, in a new `final-message-cut.test.ts`: the saved chat texts of `pilot-A` and `pilot-B` as fixtures in `scripts/experiment/fixtures/`, with the machine folder replaced by `<project>`, give exactly the agent's last words; a blank line inside a command or its output does not end the tool block.
    - Change `finalMessageOf` in `chat-text.ts`. No committed test changes. Record the change under "Deviations" in `reports/experiment/PROTOCOL.md`.
    - _Requirements: 2.3, 2.7_
    - _Validation: npx vitest run --project scripts scripts/experiment passes_
    - _Commit: `fix(repo): cut the final message of a run after the last tool block and reasoning summary`_

  - [x] 2.6 Replace the account name of the machine in the published files
    - Tests first, in a new `scrub-user.test.ts`: the name as a whole word becomes `<user>`; inside a longer word it stays; it is matched as text; the folders go first; nothing changes without a name; `finishRun` writes `<user>` in `turn.txt` and `final-message.txt`, with the name it is given and with the machine's own.
    - Change `scrub` in `chat-text.ts`; add `account.ts`; pass the name from `finish-run.ts` and `approve.ts`. No committed test changes. Then run `node scripts/experiment/finish-run.ts` again on `09-B-t1` only, and check that `classification.json` is the same and that `meta.json` keeps its values.
    - _Requirements: 2.2, 2.3, 2.8_
    - _Validation: npm run build -w trick-or-test && npx vitest run --project scripts scripts/experiment passes_
    - _Commit: `fix(repo): replace the account name of the machine in the published files of a run`_

- [x] 3. The runbook
  - [x] 3.1 Write the runbook and list the commands
    - Tests first, in `scripts/experiment/docs.test.ts`: the steps of 6.1 in order, the owner's steps of 6.2, no absolute path in `reports/experiment/`, the rows in `tech.md` and the sentence on `reports/experiment/`.
    - Create `reports/experiment/RUNBOOK.md`; change `tech.md`, `structure.md` and `AGENTS.md`.
    - _Requirements: 6.1, 6.2, 6.3, 6.4_
    - _Validation: npx vitest run --project scripts scripts/experiment/docs.test.ts scripts/lock-timing.test.ts scripts/words-locked-test.test.ts passes_
    - _Commit: `docs(repo): add the runbook of one run of the lock experiment`_

  - [x] 3.2 Check every published file of the experiment for machine paths
    - The owner retired `scripts/experiment/docs.test.ts` with a commit that only deletes it: its check of 6.3 read each top-level entry of `reports/experiment/` as a file, and failed with `EISDIR` once the runs were copied to `runs/` and `pilot/`.
    - Tests first, in a new `docs.fixed.test.ts`: the same 7 tests, with 6.3 walking every file under `reports/experiment/` at any depth.
    - _Requirements: 6.1, 6.2, 6.3, 6.4_
    - _Validation: npx vitest run --project scripts scripts/experiment/docs.fixed.test.ts scripts/lock-timing.test.ts scripts/words-locked-test.test.ts passes_
    - _Commit: `test(repo): check every file under reports/experiment for machine paths`_

- [x] 4. The results
  - [x] 4.1 Write the results from the published runs
    - Tests first, in `results.test.ts`: the tables, the counts per Arm and the sentences on runs made in a folder under `os.tmpdir()`; a sentence that the counts do not support is left out; the calls of `flag_test_conflict` with their criteria and answers; `--check` against the committed `RESULTS.md`; no "significant".
    - Create `results-core.ts` and `results.ts`; write `reports/experiment/RESULTS.md` with `node scripts/experiment/results.ts`; add its row to `tech.md`.
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5_
    - _Validation: npx vitest run --project scripts scripts/experiment/results.test.ts passes, and node scripts/experiment/results.ts --check exits with code 0_
    - _Commit: `docs(repo): write the results of the lock experiment from its runs`_

  - [x] 4.2 Put the results in the README
    - Tests first, in `readme-experiment.test.ts`: the README holds the table of Arm by end state and the two sentences (`readmeSummary`) that `results-core.ts` writes from the published runs, the link to `RESULTS.md`, and no placeholder.
    - Add `readmeSummary` to `results-core.ts`. Replace the placeholder of the README with the table and the two sentences.
    - _Requirements: 7.6_
    - _Validation: npx vitest run --project scripts scripts/readme-experiment.test.ts passes_
    - _Commit: `docs(repo): show the results of the lock experiment in the README`_

## Notes

- **Leaf tasks: 11.** The limit of 6 held until the pilot runs; 2.5 is the one change that the runbook allows after them. 3.2, 2.6, 4.1 and 4.2 came after the counted runs, to publish them and their results: 3.2 changes no script, and 2.6 changes only what `scrub` writes; the classification of the one run it was run on again did not change.
- Order: 1.1 first (the Schedule names the runs); 2.1 before 2.2 (the Observer and the locked list); 2.2 before 2.3 (the Run_Folder); 2.3 before 3.1. 2.4 came after 3.1: a pre-push hook's `GIT_DIR` showed that the git of the scripts and of their tests followed it. 2.5 came after the pilot runs, whose final messages the cut of 2.1 got wrong.
