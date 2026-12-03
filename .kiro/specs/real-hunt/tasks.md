# Implementation Plan: The Real Hunt

## Overview

The script first, so that the runbook can name it; then the runbook.

There are 4 leaf tasks: 1.3 and 1.4 were added after 1.1, when the committed tests of the viewer and of the run agreement turned out to hold facts about the demo "after" that the script must check. Every criterion of `requirements.md` is covered by a task. Every task is required. The conventions of `.kiro/specs/lock-experiment/tasks.md` apply (red first to `.trickortest/rh-<task-id>-red.txt`, new test files only, one commit per task, `npm run check` green, no Kiro).

## Tasks

- [x] 1. The real hunt
  - [x] 1.1 Add the Demo_After_Script
    - Tests first, in `scripts/demo-after.test.ts`, as `design.md` lists them. The tests never write to `apps/viewer/public/demo/`.
    - Create `scripts/demo-after-core.ts` and `scripts/demo-after.ts`; add the row to `tech.md` and change its sentence on `apps/viewer/public/demo/`.
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6_
    - _Validation: npm run build -w trick-or-test && npx vitest run --project scripts scripts/demo-after.test.ts scripts/demo.test.ts passes_
    - _Commit: `feat(repo): check and copy the run files of a real hunt into the demo after`_

  - [x] 1.3 Check what the viewer's committed tests hold for the demo after
    - Tests first, in a new file `scripts/demo-after-viewer.test.ts`: the committed demo passes; a history of one or three lines, a first line that differs from the "before" line, 7.4 not killed, 7.4 not in `newlyKilledIds` of the second line, and a machine path each fail with the file and the viewer test named; the command refuses such a set and writes nothing.
    - Add `checkViewerFacts` to `scripts/demo-after-core.ts` and call it in `scripts/demo-after.ts`.
    - _Requirements: 2.7_
    - _Validation: npx vitest run --project scripts scripts/demo-after-viewer.test.ts scripts/demo-after.test.ts passes_
    - _Commit: `feat(repo): refuse hunt run files that the viewer's demo tests would reject`_

  - [x] 1.4 Check what the run agreement test holds for the demo after
    - Tests first, in a new file `scripts/demo-after-agreement.test.ts`: the committed demo passes; no new test file, and a new test file that kills only spec mutants, each fail naming test 11.12; the command refuses such a set and writes nothing.
    - Add `checkAgreementFacts` to `scripts/demo-after-core.ts` and call it in `scripts/demo-after.ts`.
    - _Requirements: 2.8_
    - _Validation: npx vitest run --project scripts scripts/demo-after-agreement.test.ts scripts/demo-after-viewer.test.ts scripts/demo-after.test.ts passes_
    - _Commit: `feat(repo): refuse hunt run files whose new test kills no mechanical mutant`_

  - [x] 1.2 Write the Hunt_Runbook
    - Tests first, in `scripts/hunt-runbook.test.ts`.
    - Create `reports/hunt/RUNBOOK.md`.
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 1.8, 1.9_
    - _Validation: npx vitest run --project scripts scripts/hunt-runbook.test.ts passes_
    - _Commit: `docs(repo): add the runbook of the real hunt`_

## Notes

- **Leaf tasks: 4.** Order: 1.1, 1.3, 1.4, then 1.2.
