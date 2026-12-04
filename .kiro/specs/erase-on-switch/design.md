# Design Document: The death is shown

## Overview

The Verdict holds back the activation of the other Run's link of the Run_Switch, loads that Run, and when the Card's mutant dies between the two Runs, gives the Card's creature the existing class `creature--erasing`. When the style sheet's animation ends, it clicks the same link again, and from there everything runs as it did: the same address, the same Screen transition that waits for the Run (bestiary-story 50.13), the same Verdict.

Nothing new is drawn. The only change to a style sheet is `forwards` on the existing erase rule.

## Why the switch waits for the erase

A Screen transition takes a snapshot of the old page before the page update runs, and the browser shows that still picture until the new screen fades in. An erase that ran inside the transition would never be seen. So the erase must run on the live page first, and the Screen transition must start after it. That is why the activation is held and why the browser test that times presses from the click (Requirement 3) no longer holds.

## Pieces

| Piece | File | What it does |
| ----- | ---- | ------------ |
| `diesOnSwitch(mutant, target)` | `src/screens/verdict/dies-on-switch.ts` (pure) | True when `mutant.state` is `survivor` and the Mutant with the same id in `target` is `killed` (1.2, 1.6, 1.10). |
| `whenErased(root)` | `src/bestiary/when-erased.ts` | Resolves when every animation named `erase-to-bones` under `root` (`getAnimations({ subtree: true })`) has finished or been cancelled; at once when there is none or `getAnimations` does not exist (1.5). Never rejects. |
| `Creature` props `erase` and `onErased` | `src/bestiary/Creature.tsx` | `erase` true asks for the Erase on a creature whose `state` does not change. It respects the Erase_Flag and reduced motion; when it cannot run, `onErased` is called at once (1.8, 1.9). When it runs, the class stays until `erase` turns false or the creature unmounts, so the last frame holds (1.4); `onErased` is called once, when `whenErased` resolves. Without the props the output and the behaviour are unchanged. |
| `PromiseCard` props `erase` and `onErased` | `src/screens/verdict/PromiseCard.tsx` | Passed to the Card_Creature only (1.7). |
| `RunSwitch` prop `onActivate` | `src/screens/verdict/RunSwitch.tsx` | Optional; called from each link's `onClick` with the event and the link's Run_Origin. The markup does not change (1.14). |
| `useEraseOnSwitch` | `src/screens/verdict/use-erase-on-switch.tsx` | The hold, the load, the Follow-up and the second activation (below). |

### `useEraseOnSwitch({ origin, mutant })`

It returns `{ erase, onActivate, onErased }`, and keeps one held job `{ link, timer }` in a ref.

`onActivate(event, target)`:

