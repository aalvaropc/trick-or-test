# Implementation Plan: Haunted Tab

## Overview

One small group, delivered as one pull request: the favicon follows the verdict of the Run on screen, and a hidden tab names the unguarded promises. Every task is required. Tests are written first, in new files, and seen to fail for the right reason. No committed test file is edited.

- [x] 1. Write the tests of the tab
  - `apps/viewer/test/app/tab-verdict.haunted-tab.test.ts`: the choice of icon for 1 or more, 0 and absent; the Hidden_Title, singular, plural, zero and absent; the Unguarded_Count equal to the "unguarded" value of `buildFigures` for the fixture and both Demo_Runs; `watchTab` with no link and with one link, hidden and visible, already hidden at mount, and its cleanup.
  - `apps/viewer/test/app/ScreenFrame.haunted-tab.test.tsx`: the `ScreenFrame` with a Tab_Icon in the head, for the `before` and `after` Demo_Runs, no Run, the Landing with a Run open and a Run with no Seal; the hide and show of the page; no change after the screen is unmounted.
  - `apps/viewer/test/static/favicon-verdict.haunted-tab.test.ts`: each new icon exists, is well-formed with one root `<svg>`, has no gradient, filter or `url(#)`, uses only ink, mist, bone and ember; each pair of source and `docs/brand/` copy is byte-identical; `docs/brand/README.md` has a row for each.
  - `apps/viewer/e2e/haunted-tab.e2e.ts`: in Chromium, the `href` of the Tab_Icon on `#/demo/before`, `#/demo/after` and `#/`, the bytes it serves, and the title on a simulated hide and show on `#/demo/before`.
  - _Requirements: 1.1 to 1.9, 2.1 to 2.7, 3.4, 3.5, 3.6_
  - _Validation: `npm test -w trick-or-test-viewer -- test/app/tab-verdict.haunted-tab.test.ts test/app/ScreenFrame.haunted-tab.test.tsx test/static/favicon-verdict.haunted-tab.test.ts` fails, for the missing module and icon files_

- [x] 2. Add the icons and make the tab follow the verdict
  - Copy the two approved icons byte for byte to `apps/viewer/src/assets/` and `docs/brand/`, and add their rows to `docs/brand/README.md`.
  - Move the tally of the "Promises" figure into `promiseTally` in `apps/viewer/src/screens/verdict/figures.ts`, and call it from `buildFigures`.
  - Add `apps/viewer/src/app/tab-verdict.ts` and the effect of `ScreenFrame.tsx`; keep the two new icons out of `assetsInlineLimit` in `apps/viewer/vite.config.ts`, with a rule that `apps/viewer/vitest.config.ts` shares.
  - _Requirements: 1.1 to 1.9, 2.1 to 2.7, 3.1 to 3.3_
  - _Validation: `npm run check` passes_

- [ ] 3. Checkpoint
  - Run `npm run check`, then the Browser_Suite. Both must pass, the committed tab-title and favicon tests unchanged. Make no commit.
  - _Requirements: 3.1, 3.2, 3.5_
  - _Validation: `npm run test:browser -w trick-or-test-viewer` passes_
