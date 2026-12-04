# Requirements Document

## Introduction

On the Verdict of the demo "before", the Card shows the creature of promise 7.4 (`oath-7.4-negative-discount-allowed`) as a survivor with lit eyes. On the Verdict of the demo "after", the same Card shows its skeleton ("Oathbreaker · killed"). Today the link "after the hunt" of the run switch (bestiary-story Requirement 21) changes the data at once, inside the Screen transition of bestiary-story 50.13, so the death is never shown: the page fades from a living creature to a skeleton.

`erase-on-switch` shows the death. When the visitor activates the other Run's link of the run switch, the Card's creature first plays the erase to bones that `motion.css` already holds and no screen uses (`@keyframes erase-to-bones`, `.creature--erasing`, bestiary-viewer 10.8, `.kiro/steering/bestiary.md`: "When a creature dies, its strokes erase down to bones in 600ms or less. One animation at a time."), and then the switch runs exactly as before. The owner approved this behaviour from a prototype.

The spec adds no text, no colour, no keyframes, no class name and no literal duration. It amends two criteria of `bestiary-story` in place (Requirement 2) and retires one committed browser test file whose tests assume that the Screen transition starts at the click (Requirement 3).

This document reuses the Glossary of `.kiro/specs/bestiary-viewer/requirements.md` and of `.kiro/specs/bestiary-story/requirements.md` (Viewer, Run, Run_Model, Mutant, Demo_Run, Verdict_Screen, Card, Run_Origin, Screen transition, Motion tokens).

## Glossary

- **Run_Switch**: The two links "before the hunt" (`#/demo/before`) and "after the hunt" (`#/demo/after`) of the Verdict_Screen (bestiary-story 21.3), `apps/viewer/src/screens/verdict/RunSwitch.tsx`.
- **Shown_Run**: The Run that the Verdict_Screen shows, with its Run_Origin.
- **Target_Run**: The Demo_Run that a link of the Run_Switch opens, when it is not the Run_Origin of the Shown_Run.
- **Card_Creature**: The creature drawn in the plate of the Card (bestiary-story Requirement 15), `PromiseCard.tsx`.
- **Dying mutant**: A mutant whose state is survivor in the Shown_Run and killed in the Target_Run, the same id in both.
- **Erase**: The animation `erase-to-bones` of `apps/viewer/src/styles/motion.css`, started by the class `creature--erasing` on a creature: 600 ms, linear, once, the fill opacity from 1 to 0 and the stroke width from 3px to 1.5px on every element with `data-kind`.
- **Erase_Flag**: The module flag `animationRunning` of `apps/viewer/src/bestiary/Creature.tsx`, true while any creature erases, so that at most one Erase runs at a time.
- **Held_Activation**: The activation of a link of the Run_Switch that this spec holds back until the Erase has ended.
- **Follow-up**: The activation of the same link that the Viewer makes when the Erase has ended, with `HTMLElement.click()`.

## Requirements

### Requirement 1: The Card's creature dies before the switch

**User Story:** As a visitor of the demo, I want to see the survivor of promise 7.4 erased down to its bones when I open the run after the hunt, so that I see the test kill it instead of a fade from one picture to another.

#### Acceptance Criteria

1. WHEN the visitor activates the link of the Target_Run in the Run_Switch, with the main button and no modifier key or with the Enter key, WHILE motion is allowed, AND the Card's Mutant is a survivor in the Shown_Run, THE Viewer SHALL hold that activation back: the address SHALL stay as it is, no Screen transition SHALL start, and THE Viewer SHALL load the Target_Run with the Demo_Run loader (`fetchDemoRun`, GET only, from the site's own origin).
2. WHEN the Target_Run has loaded AND the Card's Mutant is a Dying mutant, THE Viewer SHALL give the Card_Creature the class `creature--erasing`, so that it plays the Erase, AND SHALL change nothing else on the page: no text, no other class, no size and no place.
3. WHEN the Erase of the Card_Creature has ended, THE Viewer SHALL make the Follow-up at once, so that the switch runs as it does without this spec: the address becomes `#/demo/<Target_Run>`, the Screen transition of bestiary-story 50.13 waits for the Run, and the Verdict of the Target_Run fades in. THE Follow-up SHALL count as the visitor's activation of a link for bestiary-story 50.11.
4. THE Card_Creature SHALL keep the last frame of the Erase from the end of the Erase until the page changes, so that the old screen of the Screen transition shows the creature erased and never shows it alive again. THE rule `.creature--erasing svg [data-kind]` SHALL hold the last keyframe (`animation-fill-mode: forwards`), and SHALL keep its keyframes `erase-to-bones`, its duration of 600 ms, its `linear` timing and its single iteration.
5. THE Viewer SHALL know that the Erase has ended from the animations that the style sheet runs on the Card_Creature (`Element.getAnimations` with `subtree: true`, the animations named `erase-to-bones`, their `finished`), and SHALL write no duration in code. WHERE no such animation runs or `getAnimations` does not exist, THE Viewer SHALL make the Follow-up at once.
6. IF the Target_Run fails to load, OR the Card's Mutant is not killed in the Target_Run, OR the Target_Run has not loaded within the 1500 ms of `DEMO_WAIT_MS` (bestiary-story 50.13), THEN THE Viewer SHALL make the Follow-up at once with no Erase, so that the switch runs as before and a failed load shows its error as before.
7. THE Card_Creature SHALL be the only creature that erases. Every other drawing on the Verdict_Screen, including another drawing of the same Dying mutant (the seal grid of the promises) and a drawing of another Dying mutant, SHALL stay as it is until the switch. THE reason is the steering rule "One animation at a time": the Card is the drawing next to the Run_Switch, and erasing several drawings one after another would hold the switch for 600 ms each. In the committed Demo_Runs the only Dying mutant is `oath-7.4-negative-discount-allowed`.
8. IF the Erase_Flag is set WHEN the Erase of the Card_Creature would start, THEN THE Card_Creature SHALL NOT start a second animation, and THE Viewer SHALL make the Follow-up at once.
9. WHERE `prefers-reduced-motion: reduce` is active, THE Viewer SHALL not hold the activation, SHALL load nothing first and SHALL start no Erase: the switch SHALL run at once, as before.
10. WHEN the Card's Mutant is not a survivor in the Shown_Run, as from "after the hunt" to "before the hunt", where it is killed, OR the Verdict_Screen draws no Card, THE Viewer SHALL play nothing and SHALL not hold the activation.
11. WHILE an activation is held (the Target_Run loads or the Erase runs), WHEN the visitor activates a link of the Run_Switch again, either one, THE Viewer SHALL follow that second activation at once, as bestiary-story 50.12 follows a second click during a Screen transition, and the held switch SHALL NOT run. WHEN the visitor activates any other link of the Viewer, that link SHALL be followed as before and the held switch SHALL NOT run.
12. A click with another button or with a modifier key on a link of the Run_Switch SHALL be left as it is, and SHALL start no Erase.
13. FOR ALL switches with motion allowed, exactly one Screen transition SHALL run, the one of the Follow-up or of the second activation; the Held_Activation SHALL change no address.
14. THE spec SHALL add no keyframes, no class name, no colour, no inline `style` attribute, no dependency and no literal duration or easing in source. THE links of the Run_Switch SHALL keep their markup (text, `href`, `class`, `aria-current`), and THE text, the DOM order, the sizes and the places of every element of the Verdict_Screen SHALL stay as they are while no activation is held.

