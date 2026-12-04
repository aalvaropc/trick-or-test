# Implementation Plan: The Eyes of the Landing

## Overview

The spec and the edited rules first, then the tests, then the code. Every task is required. The conventions of `AGENTS.md` and `.kiro/steering/tech.md` apply: tests are new files named after the criterion they guard (`landing-eyes 1.1 …`), no committed test is edited, and `npm run check` passes before each commit.

## Tasks

- [x] 1. The eyes of the Landing
  - [x] 1.1 Write the spec and edit the rules that said only the Autopsy tracks
    - Create `requirements.md`, `design.md` and this file.
    - Edit the rule of `.kiro/steering/bestiary.md`, the paragraph "Tracking." of `.kiro/specs/bestiary-story/design.md` and Story-spec criterion 52.7, each marked "Edited by landing-eyes".
    - _Requirements: 2.1, 2.2, 2.3, 2.4_
    - _Commit: `docs(kiro): specify the eyes of the Landing that follow the pointer`_

  - [ ] 1.2 Write the tests of the eyes of the Landing
    - Unit tests in a new file `apps/viewer/test/screens/landing/CreaturePlate.eyes.test.tsx`, as `design.md` lists them. They fail before task 1.3 for the right reason: no `transform` is set on the Step Unnoticed.
    - A browser test in a new file `apps/viewer/e2e/landing-eyes.e2e.ts`.
    - _Requirements: 1.1, 1.3, 1.4, 1.5, 1.6, 1.7, 1.8_
    - _Commit: `test(viewer): check that the Landing's lit eyes follow the pointer on Unnoticed`_

  - [ ] 1.3 Track the eyes of the Current_Drawing on the Step Unnoticed
    - In `apps/viewer/src/screens/landing/CreaturePlate.tsx`, read the reduced-motion flag and call `trackEyes` from an effect on `[step, reduced]`, on `.replay__plate-inner > .creature svg`, only on the Step Unnoticed. Change only the header comment of `use-eye-tracking.ts`.
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7_
    - _Validation: `npm test -w trick-or-test-viewer -- test/screens/landing test/screens/specimen/eye-tracking.test.tsx test/screens/Specimen.plate.test.tsx` passes, then `npm run check`, then the browser test `landing-eyes.e2e.ts`_
    - _Commit: `feat(viewer): let the Landing's lit eyes follow the pointer on Unnoticed`_
