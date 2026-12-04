# Design Document

## Overview

Two independent changes in `apps/viewer`: tags in the Head of `index.html` with a copy of the approved preview image (Requirement 1), and a CSS rule set that keeps the Wordmark on one line on a phone (Requirement 2). No component, no route, no text and no token changes.

## Requirement 1: the link preview

### The tags

`apps/viewer/index.html` gains, after the title:

| Tag | Content | Source |
| --- | --- | --- |
| `meta name="description"` | the Summary | `EYEBROW` and `LEDE` of `Landing.tsx` |
| `meta property="og:type"` | `website` | Open Graph |
| `meta property="og:title"` | `Trick or Test` | `APP_NAME` of `ScreenFrame.tsx` |
| `meta property="og:description"` | the Summary | as above |
| `meta name="theme-color"` | `#0C0E12` | `--ink` of `tokens.css` |

The Summary joins the two sentences of the Landing head in their order on the page, with a full stop after the Eyebrow, which the page shows in capitals without one. It is 152 characters, under the length at which search results cut a description.

The tags with an absolute address (`og:url`, `og:image` with its width, height and alt, `twitter:card`, `twitter:image`) wait for Requirement 3. `twitter:card` waits with them: `summary_large_image` without an image shows no card. X reads `og:title` and `og:description` when `twitter:title` and `twitter:description` are absent, so those two are not added.

The theme colour is a colour literal outside `tokens.css`. The committed guard `no-raw-colour.test.ts` scans only the files under `src/`, so it does not cover `index.html`; the new test pins the literal to the value of `--ink` instead.

### The image

`docs/brand/social-preview.png` is copied byte for byte to `apps/viewer/public/social-preview.png`. Vite copies `public/` to the root of the build, the way it serves `font-licenses.txt`, so the image is at `/trick-or-test/social-preview.png`. No committed test lists every emitted file: `build-output.licence-file.test.ts` reads the `assets/` folder and `font-licenses.txt` by name, and `favicon-output.test.ts` reads the icon by its link, so a new file at the root breaks neither.

### Tests

- `apps/viewer/test/static/share-preview.head.test.ts` (new) parses `index.html` and checks criteria 1.1 to 1.4: each tag once, the Summary built from the constants read out of `Landing.tsx`, the App name read out of `ScreenFrame.tsx`, and the theme colour equal to `--ink` of `tokens.css`. It also checks that `index.html` holds no other colour literal.
- `apps/viewer/test/static/share-preview.image.test.ts` (new) checks criterion 1.5 on the source files (both exist, same bytes, PNG signature, 1280 × 640 read from the IHDR chunk) and criterion 1.10 (the README row names the copy).
- The new browser file of Requirement 2 also fetches `/trick-or-test/social-preview.png` from the served build and compares its bytes with `docs/brand/social-preview.png` (criterion 1.5, served half).

## Requirement 2: the wordmark on a phone

### What the browser measured before the change

With the Wordmark at 24 px, the logo at 28 px and 8 px after it, the Wordmark is 163 px wide on one line. The two links of the Landing are 90 px and 72 px, 28 px apart, and the column gap of the Landing header under 768 px is 16 px. The page has 16 px of padding on each side under 768 px.

| Width | Room | Wordmark, gap and two links | Result before |
| --- | --- | --- | --- |
| 360 | 328 | 163 + 16 + 190 = 369 | two lines |
| 375 | 343 | 369 | two lines |
| 390 | 358 | 369 | two lines |
| 430 | 398 | 369 | one line |

With four links the bar of every screen already puts the links under the Wordmark below 560 px (bestiary-story 57.8), so the Verdict and the Landing with an Open Run show the Wordmark on one line at the three Phone widths; the rule only makes that sure.

### Why the links stack in their column and do not move under the Wordmark