### Requirement 2: What the existing specs say about motion on the Verdict

**User Story:** As a maintainer, I want the rules that forbid motion on the Verdict to name this one exception, so that the spec and the code agree.

#### Acceptance Criteria

1. bestiary-story 53.3 SHALL say that the Verdict_Screen declares no animation and no transition on its elements, except the Erase of the Card_Creature of Requirement 1, which runs only between a held activation of the Run_Switch and the switch. THE edit SHALL be marked "(Edited by erase-on-switch 2.1: …)" with the words it replaces.
2. bestiary-story 52.10 SHALL say that the rule `.creature--erasing` keeps its keyframes, its 600 ms, its timing and its single iteration and holds its last keyframe as Requirement 1, criterion 4 states, and that its test `motion.test.tsx` stays as it is. THE edit SHALL be marked "(Edited by erase-on-switch 2.2: …)" with the words it replaces.
3. THE criterion 10.8 of the Viewer spec and the steering file `.kiro/steering/bestiary.md` SHALL stay as they are: the Erase is 600 ms and one at a time.
4. THE sealed browser tests that read the Verdict_Screen at rest (`verdict-pages` 18.30, `reduced-motion`, `motion-moves.screen-560` 55.8) SHALL keep passing unchanged, because no activation is held in them.

### Requirement 3: Retiring the test that assumes the change starts at the click, and its successor

**User Story:** As a maintainer, I want the one browser test file that times its presses from the click of "after the hunt" retired with the owner's approval and written again with every rule that still holds, so that no check of bestiary-story 50.12 is lost.

#### Acceptance Criteria

1. THE committed tests that this spec breaks SHALL be listed by reading every committed test that activates a link of the Run_Switch or reads the Verdict's animations, and the design SHALL list what was read. THE list SHALL go to the owner before any test file is deleted.
2. WITH the owner's approval, ONE commit SHALL delete `apps/viewer/e2e/motion-click-during-change.e2e.ts` (12 tests) and make no other change, and `npm run check` SHALL pass with that commit applied.
3. THE Successor SHALL be a new file, `apps/viewer/e2e/motion-click-during-change.erase-on-switch.e2e.ts`, written after the deletion commit, and SHALL keep every test of the retired file with the same name. THE only change allowed is that a test which presses "after the hunt" on the Verdict of "before" and then times a second press or a wait from that press SHALL first wait until the Screen transition has started (the Follow-up of Requirement 1, criterion 3), and SHALL time from there. NO assertion SHALL be removed, loosened or made conditional, and the design SHALL map each retired test to its Successor test.
4. NO other committed test file SHALL be edited or deleted by this spec.

### Requirement 4: Tests of the Erase on the switch

**User Story:** As a maintainer, I want the erase before the switch checked in unit tests and in a real browser, so that it keeps working and keeps out of the way under reduced motion.

#### Acceptance Criteria

1. NEW unit test files SHALL check, each test named after the criterion it guards: the pure rule of the Dying mutant; the Card_Creature erasing, holding and ending through `getAnimations`; criteria 1.1 to 1.3 and 1.6 to 1.13 on the App with the two committed Demo_Runs; and the rule of criterion 1.4 in the style sheet.
2. A NEW browser test file SHALL open the Verdict of "before" at 1280x800 and at 375x812 and SHALL check in Chromium: the address stays while the Card_Creature erases; the Erase is the animation `erase-to-bones` of 600 ms on the Card_Creature only; the erased look holds after the animation's end; then one Screen transition opens the Verdict of "after" with the Card's creature killed; Enter on the focused link does the same; under reduced motion nothing erases and the switch is at once; from "after" to "before" nothing erases.
3. THE browser test SHALL stay in the Browser_Suite and out of `npm run check`.
