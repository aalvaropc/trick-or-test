# Design Document

## Overview

`haunted-tab` lets the browser tab carry the verdict of the Run on screen: the favicon and, while the tab is hidden, the Document title. Behaviour and exact texts are in `requirements.md`; this document records the decisions, the interfaces and the test map.

Decisions:

1. **Functional core, imperative shell** (ADR 0005). The choice of icon, the Hidden_Title and the Unguarded_Count are pure functions in `apps/viewer/src/app/tab-verdict.ts`, a `.ts` file with no `react` import (criterion 12.8 of the Viewer spec). The one function that touches the document, `watchTab`, takes the `Document` as an argument, so a test can hand it a jsdom document and a fake one alike.
2. **One tally for the figure and the tab** (criterion 1.5). The tally of the "Promises" figure moves out of `buildFigures` into an exported `promiseTally(model)` in `apps/viewer/src/screens/verdict/figures.ts`. `buildFigures` calls it, so the figure is unchanged, and `tab-verdict.ts` reads `promiseTally(run)?.unguarded`. A Run with no Seal has no tally, so it has no "Promises" figure and keeps the Plain_Icon: the bones would claim "every promise is guarded" of a Run that holds no promise.
3. **The Landing shows no Run.** The Landing_Screen draws its Replay from the two Demo_Runs and never reads the open Run, so the `ScreenFrame` passes no Run to the tab WHILE `screen` is `landing`. Every other screen with an open Run shows that Run.
4. **The icons are imported, and stay files.** `tab-verdict.ts` imports the three SVG files, so Vite gives each a hashed URL under `/trick-or-test/assets/`. `vite.config.ts` already keeps `favicon.svg` out of `assetsInlineLimit`; the same rule now names `favicon-survivor.svg` and `favicon-bones.svg`, so neither becomes a `data:` URI (criterion 15.12 of the Viewer spec holds for the two new files too). The rule is the exported function `keepIconsAsFiles` of `vite.config.ts`, and `vitest.config.ts` uses it too: Vite inlines small files in the test transform as well, so without it the unit tests would see `data:` URIs where the build has files. The Plain_Icon is the URL of the imported `favicon.svg`, which is the URL that the built `index.html` links, since both name the same source file.
5. **The same place as the Document title** (criterion 1.6). `ScreenFrame` keeps its effect that sets the Document title, unchanged, and adds one effect after it that calls `watchTab`. Every route change remounts the screen (the error boundary in `App.tsx` is keyed by the route), so a new screen always runs both effects.
6. **The listener belongs to the shown screen** (criterion 2.6). `watchTab` returns a cleanup that removes its `visibilitychange` listener and, if it had set the Hidden_Title, puts back the visible Document title, so that a change of Run or screen while hidden starts from the visible title and applies criterion 2.4 correctly.
7. **No text on any screen.** The Hidden_Title is the only new text, and it lives in the tab. It adds no word that the Verdict_Screen does not already show (criterion 2.7).

This spec changes no file outside `apps/viewer`, `docs/brand` and `.kiro/specs`. It amends two criteria of other specs, marked in place: criterion 10.11 of the Viewer spec and criterion 44.2 of the Story spec, which said that every screen's Document title holds its Tab name at all times.

## Interfaces

`apps/viewer/src/screens/verdict/figures.ts`

```ts
export type PromiseTally = {
  guarded: number;
  unguarded: number;
  skipped: number;
  unattacked: number;
  unrecognised: number;
};
/** The tally of the "Promises" figure (14.9), or undefined when the Run has no Seal. */
export function promiseTally(model: RunModel): PromiseTally | undefined;
```

`apps/viewer/src/app/tab-verdict.ts`

```ts
export const TAB_ICONS: { plain: string; survivor: string; bones: string };
/** promiseTally(run)?.unguarded, or undefined when no Run is shown. */
export function unguardedCount(run: RunModel | undefined): number | undefined;
/** survivor for 1 or more, bones for 0, plain when absent. */
export function tabIconHref(unguarded: number | undefined): string;
/** "1 promise unguarded · <app>", "N promises unguarded · <app>", or undefined for 0 and absent. */
export function hiddenTitle(unguarded: number | undefined, appName: string): string | undefined;
export type TabState = { iconHref: string; visibleTitle: string; hiddenTitle: string | undefined };
/** Sets the Tab_Icon href, follows `visibilitychange`, returns the cleanup. */
export function watchTab(doc: Document, tab: TabState): () => void;
```

