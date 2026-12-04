# Requirements Document

## Introduction

`haunted-tab` makes the browser tab carry the verdict of the Run on screen. The favicon shows The Survivor with lit ember eyes while a promise of the shown Run is unguarded, and the hollow mark with empty sockets when every promise is guarded. When the visitor leaves the tab while a promise is unguarded, the tab title says how many. The change adds two icon files, one pure module and a few lines in the `ScreenFrame`; it adds no text to any screen, no colour token, no motion and no dependency.

This document reuses the Glossary and the numbered requirements of `.kiro/specs/bestiary-viewer/requirements.md` ("the Viewer spec") and of `.kiro/specs/bestiary-story/requirements.md` ("the Story spec"). A term defined there (Viewer, Run, Verdict_File, Criterion, Seal, Landing_Screen, Verdict_Screen, Demo_Run, Browser_Suite, Document title, Tab name) keeps its meaning here. A reference to a criterion of another spec is written out in full, for example "criterion 44.2 of the Story spec".

The two icons were drawn and approved by the owner before this spec. They are committed byte for byte as approved.

## Glossary

- **Tab_Icon**: The one `<link rel="icon" type="image/svg+xml">` element that `apps/viewer/index.html` holds.
- **Plain_Icon**: `apps/viewer/src/assets/favicon.svg`, the favicon of today, as `index.html` links it.
- **Survivor_Icon**: `apps/viewer/src/assets/favicon-survivor.svg`, the small cut of the mark on an ink tile with lit ember eyes.
- **Bones_Icon**: `apps/viewer/src/assets/favicon-bones.svg`, the mark drawn hollow in bone strokes, with empty eye sockets.
- **Shown_Run**: The open Run WHILE a screen other than the Landing_Screen is shown. The Landing_Screen draws the two Demo_Runs of its Replay and never the open Run, so WHILE it is shown there is no Shown_Run.
- **Promise_Tally**: The count of the Seals of a Run by status (guarded, unguarded, skipped, unattacked, unrecognised), the same tally that the Verdict_Screen shows under "Promises" (criterion 14.9 of the Story spec). A Run with no Criterion in its Verdict_File coverage list, or with no Verdict_File, has no Promise_Tally.
- **Unguarded_Count**: The unguarded value of the Promise_Tally of the Shown_Run, the number the Verdict_Screen shows as "N unguarded". It is absent WHILE there is no Shown_Run or the Shown_Run has no Promise_Tally.
- **Hidden_Title**: The Document title shown WHILE the page is hidden and the Unguarded_Count is 1 or more (Requirement 2).

## Requirements

### Requirement 1: The tab icon shows the verdict

**User Story:** As a visitor with many tabs open, I want the icon of the tab to show whether the Run on screen let a promise through, so that I can tell without opening the tab.

#### Acceptance Criteria

1. WHILE the Unguarded_Count is 1 or more, THE Viewer SHALL set the `href` of the Tab_Icon to the URL of the Survivor_Icon.
2. WHILE the Unguarded_Count is 0, THE Viewer SHALL set the `href` of the Tab_Icon to the URL of the Bones_Icon.
3. WHILE the Unguarded_Count is absent (no Run is open, the Landing_Screen is shown, or the Shown_Run has no Promise_Tally), THE Viewer SHALL set the `href` of the Tab_Icon to the URL of the Plain_Icon, the same URL that the built `index.html` links.
4. THE Viewer SHALL change only the `href` attribute of the existing Tab_Icon. IT SHALL create no `<link>` element and remove none, and IF the document holds no Tab_Icon, THEN THE Viewer SHALL change nothing.
5. THE Unguarded_Count SHALL be computed by the one function that also gives the "Promises" figure of the Verdict_Screen, so that the tab and the figure can never disagree.
6. WHEN the shown screen or the open Run changes, THE `ScreenFrame` SHALL update the Tab_Icon in the same place where it sets the Document title.
7. THE Survivor_Icon and the Bones_Icon SHALL be imported from the source, so that the build emits each as a file under `/trick-or-test/assets/` with a content hash in its name, never as a `data:` URI, and the bytes of each built file SHALL equal the bytes of its source file.
8. THE Survivor_Icon and the Bones_Icon SHALL be well-formed SVG with one root `<svg>`, SHALL hold no gradient, filter or `url(#)` reference, and SHALL use only colour values of the bestiary tokens: ink `#0C0E12`, mist `#7A8699`, bone `#E9E2D0` and ember `#E5484D`.
9. THE folder `docs/brand/` SHALL hold `favicon-survivor.svg` and `favicon-bones.svg` byte-identical to the two source files, and `docs/brand/README.md` SHALL hold one row for each that says what it is and when the Viewer shows it.

