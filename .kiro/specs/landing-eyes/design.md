# Design Document: The Eyes of the Landing

## Overview

`CreaturePlate.tsx` gains one effect. On the Step Unnoticed it calls the Eye_Tracking of the Autopsy on the Current_Drawing, and its cleanup removes the listener and the `transform` attributes. Nothing else changes: no text, no element, no class, no style sheet, no dependency.

Decisions:

1. **Reuse in place.** `trackEyes` stays in `apps/viewer/src/screens/specimen/use-eye-tracking.ts` and `CreaturePlate.tsx` imports it from there (`../specimen/use-eye-tracking.js`). Moving it to a shared folder would buy nothing: no boundary of the viewer forbids one screen folder from importing another (`test/static/boundaries.test.ts` checks only react, Node built-ins and the engine), and the Story spec names the file by its path (Story-spec criteria 23.5 and 42.1). Only its header comment changes, to name both callers (1.2).
2. **The container is the Current_Drawing.** The effect finds `.replay__plate-inner > .creature svg`. The child combinator skips the Outgoing drawing, which sits in `span.replay__plate-outgoing` (1.3). The `svg` gives both the centre (its box is the 320 by 320 drawing, where the inline `span.creature` would give a line box) and the eyes to move.
3. **Dependencies `[step, reduced]`.** `reduced` is read with `useSyncExternalStore(subscribeReducedMotion, getReducedMotion, getServerReducedMotion)`, as in `Specimen.tsx` and `Creature.tsx`. A Step change remounts the creature (`key={step}`), so the effect re-runs on each Step change: its cleanup clears the old Drawing and the new run attaches only when the new Step is Unnoticed (1.4, 1.5). The `svg` of a Step stays the same element while the Step is shown, because React rewrites `dangerouslySetInnerHTML` only when the string changes, so the end of the Appearance or of a Step motion does not detach it.
4. **Reduced motion.** `trackEyes(…, true)` attaches nothing and sets nothing, as on the Autopsy (1.6).
5. **Nothing before a move.** The effect only adds a listener. The first `transform` is written by the first Pointer move, so the render under reduced motion still equals the normal render (Story-spec criterion 2.9).

## Why the shift stays inside the eye

The Landing_Plate draws at `CREATURE_SIZES.specimenPlate`, 320, which is Level L, the level of the Autopsy plate. At Level L the committed property `creature.eyes.property.test.ts` already checks that a Pupil moved by `MAX_EYE_SHIFT` stays inside its Ring. A narrow screen shows the same 320 Drawing scaled to 200 px, so the shift scales with it.

## Interaction with the Step motion

- The Wake (Broken to Unnoticed): the Incoming drawing is the Current_Drawing and tracks from the first move; its `svg` fades in, its Pupils carry the attribute. The Outgoing Lids carry `data-kind="eye"` too, and are not tracked, because they are outside the container.
- The Decay (Unnoticed to Caught): the tracked creature unmounts. The Outgoing drawing is a new mount with its eyes in their default place, so the eyes return to the centre as they go out.
- `motion.css` gives the eyes no CSS `transform`: the `creature-appear`, `wake-in`, `decay-in` and `decay-out` rules on an `svg` set opacity and the `svg` transform, `wake-out` moves only the Lids of the Outgoing drawing and `decay-out` on circles sets opacity. So the `transform` attribute of a Pupil is never overridden.

## Committed tests read before the change

None blocks the change. Read: `CreaturePlate.motion.test.tsx`, `CreaturePlate.step-motion.test.tsx` (no timer is added, `vi.getTimerCount()` stays), `CreaturePlate.appear.test.tsx`, `Replay.design.motion.test.tsx` (no `[style]`, the reduced-motion `innerHTML` equals the normal one before any move), `Replay.test.tsx` (no key handler on `document` or `window`), `eye-tracking.test.tsx`, `Specimen.plate.test.tsx`, `boundaries.test.ts`, `no-inline-style.test.ts`, `motion-step.test.ts`, and the browser tests `landing-steps.motion.e2e.ts` (a `transform` attribute starts no transition or animation), `motion-moves.screen-560.e2e.ts` (it compares the plate's `outerHTML` after clicks made inside the page, which move no pointer), `landing-creature-fit.e2e.ts` and `reduced-motion.e2e.ts`.

## Testing strategy

- `apps/viewer/test/screens/landing/CreaturePlate.eyes.test.tsx` (jsdom, where every box is at 0, 0): a move to the right gives `translate(3 0)` and to the left `translate(-3 0)`; the centre is the Current_Drawing's; the Outgoing Lids of the Wake get nothing; Broken and Caught add no listener and change nothing; leaving Unnoticed and unmounting remove the same listener and the attributes; coming back attaches again; reduced motion adds no listener; a move changes only the eyes' `transform`; the Replay toggles track only on Unnoticed.
- `apps/viewer/e2e/landing-eyes.e2e.ts` (Chromium): the mouse left of the Drawing gives every lit eye a negative x, right of it a positive x; under reduced motion and on Broken no eye carries a `transform`.