`watchTab`:

1. Finds `link[rel="icon"]`. If there is one and its `href` attribute differs from `iconHref`, sets the attribute. It creates and removes no element.
2. `apply()`: WHILE `doc.visibilityState === "hidden"` and `hiddenTitle` is defined, sets `doc.title` to it and remembers that it did; WHILE visible, and only if it set the Hidden_Title, sets `doc.title` back to `visibleTitle`.
3. Runs `apply()` once (the page may already be hidden when a screen mounts), then adds `apply` as the `visibilitychange` listener of `doc`.
4. The cleanup removes the listener and, if the Hidden_Title is set, puts back `visibleTitle`.

`apps/viewer/src/app/ScreenFrame.tsx`

```tsx
const unguarded = useMemo(() => unguardedCount(screen === "landing" ? undefined : run), [screen, run]);
const iconHref = tabIconHref(unguarded);
const hidden = hiddenTitle(unguarded, APP_NAME);
useEffect(
  () => watchTab(document, { iconHref, visibleTitle: documentTitle, hiddenTitle: hidden }),
  [iconHref, documentTitle, hidden],
);
```

## The icons

| File | Source | Copy |
| --- | --- | --- |
| Survivor_Icon | `apps/viewer/src/assets/favicon-survivor.svg` | `docs/brand/favicon-survivor.svg` |
| Bones_Icon | `apps/viewer/src/assets/favicon-bones.svg` | `docs/brand/favicon-bones.svg` |
| Plain_Icon (unchanged) | `apps/viewer/src/assets/favicon.svg` | `docs/brand/favicon.svg` |

The two new files are the approved drawings, byte for byte. Each has its own `<title>` ("Trick or Test: a promise is unguarded", "Trick or Test: every promise is guarded"). The committed colour test of `favicon.svg` (`test/static/favicon.test.ts`) reads that one file; the colour scans of the source read `.css`, `.ts` and `.tsx` files only, so an `.svg` under `src/assets/` is checked by its own test. The new file test applies the same checks as `favicon.test.ts` to the two new icons, with the four tokens they may use.

## Test map

| Criterion | Test |
| --- | --- |
| 1.1, 1.2, 1.3 | `test/app/tab-verdict.haunted-tab.test.ts` (pure choice); `test/app/ScreenFrame.haunted-tab.test.tsx` (before, after, no Run, Landing, a Run with no Seal); `e2e/haunted-tab.e2e.ts` |
| 1.4 | `tab-verdict.haunted-tab.test.ts` (no link, one link) |
| 1.5 | `tab-verdict.haunted-tab.test.ts` (the count equals the "unguarded" value of `buildFigures` for the fixture and both Demo_Runs) |
| 1.6 | `ScreenFrame.haunted-tab.test.tsx` |
| 1.7 | `e2e/haunted-tab.e2e.ts` (each `href` is under `/trick-or-test/assets/`, is no `data:` URI, and serves the bytes of its source) |
| 1.8, 1.9 | `test/static/favicon-verdict.haunted-tab.test.ts` |
| 2.1, 2.2, 2.3, 2.4 | `tab-verdict.haunted-tab.test.ts`; `ScreenFrame.haunted-tab.test.tsx`; `e2e/haunted-tab.e2e.ts` (2.1 and 2.3) |
| 2.5 | `tab-verdict.haunted-tab.test.ts` (already hidden at mount) |
| 2.6 | `tab-verdict.haunted-tab.test.ts` and `ScreenFrame.haunted-tab.test.tsx` (no change after the cleanup) |
| 2.7 | `tab-verdict.haunted-tab.test.ts` (the exact strings) |
| 3.1, 3.2 | the committed tests named there, unchanged |
| 3.5 | `e2e/haunted-tab.e2e.ts` |