1. A Follow-up in progress (a ref set around the Follow-up's `click()`): return, so the default action changes the address.
2. A job is held: drop it (clear its timer, forget it) and return without `preventDefault`, so the second activation is followed at once (1.11). The `erase` state stays true; the page leaves the Verdict at once, so the creature stays erased in the old snapshot.
3. Return without holding when: `target` equals `origin` or `origin` is absent; `mutant` is absent or not a survivor (1.10); the press is not plain (`isPlainPress`, 1.12); reduced motion is active (`getReducedMotion`, 1.9).
4. Otherwise `preventDefault`, hold the job, start a timer of `DEMO_WAIT_MS` that makes the Follow-up (1.6), and call `fetchDemoRun(target)`. When it settles and the job is still held: clear the timer; with `diesOnSwitch(mutant, buildRunModel(result.value).mutants)` set `erase` true, otherwise make the Follow-up (1.6).

`onErased()`: when a job is held, make the Follow-up.

The Follow-up forgets the job, sets the Follow-up ref, calls `link.click()` on the link of the held activation, and clears the ref. `click()` dispatches a click with the main button and no modifier: `run-context` sees a link activation (50.11) and the anchor's default action changes the address, as a click of the visitor does.

On unmount the hook clears the timer and forgets the job, so a link elsewhere that leaves the Verdict cancels the held switch (1.11).

### Why only the Card

The steering allows one animation at a time and the Erase_Flag enforces it. The Card is next to the switch and is the drawing the visitor is looking at; the seal grid's drawing of 7.4 sits lower, in a group that may be closed. Erasing more drawings one after another would hold the switch 600 ms per drawing. So only the Card_Creature gets `erase` (1.7).

### Where the hold comes from

The prototype the owner approved held the erased look with `animation-fill-mode: forwards`. The rule `.creature--erasing svg [data-kind]` gains `forwards` in place. For the existing use (a creature whose `state` changes to `killed`), the class is removed by its own 600 ms timer, so the extra hold changes nothing there. `motion.test.tsx` reads a literal duration of at most 600 ms in that rule; the rule keeps `600ms`, so the test passes as it is. No `--motion-*` token is added: the code never needs the duration, because it waits on the animation itself (1.5).

## Amended criteria

- bestiary-story 53.3: the Verdict declares no animation and no transition at rest; the Erase of the Card_Creature runs only between a held activation and the switch (2.1). The sealed tests that read the Verdict at rest keep passing (2.4).
- bestiary-story 52.10: the erase rule keeps keyframes, 600 ms, timing and iteration, and gains `forwards` (2.2).

## Committed tests read (3.1)

| File | Result |
| ---- | ------ |
| `e2e/motion-click-during-change.e2e.ts` | **Breaks.** The eight tests "50.12 a second link pressed {60, 160, 260, 400} ms into the change is followed and gets its own change ({1280, 375})" click "after the hunt" on the Verdict of "before", wait 60 to 400 ms and expect one running Screen transition ("the first change is still running"); with the Erase no transition runs before about 600 ms, so `active` is 0, and the second press on "before the hunt" then follows at once with no first change, so `changes` would be 1, not 2. The two tests "50.12 a press away from any link while the change animates ends it at once and opens nothing ({1280, 375})" poll for an animating change with `expect.poll` and a timeout of 2000 ms; the change now starts animating after the Erase, so the poll's check points (about 0, 100, 350, 850 and 1850 ms) leave a window that depends on load times. The two tests "50.12 a press while the change waits for the other Run never shows the Landing" wait for the change with `waitForFunction` and pass unchanged. |
| `e2e/motion-demo-wait.e2e.ts` | Passes: `finished()` waits for the Verdict of the other Run with the default timeout, and exactly one transition is recorded (the Follow-up's). |
| `e2e/verdict-switch.e2e.ts` | Passes: "21.3 clicking after the hunt …" waits for the address and the current link. |
| `e2e/motion-moves.screen-560.e2e.ts` 55.8, `e2e/verdict-pages.e2e.ts` 18.30, `e2e/reduced-motion.e2e.ts` | Pass: they read the Verdict at rest or change screens with other links; no activation is held. |
| `test/styles/motion.test.tsx` | Passes: the erase rule keeps the literal `600ms`; the Creature without the new props behaves as before. |
| `test/styles/motion-tokens.screen-560.test.ts`, `motion-step.test.ts`, `motion-appear.test.ts` | Pass: no token, keyframes or view-transition rule changes. |
| `test/screens/verdict/RunSwitch.test.tsx` | Passes: the new prop is optional and the markup is unchanged. |
| `test/app/run-origin.test.tsx`, `test/App.plain-demo.test.tsx`, `test/app/demo-wait.test.tsx`, `test/app/screen-transition.click-through.test.ts` | Pass: they set the address, read hrefs or use links of their own; none activates the Run_Switch. |
| `test/screens/landing/CreaturePlate.*.test.tsx`, `test/screens/Hunt.no-animation.test.tsx`, `test/styles/bestiary-rules.test.ts` | Pass: no Step, History or Bestiary rule changes. |

## Successor map (Requirement 3)

`apps/viewer/e2e/motion-click-during-change.erase-on-switch.e2e.ts` keeps all 12 tests with their names:

- "50.12 a second link pressed {gap} ms into the change …" (8 tests): one added line after the press of "after the hunt" waits until `__changes` is 1, the Screen transition of the Follow-up; the gap is timed from there. Every assertion stays.
- "50.12 a press away from any link while the change animates …" (2 tests): the same added line before the poll for the animating change. Every assertion and timeout stays.
- "50.12 a press while the change waits for the other Run …" (2 tests): word for word.

## Testing strategy

- `test/screens/verdict/dies-on-switch.test.ts`: survivor to killed, survivor to survivor, killed to killed, absent in the target, in the dark to killed.
- `test/bestiary/Creature.erase-prop.test.tsx`: the class with `erase`, held after `finished` resolves, `onErased` once; none and `onErased` at once under reduced motion, with the Erase_Flag set, and without `getAnimations`; no class without the prop.
- `test/screens/Verdict.erase-on-switch.test.tsx`: the App with the two committed Demo_Runs served by a stubbed `fetch`, `getAnimations` stubbed with a `finished` the test settles: 1.1 to 1.3, 1.6, 1.7, 1.9 to 1.13, Enter through `user-event`.
- `test/styles/motion.erase-hold.test.ts`: the rule keeps `erase-to-bones`, `600ms`, `linear`, `1` and gains `forwards`; the keyframes are unchanged and there is no new `@keyframes`.
- `e2e/verdict-erase-on-switch.e2e.ts`: Requirement 4, criterion 2.