### Requirement 2: A hidden tab calls you back

**User Story:** As a visitor who switched to another tab, I want the title of the tab to say how many promises are unguarded, so that the tab reminds me what is left to fix.

#### Acceptance Criteria

1. WHEN the page becomes hidden (a `visibilitychange` event with `document.visibilityState` equal to `"hidden"`) WHILE the Unguarded_Count is 1, THE Viewer SHALL set the Document title to "1 promise unguarded · Trick or Test".
2. WHEN the page becomes hidden WHILE the Unguarded_Count is N, with N of 2 or more, THE Viewer SHALL set the Document title to N in digits, one space, "promises unguarded · Trick or Test".
3. WHEN the page becomes visible again after criterion 1 or 2 set the Hidden_Title, THE Viewer SHALL set the Document title back to the Document title of the shown screen, exactly (criterion 44.2 of the Story spec), for example "Verdict - Trick or Test".
4. WHILE the Unguarded_Count is 0 or absent, a `visibilitychange` event SHALL leave the Document title unchanged.
5. IF the shown screen or the open Run changes WHILE the page is hidden, THEN THE Viewer SHALL apply criteria 1, 2 and 4 to the newly shown screen at once.
6. WHEN a screen stops being shown, THE Viewer SHALL remove the `visibilitychange` listener that it added for that screen, so that only the shown screen listens.
7. THE Hidden_Title SHALL add no word of its own: N comes from the Run, "promise", "promises" and "unguarded" are words the Verdict_Screen already shows ("N unguarded" under "Promises", "1 more unguarded promise"), and "Trick or Test" is the name of the app. It SHALL hold no exclamation mark.

### Requirement 3: What must not change, and the tests

**User Story:** As a maintainer, I want the visible titles, today's favicon and every committed test to stay as they are, so that the tab feature cannot break a screen by accident.

#### Acceptance Criteria

1. WHILE the page is visible, THE Document title of every screen SHALL stay the one of criterion 44.2 of the Story spec. THE committed tests `apps/viewer/e2e/tab-titles.e2e.ts`, `apps/viewer/test/app/route-title.test.tsx` and `apps/viewer/test/app/ScreenFrame.tab-names.bestiary.test.tsx` SHALL pass unchanged.
2. THE Plain_Icon, its bytes, its copy `docs/brand/favicon.svg` and the `<link rel="icon">` line of `index.html` SHALL stay as they are, and the committed favicon tests (`test/static/favicon.test.ts`, `test/build/favicon-output.test.ts`) SHALL pass unchanged.
3. THE group SHALL add no colour token, no text on any screen, no animation, no dependency and no browser storage, and SHALL edit no committed test file.
4. THE unit tests SHALL check the choice of icon (Unguarded_Count of 1 or more, 0, absent and no Run), the Hidden_Title (singular, plural, zero and no Run), the visible title after the page becomes visible again, and the removal of the listener. THE file tests SHALL check that each pair of icon files is byte-identical and that each new icon follows criterion 1.8.
5. THE Browser_Suite SHALL gain one new file that, in Chromium, checks that on `#/demo/before` the `href` of the Tab_Icon serves the bytes of the Survivor_Icon, on `#/demo/after` those of the Bones_Icon, and on `#/` the URL that `index.html` links; and that on `#/demo/before` a simulated hide (a `visibilitychange` event dispatched after `document.visibilityState` is overridden in the page) sets the Document title to "1 promise unguarded · Trick or Test" and a simulated show sets it back to "Verdict - Trick or Test".
6. EVERY test added by this group SHALL be named after the criterion it guards, for example `2.1 …`.
