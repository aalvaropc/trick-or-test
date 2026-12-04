# Requirements Document

## Introduction

Two small changes to the web viewer (`apps/viewer`), owned by `.kiro/specs/bestiary-viewer` and amended by `.kiro/specs/bestiary-story`.

The first is the link preview. Today `apps/viewer/index.html` holds only the charset, the viewport, the title and the favicon, so the address of the site pasted into Devpost, X, LinkedIn or Slack shows no description and no image. Requirement 1 adds the description, the Open Graph and card tags, the theme colour, and a copy of the approved social preview image served at the root of the site.

The second is the wordmark of the bar on a phone. At 390 px the name "Trick or Test" in the bar of the Landing_Screen breaks onto two lines ("Trick or" and "Test") beside the links "Plain view" and "Bestiary". Requirement 2 keeps it on one line.

Nothing here adds a word of its own. Every text a tag carries is existing copy, and each criterion names its source. No new colour: the theme colour is the value of the `--ink` token of `apps/viewer/src/styles/tokens.css`. The image is `docs/brand/social-preview.png`, approved by the owner, copied byte for byte.

Requirement 3 names the committed tests that forbid an absolute address in `apps/viewer/index.html`. The tags of Requirement 1, criteria 6 to 9, need one, so they wait until the owner retires those tests.

This document reuses the Glossary of `.kiro/specs/bestiary-viewer/requirements.md` and of `.kiro/specs/bestiary-story/requirements.md` (Viewer, Landing_Screen, Verdict_Screen, Bar, Open Run, Browser_Suite). A criterion of those specs is written in full, for example "bestiary-story 12.1".

## Glossary

- **Head**: The `<head>` element of `apps/viewer/index.html`.
- **Eyebrow**: The constant `EYEBROW` of `apps/viewer/src/screens/Landing.tsx`, "An audit for the tests your AI agent wrote".
- **Lede**: The constant `LEDE` of `apps/viewer/src/screens/Landing.tsx`, "Trick or Test plants one bug per promise in your Kiro spec, then shows which promises no test is watching."
- **Summary**: The Eyebrow, a full stop, one space and the Lede, so that it reads "An audit for the tests your AI agent wrote. Trick or Test plants one bug per promise in your Kiro spec, then shows which promises no test is watching."
- **App name**: "Trick or Test", the constant `APP_NAME` of `apps/viewer/src/app/ScreenFrame.tsx`.
- **Site address**: `https://aalvaropc.github.io/trick-or-test/`, the address where the site is published.
- **Preview image**: `apps/viewer/public/social-preview.png`, a byte-for-byte copy of `docs/brand/social-preview.png` (1280 × 640). Vite copies `public/` to the root of the build, so the image is served at the Site address followed by `social-preview.png`.
- **Wordmark**: The element `.page__mark` of the Bar: the logo and the App name.
- **Phone width**: A viewport 360, 390 or 430 CSS pixels wide.

## Requirements

### Requirement 1: The link preview

**User Story:** As a person who pastes the address of the site into Devpost, X, LinkedIn or Slack, I want the link to show a title, a description and the approved image, so that the preview says what Trick or Test is before anyone clicks.

#### Acceptance Criteria

1. THE Head SHALL hold exactly one `<meta name="description">` whose `content` is the Summary.
2. THE Head SHALL hold exactly one `<meta property="og:description">` whose `content` is the Summary.
3. THE Head SHALL hold exactly one `<meta property="og:title">` whose `content` is the App name, and exactly one `<meta property="og:type">` whose `content` is `website`.
4. THE Head SHALL hold exactly one `<meta name="theme-color">` whose `content` is `#0C0E12`, the value of the `--ink` token of `tokens.css` compared without regard to case, so that the browser bar of a phone turns ink. No other colour value SHALL appear in `index.html`.
5. THE Preview image SHALL exist and SHALL be byte-identical to `docs/brand/social-preview.png`, AND WHEN the built site is served, THE file `social-preview.png` at the root of the site SHALL be byte-identical to `docs/brand/social-preview.png`.
6. THE Head SHALL hold exactly one `<meta property="og:url">` whose `content` is the Site address. (Waits for Requirement 3.)
7. THE Head SHALL hold exactly one `<meta property="og:image">` whose `content` is the Site address followed by `social-preview.png`, one `og:image:width` of `1280`, one `og:image:height` of `640` and one `og:image:alt` whose `content` names what the image shows with the words of `docs/brand/README.md`: "The Survivor mark with the name Trick or Test and the line bugs these tests would never notice". (Waits for Requirement 3.)
8. THE Head SHALL hold exactly one `<meta name="twitter:card">` whose `content` is `summary_large_image`, and one `<meta name="twitter:image">` with the same address as `og:image`. The card SHALL take its title and description from `og:title` and `og:description`, so no `twitter:title` and no `twitter:description` are added. (Waits for Requirement 3.)
9. THE Head SHALL hold no absolute address other than the Site address and the address of the Preview image, and no tag of this requirement SHALL make the page request anything. (Waits for Requirement 3.)
10. THE table of `docs/brand/README.md` SHALL hold a row for `social-preview.png` that says the same bytes are in `apps/viewer/public/social-preview.png` and why: the site serves it at its root for the link preview.

