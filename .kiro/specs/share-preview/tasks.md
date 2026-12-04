# Implementation Plan: Share Preview

## Overview

One pull request. Tasks 1 and 2 build Requirement 1 without an absolute address, task 3 builds Requirement 2, and task 4 waits for the owner (Requirement 3). Tests come first, in new files, and no committed test is edited.

- [x] 1. The tags of the Head without an address, and the theme colour
  - Write `apps/viewer/test/static/share-preview.head.test.ts`: the description, `og:description`, `og:title`, `og:type` and `theme-color`, each once, with the contents of criteria 1.1 to 1.4, read from `Landing.tsx`, `ScreenFrame.tsx` and `tokens.css`; no other colour literal in `index.html`.
  - Add the five tags to `apps/viewer/index.html`, after the title.
  - _Requirements: 1.1, 1.2, 1.3, 1.4_
  - _Validation: `npm test -w trick-or-test-viewer -- test/static/share-preview.head.test.ts` passes_

- [x] 2. The preview image at the root of the site
  - Write `apps/viewer/test/static/share-preview.image.test.ts`: `public/social-preview.png` exists, has the bytes of `docs/brand/social-preview.png`, is a PNG of 1280 × 640, and the README row names the copy.
  - Copy `docs/brand/social-preview.png` to `apps/viewer/public/social-preview.png` byte for byte, and add the row to `docs/brand/README.md`.
  - _Requirements: 1.5, 1.10_
  - _Validation: `npm test -w trick-or-test-viewer -- test/static/share-preview.image.test.ts` passes_

- [x] 3. The wordmark on one line on a phone
  - Write `apps/viewer/e2e/share-preview.bar.e2e.ts`: at 360, 390 and 430 px, on the Landing with no Run, the Landing with the `before` Demo_Run and the Verdict, the Wordmark's text is one line, `scrollWidth` is at most `innerWidth` and the text ends at or left of the first link on its row; a self-check proves the line count can fail; the served `social-preview.png` has the bytes of `docs/brand/social-preview.png`.
  - Add the rules of the design under 560 px to `layout.css` (the Landing) and `bar.css` (four links), and the rule under 375 px for the four links of the Landing (criterion 2.8).
  - Run the whole Browser_Suite: every committed browser test passes, `landing-header.e2e.ts` and `bar-layout.bestiary.e2e.ts` among them.
  - _Requirements: 1.5, 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 2.8_
  - _Validation: `npm run test:browser -w trick-or-test-viewer` passes_

- [x] 4. The tags with an absolute address (waits for the owner)
  - Blocked by the three committed tests of Requirement 3, criterion 1. Nothing is built until the owner retires them in a commit that holds only their deletion. The owner retired them; the successors are `cross-cutting.screens.share-preview.test.tsx`, `font-licences.share-preview.test.ts` and `build-output.share-preview.test.ts`, and the new test is `test/static/share-preview.absolute.test.ts`.
  - Then: write the three successors (every other test word for word, the blocking test changed only to allow the two addresses of criteria 1.6 and 1.7), add `og:url`, `og:image`, `og:image:width`, `og:image:height`, `og:image:alt`, `twitter:card` and `twitter:image` with a new test of criteria 1.6 to 1.9, and amend bestiary-story 7.5 in place.
  - _Requirements: 1.6, 1.7, 1.8, 1.9, 3.1, 3.2, 3.3_
  - _Validation: `npm run check` passes_