The smallest change is `white-space: nowrap` on the Wordmark. Alone, it makes the Wordmark wider than its column at 360 to 400 px, so its text would run under the links. The links cannot move under the Wordmark on the Landing at 375 px: the committed tests bestiary-story 12.1 (`landing-header.e2e.ts`) and 17.1 "the bar without a Run" (`bar-layout.bestiary.e2e.ts`) require the mark and the nav on one row at 375 px, with the vertical centres within 2 px and the header down to the rule at most 100 px. They cannot fit beside it either without a smaller font or gap, which those tests and Requirement 2, criterion 6 forbid.

So, under 560 px, on the Landing with two links:

```css
.page[data-screen="landing"] .page__mark { white-space: nowrap; }
.page[data-screen="landing"] .page__header[data-links="2"] { grid-template-columns: auto minmax(0, 1fr); }
.page[data-screen="landing"] .page__header[data-links="2"] .page__nav { justify-content: flex-end; }
```

The Wordmark's column becomes as wide as the Wordmark, and the nav takes the rest. The nav already wraps (`flex-wrap: wrap` in `layout.css`), so when the rest is narrower than the two links, "Bestiary" moves under "Plain view", both at the right edge. At 430 px the two links still fit on one line and sit where they sat before. The row grows to 92 px (two links of 44 px and the 4 px row gap of the Landing nav), and the header down to the rule is 93 px, under the 100 px of 17.1.

With four links the bar of `bar.css` and of the Landing already gives the Wordmark its own row under 560 px, so `white-space: nowrap` is enough there. From 560 px nothing changes.

One more case showed up in the browser test. On the Landing with an Open Run at 360 px, the four links of 15 px with gaps of 16 px need 336 px and the page has 328, so "Bestiary" wraps to a second line inside the nav row, which is fixed at 44 px. The nav then overflows its row upwards by 24 px and its first line covers the Wordmark. Under 375 px only, the nav row of the Landing with four links becomes `auto`:

```css
@media (max-width: 374px) {
  .page[data-screen="landing"] .page__header[data-links="4"] { grid-template-rows: 44px auto auto auto auto auto; }
}
```

At 375 px and wider the row stays 44 px, as bestiary-story 17.1 and 17.7 require there.

### Left as it is

The Bestiary with no Open Run has the same two links, but its committed test 57.8 fixes them on one row 28 px apart at 375 px, which leaves 8 px between the Wordmark and the first link. The owner named the Landing and the Verdict, so this design leaves the Bestiary's bar unchanged.

### Tests

`apps/viewer/e2e/share-preview.bar.e2e.ts` (new) opens the Landing with no Run, the Landing with the `before` Demo_Run and the Verdict at 360, 390 and 430 px. It reads the client rectangles of the Wordmark's text node (one line when they share one top), `scrollWidth` against `innerWidth`, and the right edge of that text against the left edge of the first link on its row. A self-check sets the Wordmark to 60 px wide in the page and expects more than one line.

## Requirement 3: the tests that block criteria 1.6 to 1.9

| File | Test | Why it blocks |
| --- | --- | --- |
| `apps/viewer/test/ui/cross-cutting.screens.test.tsx` | "12.11 src and index.html hold no http(s) URL to a third party" | any `https?://` in `index.html` is an offender, the address of the site included |
| `apps/viewer/test/fonts/font-licences.licence-file.test.ts` | "8.5 no remote font URL in index.html or any css under src" | `index.html` must not match `/https?:\/\//` at all |
| `apps/viewer/test/build/build-output.licence-file.test.ts` | "12.11 no URL in the output points to a font CDN or another origin" | the built `index.html` must not match `/https?:\/\//` at all |

Open Graph and the card need absolute addresses for `og:image` and `twitter:image`. A relative or protocol-relative address passes the three tests but is not read by every scraper, so it would weaken the feature; it is not used.

What each successor would keep, once the owner retires the three files: every other test of the file, word for word; and in place of the blocking test, the same check with exactly two allowed addresses in `index.html` (the Site address in `og:url`, the address of the Preview image in `og:image` and `twitter:image`), and none in `src/`, in any CSS or in any other file it reads. bestiary-story 7.5 is amended in place at that time.
