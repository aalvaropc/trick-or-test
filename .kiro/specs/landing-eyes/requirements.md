# Requirements Document

## Introduction

On the Landing_Screen the Replay shows one creature on its plate (`.kiro/specs/bestiary-story`, Requirements 2, 3, 51 and 52). On the Step Unnoticed, the Step shown first, the plate draws the Star as a survivor with lit eyes: every baseline test passed with the bug in place. `landing-eyes` lets those lit eyes follow the pointer on that Step, as the eyes of the Autopsy already do (Viewer-spec criteria 7.8 and 7.9, bestiary-story Requirement 23, criterion 5). The message is that the bug sees the visitor while the tests do not see the bug.

The spec adds no text, no colour, no element, no class, no style sheet rule, no animation, no transition and no dependency. It reuses the eye tracking of the Autopsy, `apps/viewer/src/screens/specimen/use-eye-tracking.ts`, without copying it. It changes one rule of `.kiro/steering/bestiary.md` and two passages of `.kiro/specs/bestiary-story` that said that only the Autopsy tracks the pointer (Requirement 2).

This document reuses the Glossary of `.kiro/specs/bestiary-viewer/requirements.md` ("the Viewer spec") and of `.kiro/specs/bestiary-story/requirements.md` ("the Story spec"): Viewer, Landing_Screen, Replay, Step, Star, Drawing, Eye, Pupil, Lid, Closed-eye creature, Outgoing drawing, Incoming drawing and Step motion keep their meaning. A criterion of another spec is written out in full, for example "Story-spec criterion 2.9".

## Glossary

- **Landing_Plate**: The `figure.replay__plate` of the Replay, drawn by `CreaturePlate.tsx`.
- **Current_Drawing**: The `svg` of the creature that is a direct child of `.replay__plate-inner`, the Drawing of the Step shown. It is never the Outgoing drawing, which sits inside `.replay__plate-outgoing` while a Step motion runs.
- **Eye_Tracking**: The function `trackEyes(container, reduced, target)` of `use-eye-tracking.ts`, with `eyeOffset` and `MAX_EYE_SHIFT` (3 viewBox units). On each `pointermove` of the window it sets `transform="translate(x y)"` on every element with `data-kind="eye"` inside the container, turned from the centre of the container toward the pointer, and its cleanup removes the listener and those `transform` attributes.
- **Pointer move**: A `pointermove` event that reaches the window, from a mouse, a pen, or a finger that drags on a touch screen, as far as the browser delivers it.

## Requirements

### Requirement 1: The lit eyes of the Landing follow the pointer on the Step Unnoticed

**User Story:** As a visitor, I want the survivor on the Landing to look at me while every baseline test passed without seeing it, so that I feel at once that the bug sees me and my tests do not.

#### Acceptance Criteria

1. WHILE the Replay shows the Step Unnoticed and the user has not requested reduced motion, WHEN a Pointer move happens, THE Landing_Plate SHALL turn the Pupils of the Current_Drawing toward the pointer with the Eye_Tracking, measured from the centre of the Current_Drawing, so that a pointer to the left of the Drawing gives each Pupil a negative x translation and a pointer to the right a positive one, by at most `MAX_EYE_SHIFT` viewBox units.
2. THE Landing_Plate SHALL call the Eye_Tracking of `apps/viewer/src/screens/specimen/use-eye-tracking.ts` and SHALL NOT hold a copy of it. THE behaviour of that file and of the Autopsy SHALL stay as it is, and the committed tests `eye-tracking.test.tsx` and `Specimen.plate.test.tsx` SHALL pass unedited.
3. WHILE a Step motion runs, THE Eye_Tracking SHALL move only the eyes of the Current_Drawing, the Incoming drawing, and SHALL never set a `transform` on an element of the Outgoing drawing.
4. WHILE the Replay shows the Step Broken (the Closed-eye creature with its Lids) or the Step Caught (the skeleton, with no eyes), THE Landing_Plate SHALL add no `pointermove` listener and a Pointer move SHALL change nothing in the Landing_Plate.
5. WHEN the Step changes from Unnoticed to another Step, and WHEN the Landing_Plate unmounts, THE Viewer SHALL remove the `pointermove` listener that the Eye_Tracking added and the `transform` attributes that it set. WHEN the Step changes back to Unnoticed, THE Eye_Tracking SHALL attach to the new Current_Drawing.
6. WHERE the user's system setting `prefers-reduced-motion: reduce` is active, THE Landing_Plate SHALL add no `pointermove` listener on any Step and the eyes SHALL stay in their default position, as on the Autopsy (Viewer-spec criterion 7.9).
7. THE Eye_Tracking of the Landing SHALL change only the `transform` attribute of the elements with `data-kind="eye"`. IT SHALL add no element, no `<g>`, no `class`, no inline `style` attribute, no class name that matches `/anim|transition/i`, no CSS animation or transition and no timer. BEFORE any Pointer move the Replay SHALL be the Replay of today, so that its render under reduced motion still equals its normal render (Story-spec criterion 2.9) and the Landing_Plate holds exactly one `svg` at rest (Story-spec criterion 52.5).
8. A browser test in Chromium SHALL move the mouse to the left of the Current_Drawing on the Step Unnoticed and SHALL find a negative x translation on every lit eye, then to the right and SHALL find a positive one. IT SHALL also find no `transform` on any eye under reduced motion and on the Step Broken.

### Requirement 2: The rules that said only the Autopsy tracks

**User Story:** As a maintainer, I want every rule that limited the eye tracking to the Autopsy edited in place and marked, so that the steering and the specs agree with the code.

#### Acceptance Criteria

1. THE rule "Eyes follow the pointer only on the Specimen screen." of `.kiro/steering/bestiary.md` SHALL name the Autopsy and the Step Unnoticed of the Landing, and SHALL be marked "(Edited by landing-eyes 2.1: …)" with the words it replaced.
2. THE paragraph "Tracking." of `.kiro/specs/bestiary-story/design.md`, which says that the Landing does not track and that only the Autopsy plate tracks, SHALL be edited in the same way and marked "(Edited by landing-eyes 2.2: …)".
3. THE sentence "NOTHING else of the Replay SHALL move." of Story-spec criterion 52.7 SHALL say that it holds for a Step change, and that on the Step Unnoticed the Pupils follow the pointer by this spec, marked "(Edited by landing-eyes 2.3: …)".
4. NO copy of `bestiary.md` exists under `packages/engine/power/` or `packages/engine/templates/`, so no other file SHALL change for this rule.
