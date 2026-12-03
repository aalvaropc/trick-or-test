# Implementation Plan: The Real Hunt

## Overview

The script first, so that the runbook can name it; then the runbook.

There are 2 leaf tasks. Every criterion of `requirements.md` is covered by a task. Every task is required. The conventions of `.kiro/specs/lock-experiment/tasks.md` apply (red first to `.trickortest/rh-<task-id>-red.txt`, new test files only, one commit per task, `npm run check` green, no Kiro).

## Tasks

- [ ] 1. The real hunt
  - [ ] 1.1 Add the Demo_After_Script
    - Tests first, in `scripts/demo-after.test.ts`, as `design.md` lists them. The tests never write to `apps/viewer/public/demo/`.
    - Create `scripts/demo-after-core.ts` and `scripts/demo-after.ts`; add the row to `tech.md` and change its sentence on `apps/viewer/public/demo/`.
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6_
    - _Validation: npm run build -w trick-or-test && npx vitest run --project scripts scripts/demo-after.test.ts scripts/demo.test.ts passes_
    - _Commit: `feat(repo): check and copy the run files of a real hunt into the demo after`_

  - [ ] 1.2 Write the Hunt_Runbook
    - Tests first, in `scripts/hunt-runbook.test.ts`.
    - Create `reports/hunt/RUNBOOK.md`.
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 1.8, 1.9_
    - _Validation: npx vitest run --project scripts scripts/hunt-runbook.test.ts passes_
    - _Commit: `docs(repo): add the runbook of the real hunt`_

## Notes

- **Leaf tasks: 2.**
