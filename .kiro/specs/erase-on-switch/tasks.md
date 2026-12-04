# Implementation Plan: The death is shown

## Overview

The spec first, with the two amended criteria of `bestiary-story`. Then the list of blocking tests goes to the owner. After the owner's deletion commit, the Successor; then the new tests and the code; then the browser test.

Every criterion of `requirements.md` is covered by a task. Every task is required. Tests are written before the code they check, in new files only, and each test name starts with the criterion it guards.

## Tasks

- [x] 1. Write the spec and amend bestiary-story 52.10 and 53.3
  - Create `requirements.md`, `design.md` and `tasks.md` of `.kiro/specs/erase-on-switch/`, and edit 52.10 and 53.3 of `.kiro/specs/bestiary-story/requirements.md` in place with their "Edited by erase-on-switch" marks.
  - _Requirements: 2.1, 2.2, 2.3, 3.1_
  - _Commit: `docs(kiro): add the erase-on-switch spec`_

- [x] 2. Retire the browser test that times presses from the click (the owner)
  - With the owner's approval, delete `apps/viewer/e2e/motion-click-during-change.e2e.ts` and make no other change.
  - _Requirements: 3.2_
  - _Validation: `npm run check` passes_
  - _Commit: `test(viewer): retire the test that times presses from the click of the run switch`_

- [x] 3. Write the Successor
  - Create `apps/viewer/e2e/motion-click-during-change.erase-on-switch.e2e.ts` as the design's successor map says.
  - _Requirements: 3.3, 3.4_
  - _Commit: `test(viewer): time the presses of the run switch from the start of the change`_

- [x] 4. The erase before the switch
  - [x] 4.1 Tests first: `dies-on-switch.test.ts`, `Creature.erase-prop.test.tsx`, `Verdict.erase-on-switch.test.tsx` and `motion.erase-hold.test.ts`, as the design lists them. Seen to fail before the code exists.
    - _Requirements: 1.1 to 1.14, 4.1_
    - _Commit: `test(viewer): check the erase of the Card's creature before the run switch`_
  - [x] 4.2 Write `dies-on-switch.ts`, `when-erased.ts`, `use-erase-on-switch.tsx`, the new props of `Creature`, `PromiseCard` and `RunSwitch`, wire them in `Verdict.tsx`, and add `forwards` to the erase rule of `motion.css`.
    - _Requirements: 1.1 to 1.14_
    - _Validation: `npm run check` passes_
    - _Commit: `feat(viewer): erase the Card's creature to bones before switching to the run after the hunt`_

- [x] 5. The browser test
  - Create `apps/viewer/e2e/verdict-erase-on-switch.e2e.ts`.
  - _Requirements: 4.2, 4.3, 2.4_
  - _Validation: `npm run test:browser -w trick-or-test-viewer` passes_
  - _Commit: `test(viewer): read the erase before the run switch in a browser`_

## Notes

- **Leaf tasks: 6.** Order: 1, 2, 3, 4.1, 4.2, 5. The commits landed in the order 1, 4.1, 4.2, 2, 3, 5: the tests and the code were done before the owner retired the file of task 2.