### Requirement 2: The wordmark on a phone

**User Story:** As a visitor on a phone, I want the name "Trick or Test" in the bar on one line, so that the bar reads as one name and not two words stacked.

#### Acceptance Criteria

1. WHILE the viewport is a Phone width, THE Wordmark SHALL sit on one line on the Landing_Screen with no Open Run (two links), on the Landing_Screen with an Open Run (four links) and on the Verdict_Screen (four links: Verdict, History, Plain view, Bestiary).
2. WHILE the viewport is a Phone width, on those three screens, `document.documentElement.scrollWidth` SHALL be at most `window.innerWidth`, and the right edge of the Wordmark's text SHALL be at or left of the left edge of the first link that shares its row.
3. WHILE the viewport is under 560 px, THE Wordmark SHALL keep the line of its text whole (`white-space: nowrap`) on the Landing_Screen and, with four links, on the screens of `bar.css`.
4. WHILE the viewport is under 560 px and the Landing_Screen shows two links, THE two links SHALL stay on the row of the Wordmark, at its right, and WHEN the Wordmark and the two links do not fit on one line, THE second link SHALL move under the first inside that column, so that bestiary-story 12.1 and the committed bar test of "the bar without a Run" (the mark and the nav share one row at 375 px, the header down to the rule is at most 100 px) stay true.
5. WHILE the viewport is 560 px or wider, THE bar SHALL be as it was before this requirement, so that nothing changes at 1280 px.
6. THE requirement SHALL change no font size, no font family, no logo size, no link gap, no padding and no colour of the bar, and SHALL add no token and no inline `style`.
7. THE Browser_Suite SHALL gain one new file that checks criteria 1 and 2 at 360, 390 and 430 px, reading the line boxes of the Wordmark's text and `scrollWidth`, and that keeps a self-check proving the line count can fail.
8. WHILE the viewport is under 375 px and the Landing_Screen shows four links, THE row of the links SHALL grow to hold them when they wrap onto a second line, so that no link covers the Wordmark. At 375 px and wider that row SHALL stay 44 px (bestiary-story 17.1).

### Requirement 3: The committed tests that forbid an absolute address

**User Story:** As the owner, I want the tests that stand in the way named before anything works around them, so that I decide whether they go.

#### Acceptance Criteria

1. THE criteria 1.6 to 1.9 SHALL NOT be built while any of these committed tests is in the tree, because each fails on any `http://` or `https://` in `apps/viewer/index.html` or in the built `index.html`:
   - `apps/viewer/test/ui/cross-cutting.screens.test.tsx`, test "12.11 src and index.html hold no http(s) URL to a third party";
   - `apps/viewer/test/fonts/font-licences.licence-file.test.ts`, test "8.5 no remote font URL in index.html or any css under src";
   - `apps/viewer/test/build/build-output.licence-file.test.ts`, test "12.11 no URL in the output points to a font CDN or another origin".
2. NO workaround SHALL be used in their place: no relative and no protocol-relative address in `og:url`, `og:image` or `twitter:image`, because the scrapers of X and LinkedIn need an absolute one.
3. WHEN the owner has retired those three files in a commit that holds only their deletion, THE successors SHALL keep every other test of each file word for word, and SHALL change only the three tests above so that they allow exactly the two addresses of criteria 1.6 and 1.7 in `index.html` and still fail on any other absolute address. bestiary-story 7.5, which states that no literal `http://` or `https://` address is placed in `apps/viewer/index.html`, SHALL be amended in place at that time, marked "(Edited by share-preview 3.3: …)".
