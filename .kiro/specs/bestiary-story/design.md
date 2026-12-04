# Design Document

## Overview

`bestiary-story` replaces the Landing_Screen with a three-step Replay built around the Star: the one Spec_Mutant that survives the `before` Demo_Run and is killed in the `after` Demo_Run. It also adds the Closed-eye creature, IBM Plex Sans for prose, and a colour rule that keeps amber for the Lock_Log. Behaviour, exact texts and limits are in `requirements.md`; this document records only decisions, interfaces and the test map.

Decisions:

1. **Functional core, imperative shell** (ADR 0005). Star selection, text building, diffing, grouping, witness rows, holes, links and the three facts are pure functions in `.ts` files with no `react` import. The `.tsx` files call them and render.
2. **The Story_File is build-time typed data.** `apps/viewer/data/story.json` is imported by `src/loader/story.ts` and given a TypeScript type. The compiler checks its shape. There is no schema library, no fetch and no loading state, because a committed file that the compiler checks is not untrusted input. The Landing takes the story as a prop whose default is the committed file.
3. **One new dependency**: `@fontsource/ibm-plex-sans` 5.3.0. zod is not added to `apps/viewer`.
4. **Every number is read from a run.** The Landing runs no project code. `Landing.tsx` itself holds no bare digit literal other than the existing wait constant, because the sealed test `3.6 the Landing source contains no hard-coded count` in `cross-cutting.test.tsx` scans that file.
5. **No animation between Steps.** `CreaturePlate` is rendered with `key={step}`, so each Step mounts a fresh `Creature`. Its erase animation never sees a state change. A rule scoped to `.replay *` sets `transition: none; animation: none`.
6. **DOM order is the 375 px order** (criterion 3.11). The wide layout is produced by CSS alone, in the pattern `layout.css` uses for `.verdict__columns`.

This spec changes no file outside `apps/viewer`, `.kiro/specs/bestiary-story` and `.kiro/steering/bestiary.md` (criterion 10.10). No steering file other than `bestiary.md` changes, and `structure.md` stays as it is.

## Architecture

```mermaid
flowchart TB
    subgraph Shell["Shell (.tsx)"]
        Landing --> Replay
        Replay --> CreaturePlate
        Replay --> PromiseBlock
        Replay --> MarksPanel
        Landing --> WitnessBlock
        Landing --> CoverageBlock
        Landing --> BuiltInKiro
    end
    subgraph Core["Core (.ts, no react)"]
        selectStar
        stepText
        promiseLineParts
        diffReplacement
        groupBaselineTests
        witnessView
        claimingTests
        coverage[scoreHeadingFor, facts, sealRows]
        holes[fillHoles]
        links[buildRepoLink]
    end
    Story[(data/story.json)] --> storyTs[loader/story.ts]
    storyTs --> Landing
    Replay --> stepText
    PromiseBlock --> promiseLineParts --> diffReplacement
    MarksPanel --> groupBaselineTests
    WitnessBlock --> witnessView & claimingTests & holes & links
    CoverageBlock --> coverage
    BuiltInKiro --> holes & links
```

### File map

```text
apps/viewer/
  data/story.json                   # hand-written, committed, never written by a command (7.2)
  src/
    loader/story.ts                 # Story types, committedStory (import of data/story.json)
    screens/Landing.tsx             # rewritten
    screens/landing/                # Replay, CreaturePlate, PromiseBlock, MarksPanel,
                                    # WitnessBlock, CoverageBlock, BuiltInKiro, FallbackHeadline (.tsx)
    screens/landing-select-star.ts  # selectStar
    screens/landing-text.ts         # step, label, caption, footer and fact text
    screens/landing-diff.ts         # diffReplacement (unchanged), promiseLineParts
    screens/landing-marks.ts        # groupBaselineTests, newTestGroups
    screens/landing-witness.ts      # witnessView
    screens/landing-claims.ts       # claimingTests
    screens/landing-coverage.ts     # scoreHeadingFor, lineFact, claimFact, sealRows
    screens/landing-story.ts        # fillHoles, buildRepoLink
    bestiary/creature.ts            # + options.closedEyeSurvivor
    fonts/fonts.ts                  # + IBM Plex Sans (twelfth message: licences.ts and app/FontLicences.tsx removed)
  public/font-licenses.txt          # twelfth message: the font licences, served at /trick-or-test/font-licenses.txt
    styles/{tokens,base,controls,layout,screens,motion}.css
  test/                             # mirrors src; new files listed under "Testing"
  e2e/                              # Browser_Suite additions listed under "Testing"
```

`apps/viewer/tsconfig.json` includes `src` and `test`; the JSON import brings `data/story.json` into the program. If `tsc -b` needs it, `data/story.json` is added to `include` in `apps/viewer/tsconfig.json`. The two story tests read it with `node:fs`.

## Components and interfaces

### `Landing`

```ts
export function Landing(props: {
  story?: Story;            // default: committedStory
  loadError?: LoadError;
  notice?: string;
}): JSX.Element;
```

Loads `before` and `after` with the existing `fetchDemoRun`, with the 5 s limit of criterion 2.10. It then calls `selectStar` and the gate below. The phases are `loading`, `ready` and `unavailable`. The story needs no phase. `entry = story[star.id]` is `undefined` when the story is missing or keyed by another id. The Replay and every block still draw, and only the story sentences and links are omitted (criterion 7.6).

Unavailable (criterion 2.10): the headline "We planted a bug. All the tests still pass.", then the line "Open the full report:" with the two demo links, then the error view, eyebrow, lede and "Load your own run." (Edited by the twelfth message: the list ended with "and the font licences".) The two demo links exist exactly once in every state (criterion 3.12): inside the Replay footer when the Replay is drawn, under the headline otherwise.

Block order (criterion 6.10): page header; eyebrow, headline, lede; Replay; "One input, two answers."; coverage block; "Built inside Kiro."; "Load your own run."; the "Every number…" line. (Edited by the twelfth message: the order ended with the font licences.)

### Core functions

```ts
// landing-select-star.ts
export type Star = {
  id: string;
  criterionId: string;
  requirement: { requirement: number; title: string };
  witness: VerdictWitness | undefined;
  file: string; line: number;
  original: string; replacement: string;   // from the before RunModel mutant
  killingTests: readonly string[];          // from the after Verdict_File
};
export type Numbers = { baseline: number; newTests: number; killed: number; guardedBefore: number; guardedAfter: number }; // N, M, K, A, B
export function selectStar(before: RunModel, after: RunModel): { ok: true; star: Star; numbers: Numbers } | { ok: false };
```

`selectStar` is the single gate for criteria 1.1, 1.2, 2.10 and 3.13. It returns `ok: false` when there is no Star, more than one, an empty `baselineTests`, no New test, a requirement number missing from `before.requirements`, or a location with no line. A Ghost is neither surviving nor killed.

```ts
// landing-text.ts  (all return built-from-runs text; Fixed text lives here too)
export type Step = "broken" | "unnoticed" | "caught";
export function headline(n: Numbers): [string, string];
export function stepHeading(step: Step, n: Numbers, story: StoryEntry | undefined): string; // 3.2, 3.3, always a string
export function stepHeadingParts(step: Step, n: Numbers, story: StoryEntry | undefined): { plain: string; emphasis?: string }; // 12.15: parts join to stepHeading
export function stepLine(step: Step, n: Numbers): string;
export function underCreature(step: Step, criterionId: string, n: Numbers): { label: string; sub: string }; // 3.4
export function marksCaption(step: Step, criterionId: string, n: Numbers): string;                          // 3.9 first line
export function newTestsLabel(groups: readonly MarkGroup[], n: Numbers): string;                           // 3.9 Caught
export function legend(step: Step, criterionId: string): string;                                           // 3.9
export function testsLabel(n: Numbers): string;                                                             // 3.15, without story part
export function plateCaption(species: string, criterionId: string): string;                                 // 3.16
export function promiseLabel(star: Star): string;                                                           // 3.5
export function footer(before: RunModel): string;                                                           // 3.10
export function whyNobodyNoticed(tests: readonly ClaimingTest[]): string[];                                 // 5.4 to 5.6
export function coverageHeading(g: ScoreView, n: Numbers): string;                                         // 6.1, 6.2
export function coverageLine(g: ScoreView, n: Numbers, newTestsPhrase: string): string;
// landing-marks.ts  (criterion 6.1 count phrase)
export function newTestsPhrase(beforeTests: readonly BaselineTest[], afterTests: readonly BaselineTest[]): string;
```

```ts
// landing-diff.ts: prefix/suffix trim, not a general diff
export type DiffPart = { kind: "kept" | "removed" | "added"; text: string };
export function diffReplacement(line: string, original: string, replacement: string): DiffPart[];   // unchanged, with its committed tests
export function promiseLineParts(line: string, original: string, replacement: string): DiffPart[]; // 3.5; the only function PromiseBlock calls
// landing-marks.ts
export type Mark = { testId: string; kind: "property" | "example"; ringed: boolean };
export type MarkGroup = { label: string; marks: (Mark & { crossed?: boolean })[] };
export function groupBaselineTests(tests: readonly BaselineTest[], criterionId: string): MarkGroup[];
export function newTestGroups(before: readonly BaselineTest[], after: readonly BaselineTest[], criterionId: string, killing: readonly string[]): MarkGroup[];
// landing-claims.ts
export type ClaimingTest = { testId: string; ids: readonly string[] };
export function claimingTests(tests: readonly BaselineTest[], criterionId: string): ClaimingTest[];
// landing-witness.ts
export type WitnessRow = { field: string; spec: string; bug: string; differs: boolean };
export type WitnessView = { kind: "table"; rows: WitnessRow[] } | { kind: "text"; spec: string; bug: string };
export function witnessView(w: VerdictWitness): WitnessView;
export function witnessCall(w: VerdictWitness, exportName: string): string;   // 5.1
// landing-coverage.ts
export type ScoreView = { same: true; detected: number; total: number } | { same: false; before: StrykerCounts; after: StrykerCounts };
export function scoreView(before: StrykerCounts, after: StrykerCounts): ScoreView;   // 6.2, 6.5
export function lineFact(report: MutationTestingReport, star: Star): string[] | undefined;   // 6.11, X >= 1
export function claimFact(c: ClaimCounts | undefined): { heading: string; lines: string[] } | undefined; // 6.12
export function sealRows(coverage: readonly CriterionCoverage[]): { requirement: number; seals: CriterionCoverage[] }[]; // 6.3
```

Decisions inside these functions:

- **Promise line (3.5).** `promiseLineParts` finds the longest run of characters shared by `original` and `replacement`. On equal length it takes the run that starts first in `original`, then the one that starts first in `replacement`. That run is `kept`. `diffReplacement` is then called for the text on the left of the run in each string and for the text on the right of it, and the two results go before and after the kept run. With no shared run, it returns `diffReplacement(line, original, replacement)` on the whole text. The text of `line` outside the replaced span stays `kept`, as `diffReplacement` already does. `PromiseBlock` calls `promiseLineParts` and never `diffReplacement`. Committed Star: kept `  return`, removed ` Math.max(0,`, kept ` Math.min(raw, subtotal)`, removed `)`, kept `;`, nothing added. Insertion `f(a);` to `f(a, b);`: kept `f(a`, added `, b`, kept `);`.
- **Marks.** The group label is the file name without directory and without `.test.ts`. A New test is a baseline test of `after` whose id is absent from `before`. `crossed` is true when its id is in `killingTests`. The New-tests label follows criterion 3.9: one file gives "<whole file name> · M new tests", several files give "M new tests" and one labelled group each.
- **Step heading (3.2).** `stepHeading` always returns a string. For the Broken Step with a Story_Entry it returns `entry.brokenHeading`. For the Broken Step without one (story missing or keyed by another id) it returns the fixed text "We planted one bug.". The other two Steps do not read the story.
- **New-tests count phrase (6.1).** `newTestsPhrase(beforeTests, afterTests)` is pure and takes the Baseline tests of the `before` run and of the `after` run. The New tests are the tests of `after` whose id is absent from `before`; M is their number. A test file is new when no Baseline test of `before` belongs to it. F is the number of distinct files holding the New tests. The result is "M new tests in a new file." (singular "1 new test in a new file.") when every New test is in a new file and F is 1, and otherwise "M new tests." (singular "1 new test."). The singular form is used if and only if M is 1. `coverageLine` receives this string and does not rebuild it.
- **Witness table.** One row per key of `expected`, in that key order. `differs` is deep inequality. A key absent from `mutatedOutcome` gives an empty `bug` and `differs`. A key only in `mutatedOutcome` gets no row. If either side is not a plain object, the view is `text`, with each side exactly as the Verdict_File holds it.
- **Line fact (6.11).** X counts report mutants that are not Spec_Mutants and whose location starts and ends on the Star's line in the Star's file. Y counts the killed ones among them. The function returns `undefined` for X = 0, and builds the heading, the "StrykerJS made …" sentence, the Y sentence (none for Y = 0), then the `replacement` values as they are in the report.
- **Claim fact (6.12).** C = `claimCounts.held` + `claimCounts.notHeld`. `claimCounts.total` is never read. A sentence whose number is 0 is not drawn.
- **Score branch (6.1, 6.2, 6.5).** `scoreView` compares `detected`, `undetected` and `total`. The heading, the line tail and fact 1 each branch once on `same`. This makes "Same score." and "D of T, before and after." appear only when the counts are equal.
- **Seal rows.** Groups by integer prefix of the criterion id, ascending, each group kept together by CSS (`break-inside: avoid` on the group). Seals are drawn by the existing `SealDrawing`.

### Closed-eye creature (Requirement 4)

```ts
export type CreatureOptions = { closedEyeSurvivor?: boolean };
export function creature(species: Species, seed: string, state: CreatureState,
  mutant: CreatureMutant, renderSize?: number, options?: CreatureOptions): string;
```

A sixth optional parameter, so every existing call is unchanged. Only the `eye` element branch changes, and only for `state === "survivor"` with the option true. It draws a closed-lid stroke in the body's ink stroke colour at the same position, never `LIT_EYE_COLOR`. All other element kinds go through the same code as today. `Creature.tsx` gains an optional `closedEyeSurvivor` prop passed through.

## Data Models

### Types (`src/loader/story.ts`)

```ts
export type LineLink   = { text: string; path: string; line: number; lineText: string };
export type PathLink   = { text: string; path: string };                 // no line
export type CommitLink = { text: string; commit: string };               // 40 hex characters
export type LinkEntry  = LineLink | PathLink | CommitLink;               // one target each

export type StoryEntry = {
  repositoryAddress: string;
  repositoryBranch: string;                       // "main"
  brokenHeading: string;                          // 3.2 Broken
  plainWords: string;                             // "In plain words: …"   (3.14)
  removed: string;                                // "Removed: …"          (3.14)
  testsSuffix: string;                            // ", written by Kiro"   (3.15)
  testsCommit: CommitLink;                        // "see the commit"      (3.15)
  oneInputOpening: string;                        // 5.1
  noticed: {
    paragraph: string;
    sourceLink: LineLink;                         // its lineText is the quoted line
    emphasis?: string;                            // substring of sourceLink.lineText
    followUp: string;                             // holds the -100 hole
    testLink: LineLink;
    commitLink: CommitLink;
  };
  neitherRemovesGuard: string;                    // 6.11
  builtInKiro: { opening: string; entries: { link: LinkEntry; description: string }[] };
};
export type Story = Readonly<Record<string, StoryEntry>>;   // keyed by the Star id

export const committedStory: Story = storyJson;              // import storyJson from "../../data/story.json"
```

The assignment of the imported JSON to `Story` is the type check. The file names its fields by these keys; the sentences are those the requirements name. The compiler does not catch a wrong value, only a wrong shape, so the two tests below carry the rest.

### Holes

A hole is `{{<root>}}` or `{{<root>.<path>}}`. A path is dot-separated keys, and an array index is a number.

| Root | Filled with |
| --- | --- |
| `input` | the value at the path in the Star's witness `args` (an array, so the first segment is an index) |
| `spec` | the value at the path in the witness's expected value |
| `bug` | the value at the path in the witness's `mutatedOutcome` value |
| `promises` | the Promise count P |
| `line` | the line number of its own Link_Entry (link text only) |

```ts
export type HoleValues = { witness?: VerdictWitness; promises: number; line?: number };
export function fillHoles(template: string, v: HoleValues): string | undefined;
```

`fillHoles` returns `undefined` when any hole has no value or the value is not a finite number or a string. The caller then omits that sentence alone (criterion 7.4). A returned string never contains `{{`. Numbers print in base 10 with no separator.

### Links

```ts
export type RepoRef = { address: string; branch: string };
export function buildRepoLink(ref: RepoRef, link: LinkEntry): string | undefined;
```

- Path: `<address>/blob/<branch>/<path>`, plus `#L<line>` when the entry has a line.
- Commit: `<address>/commit/<id>`.
- Returns `undefined`, and the caller drops that one link, when the address is not absolute, the path is empty, starts with `/` or has a `..` segment, the line is outside 1 to 1,000,000, or the commit id is not 40 hex characters (criterion 7.5).

The address and branch are in the file, so `apps/viewer/src` holds no `https://` literal (12.11). The link text goes through `fillHoles` with its own `line`.

**Quoted line.** "Why nobody noticed" shows `noticed.sourceLink.lineText` as a Code_Block (criterion 5.7). There is no separate copy of the line. `noticed.emphasis`, when it appears in that text, is split out and drawn bold in the ember token.

### Committed targets

The values of criterion 7.9 are authored once in `story.json`. The mockup said line 190 for `validation.test.ts`. The repository has the coupon of -100 on line **194**, and criterion 7.9 settles it: use 194.

## Landing pieces added by this revision

| Piece | Source | Function or file |
| --- | --- | --- |
| Eyebrow and lede (2.12) | Fixed | `Landing.tsx` |
| Headline, two lines (2.1) | runs | `headline` |
| Fallback headline, "Open the full report:" and links (2.10) | Fixed | `FallbackHeadline.tsx` |
| Promise block: label, id, Criterion_Text, struck source line (3.5, 3.6) | runs | `PromiseBlock`, `promiseLabel`, `promiseLineParts` |
| "In plain words:" and "Removed:" lines (3.14) | story | `PromiseBlock`, `fillHoles` |
| "N tests" label and the story tail (3.15) | runs, story | `testsLabel`, `buildRepoLink` |
| Plate caption (3.16) | runs | `plateCaption` |
| Baseline and New marks, labels, legend (3.7 to 3.9) | runs | `MarksPanel` |
| Footer and the two demo links (3.10, 3.12) | runs, Fixed | `footer` |
| One input, two answers (5.1 to 5.3, 5.8 to 5.10) | story, runs | `WitnessBlock`, `witnessView`, `witnessCall` |
| Why nobody noticed (5.4 to 5.7) | runs, story | `claimingTests`, `whyNobodyNoticed`, `fillHoles` |
| Coverage heading, line, seal rows, caption (6.1 to 6.3, 6.8) | runs | `CoverageBlock`, `scoreView`, `sealRows` |
| Facts 1, 2, 3 (6.4, 6.5, 6.11, 6.12) | runs, story | `scoreView`, `lineFact`, `claimFact` |
| Built inside Kiro (6.6) | story | `BuiltInKiro`, `buildRepoLink` |
| Load your own run (6.9) | Fixed, runs | existing `DropZone` inside a titled block |
| "Every number…" line (6.7) | runs | `Landing.tsx` |
| Font licences (8.4) | the `LICENSE` files of the three `@fontsource` packages | not on the Landing: the text file `apps/viewer/public/font-licenses.txt`, copied by Vite to the site root and served at `/trick-or-test/font-licenses.txt` (twelfth message; the row read `Fixed`, `FontLicences.tsx`) |

Fact 1 draws "D of T, before and after." and its Fixed line only when the counts are equal. Otherwise it draws "D1 of T1 before. D2 of T2 after." and no line. A fact whose source is absent is omitted whole.

## Typography and colour

### Typography (Requirement 8)

**Package and files.** `@fontsource/ibm-plex-sans` 5.3.0 goes in `apps/viewer` `dependencies`. The registry shows it published on 2026-07-19, so the 14-day rule holds; task 10.1 re-checks at install time. `package-lock.json` changes only through `npm install` (requirement 10.10). Edits:

| File | Change |
| --- | --- |
| `src/fonts/fonts.ts` | two imports, `@fontsource/ibm-plex-sans/latin-400.css` and `.../latin-600.css` |
| `src/fonts/licences.ts` | export `ibmPlexSansLicence` from `@fontsource/ibm-plex-sans/LICENSE?raw` |
| `src/app/FontLicences.tsx` | the sentence of 8.4 as a `<p>` after the `<summary>` (no sentence exists today), a third `<h2>` "IBM Plex Sans", and the third licence text (see "Third licence markup") |
| `src/styles/tokens.css` | `--font-prose: "IBM Plex Sans", system-ui, sans-serif` on `:root` |
| `src/styles/screens.css`, `src/styles/layout.css` | the prose rules below |

`base.css` does not change. It holds `--font-display` and `--font-data` and the two literal stacks that `tokens.test.ts` 10.2 reads with `toContain`. The third property lives in `tokens.css`, so the three stacks sit in two files; requirement 8.2 does not fix the file, and `tokens.design.test.ts` reads only the names it lists. `FontLicences` and `DropZone` are used only by the Landing, so their rules need no further scoping than the shared `.button`.

**Where the prose face goes (all on the Landing).** Every rule is written under `.page[data-screen="landing"]`, never as a bare class, so no other screen changes its face. The existing single-class rules that set `font-family: var(--font-data)` stay untouched, because the scoped selectors out-rank them. The `.landing__intro` rule goes in `layout.css`, next to the other scoped header rules. The rest go in one block at the end of `screens.css`. No rule uses the `font` shorthand (`cross-cutting.test.tsx` 10.4 scans for it).

| Face | Elements (class names checked against the sources) |
| --- | --- |
| IBM Plex Sans 400 (`var(--font-prose)`) | `.landing__intro`, `.replay__line`, `.replay__story`, `.replay__caption`, `.replay__legend`, `.witness__opening`, `.witness__note`, `.witness__why-paragraph`, `.coverage__line`, `.coverage__caption`, `.coverage__fact-line`, `.built__opening`, `.built__description`, `.load-run__sentence`, `.load-run__privacy`, `.load-run__files`, `.drop-zone > p`, `.landing__provenance`, `.landing__end-row summary`, `.landing__end-row details > p` |
| IBM Plex Sans 600 | `.replay__main` (600 on every Step: Broken, Unnoticed and Caught; the owner decided this, and the colour rules of 12.5 are unchanged), `.built__entry a` (600 already set), `.file-picker .button` ("Choose files", new weight 600) |
| IBM Plex Sans, bold step | `.replay__line` on Caught keeps `font-weight: 700` as declared. The sealed `landing-promise-marks.e2e.ts` reads it as at least 700, and with faces 400 and 600 only, the browser draws it with the 600 face and adds no synthetic bold. No file for weight 700 is requested. |
| JetBrains Mono, as today | `.landing__eyebrow`, `.page__nav`, `.replay__toggle`, `.replay__promise-label`, `.replay__tests-label`, `.replay__new-label`, `.replay__group-label`, `.replay__source`, `.replay__code`, `.replay__criterion-id`, `.replay__plate-caption`, `.replay__under-label`, `.replay__under-sub`, `.replay__footer`, `.landing__fallback`, `.witness__label`, `.witness__subtitle`, `.witness__links`, `.witness__table`, `.witness__code`, `.coverage__row-label`, `.coverage__requirement`, `.coverage__code`, every Inline_Code inside a prose paragraph (the file names of `.load-run__files`), the licence texts |
| IM Fell English, as today | the `<h1>`, `.replay__heading`, `.replay__criterion-text`, `.witness__title`, `.witness__claim`, `.coverage__heading`, `.coverage__fact-heading`, `.built__title`, `.load-run__title`, the `<h2>` of Font licences |

`.witness__note` and `.coverage__caption` were mono and mist; only their face changes. `.drop-zone > p` covers the prompt and the "ignored" status line; the error view inside the zone keeps its face because it names files. A rule never sets a weight other than 400 or 600, except the one declared 700 above.

**Third licence markup.** (Superseded by the twelfth message: there is no licence markup on the Landing; see "Twelfth message: the font licences as a file". The paragraph records the group-2 decision.) `demo-links.test.tsx` 8.4 (sealed, group 1) counts exactly two `<pre>` inside the `<details>` that holds "Font licences". The third text is therefore a `<code className="font-licences__text">` with `display: block; white-space: pre; overflow-x: auto; margin: 1em 0` in `screens.css`, mono through `base.css` `code`. The two older texts stay `<pre>`. All three carry `data-licence="<family-slug>"`, which the new `font-licences.test.tsx` counts. `cross-cutting.test.tsx` 10.10 removes `pre` and `code` before it scans for long sentences, so a `<code>` licence text passes that scan, and any other element would not.

**Fallback (8.6).** The stack ends in `system-ui, sans-serif`. With the font blocked, the prose stays visible in the fallback face. `test/styles/prose-font.test.ts` reads the declaration; the browser test below blocks the files.

### Colour (Requirement 9)

Edits in group 2:

| Place | Change |
| --- | --- |
| `src/bestiary/creature.config.ts` `LIT_EYE_COLOR` | `COLOR_TOKENS.amber` to `COLOR_TOKENS.ember`. The `amber` entry of the table stays. |
| `src/styles/base.css` `a` | `color: var(--bone)` and `text-decoration-line: underline` |
| `src/styles/base.css` `a:hover` | drops `color`; adds `text-decoration-thickness: 2px` (a longhand, never the `text-decoration` shorthand) |
| `src/styles/base.css` `:focus-visible` | outline colour bone, width and offset unchanged |
| `src/styles/controls.css` `.drop-zone[data-dragging="true"]` | border bone |
| `src/styles/layout.css` `.seal[data-seal="unrecognised"]` and `src/screens/verdict/SealGrid.tsx` `COLOUR.unrecognised` | bone |
| `src/styles/screens.css` `.table-scroll th button:hover` | `color: var(--bone)` and `text-decoration: underline` (see below) |
| `src/screens/Hunt.tsx` doc comment | reworded, so it does not name the token |

`.hunt__blocked` keeps `var(--amber)`. A new test `test/styles/amber-only-lock-log.test.ts` reads the sources with comments stripped and checks that the TypeScript colour table keeps `amber`, that no other TypeScript line reads it, and that `var(--amber)` appears in `src/styles/` only inside rules whose selector starts with `.hunt__blocked`.

**Links (9.3 with 12.38 f).** The underline stays because the decoration is declared on the `<a>` itself, and a decorating box passes it to its in-flow children. This holds for an `inline-flex` link: the text is an anonymous flex item. Only an atomic inline descendant would stop the propagation, and none of these links has one. So `.replay__footer a`, `.page[data-screen="landing"] .page__nav a`, `.witness__links a` and `.built__entry a` keep `display: inline-flex; min-height: 44px` and need no inner element. The 3 px thickness of `.page__nav a[aria-current="page"]` out-ranks the hover rule and stays (`ScreenFrame.current-page.test.tsx` 15.11 reads that rule).

**`.button` links and `.creature-link`.** Nothing of theirs depends on the amber of `a`.

- `.button` sets `text-decoration: none` at (0,1,0), which beats `a { text-decoration-line }` at (0,0,1), so a link styled as a button is never underlined, at rest or on hover. The hover rule adds only a thickness, which has no effect without a line. `.button:hover` and `.button--primary:hover` already set `color`, so removing `color` from `a:hover` changes nothing for them.
- `.creature-link` sets no colour on itself. Its label is mist and its underline takes the colour of the `<a>`, which changes from amber to bone. On hover the underline gets thicker, which replaces the old amber-to-bone change. No rule is added or changed.

**Plain_View column headers (9.7).** The header buttons are already bone, so a bone hover would show no change. The hover rule therefore also underlines the label, the same cue as a link. No test reads this rule (`plain-nowrap.test.ts` and `layout-rules.test.ts` do not).

**Lit eyes (9.2).** `creature.closed-eye.test.ts` (l.14, l.62) and `creature.closed-eye.property.test.ts` (l.87) check that a closed-eye survivor holds no `#F2B544`. They still pass after the change but no longer guard the lit-eye colour. `amber-only-lock-log.test.ts` adds the guard by constant: the closed-eye survivor holds no `LIT_EYE_COLOR`, and each open-eye `eye` fill is `LIT_EYE_COLOR`, which is ember.

**Steering.** The amendment of `.kiro/steering/bestiary.md` is its own task and commit that changes only that file. It changes the `--amber` row to "Blocked attempts in the Lock_Log only" and keeps the row prefix `` | `--amber` | `#F2B544` | ``, which `tokens.test.ts` parses. The same commit updates the Type section: IBM Plex Sans for running prose on the Landing, weights 400 and 600, and "All three" in place of "Both" for the licences.

## Test retirement map

Group 1 deletes four files in one deletions-only commit (criterion 11.1). Group 2 deletes `font-licences.test.tsx` the same way (criterion 11.2). Rewritten tests are new files whose names start with the criterion id they guard (criterion 11.3).

| Deleted test | Disposition |
| --- | --- |
| `Landing.test.tsx` 3.1 pitch counts, 3.6 no digit in pitch | Gone. The pitch does not exist. The no-hard-coded-count rule stays guarded by the sealed `cross-cutting.test.tsx`. |
| 3.2 failed fetch, invalid content, slower than 5 s | `landing/error-views.test.tsx`, as `2.10 …` (no Replay, fallback headline, links, drop zone) |
| 3.2 drop zone usable when the Demo_Run fails; 3.4 drop zone shown | `landing/drop-zone.test.tsx`, as `6.9 …` |
| 3.3 files never leave the browser | `landing/privacy-statement.test.tsx`, as `6.9 …` |
| 2.1 two demo links | `landing/demo-links.test.tsx`, as `3.12 …` |
| 2.3, 2.4, 2.9 error names the file, both links stay | `error-views.test.tsx`, as `2.10 …` and `3.12 …` |
| 10.3 both font licences | `fonts/font-licences.test.tsx`, as `8.4 …` (three licences, counted by `[data-licence]`). The sealed `landing/demo-links.test.tsx` 8.4 (two `<pre>` in the details) stays unedited and keeps passing because the third text is a `<code>` (see "Third licence markup"). |
| `Landing.design.test.tsx` 13.6 h1 reads the title | Covered by the sealed `ScreenFrame.design.test.tsx`; the new h1 text by `landing/Replay.test.tsx` as `2.1 …` |
| 13.7 two demo links in `.landing__demos` | `demo-links.test.tsx`, as `3.12 …` (the class is kept) |
| 13.7 intro paragraph | Dropped. No criterion states it. |
| 13.7 order after the demo links | `landing/block-order.test.tsx`, as `6.10 …` |
| 13.8 picker button, input hidden, dragging; 3.5 picker is a tab stop | `landing/drop-zone.test.tsx`, as `6.9 …` and `10.4 …`. The tab-stop test locates the picker by role instead of counting stops from the top. |
| `screen-title.test.ts` Landing title | Gone. The title is criterion 2.1. |
| Verdict, Specimen, Hunt, Plain_View titles (13.6) | `screens/Verdict.title.test.ts`, `Specimen.title.test.ts`, `Hunt.title.test.ts`, `PlainView.title.test.ts`, as `bestiary-viewer 13.6 …` |
| `creature-sizes.test.tsx` per-screen sizes for verdict, hunt, specimen, plain view; 13.23 verdict places; 13.18 table | `ui/creature-sizes-table.test.ts`, as `bestiary-viewer 13.18 …` and `bestiary-viewer 13.23 …` |
| same, landing case | `landing/Replay.test.tsx`, as `3.1 the plate is one svg at the specimenPlate size on every Step` |
| `font-licences.test.tsx` no remote URL, no `public/fonts` | rewritten as `8.5 …` in the new `fonts/font-licences.test.tsx` |

Every other committed test stays sealed (criterion 11.4). `npm run check` passes after each deletion commit (criterion 11.5).

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Closed-eye survivor keeps the topology

For any species and seed, the element-kind sequence outside the eyes and the count of body curves of the Closed-eye survivor equal those of the open-eyed survivor.

**Validates: Requirements 4.4**

### Property 2: Closed-eye output is deterministic

For any species, seed and mutant, two calls with the Closed-eye option and identical arguments return byte-identical strings.

**Validates: Requirements 4.3**

### Property 3: An absent option changes nothing

For any species, seed, state and mutant, a call with no option, with `{}` or with `{ closedEyeSurvivor: false }` returns the same string; and for any state other than survivor, `{ closedEyeSurvivor: true }` returns that same string.

**Validates: Requirements 4.1, 4.5**

### Property 4: Closed-eye and open-eyed survivors differ

For any species and seed, the Closed-eye survivor string differs from the open-eyed survivor string, and the Closed-eye string contains no lit-eye colour.

**Validates: Requirements 4.2, 4.6**

### Property 5: Baseline grouping is a partition

For any list of baseline tests, `groupBaselineTests` returns groups whose marks number exactly the input length, hold each test once, keep the input order inside a group, and order groups by first appearance of their file.

**Validates: Requirements 3.7**

### Property 6: The promise-line diff round-trips

For any strings `original` and `replacement` placed in a line, the parts that are not `added` join to the original line and the parts that are not `removed` join to the replaced line.

**Validates: Requirements 3.5, 3.6**

### Property 7: Step text pluralises over every count

For any non-negative `N`, `M` and `K`, the singular form of a Step text is used if and only if its count is 1, the Caught heading follows the first matching rule of criterion 3.3, and every printed number is one of `N`, `M`, `K`, `A`, `B`.

**Validates: Requirements 2.1, 3.2, 3.3, 3.4, 3.9**

### Property 8: A ghost is never the Star

For any pair of Verdict_Files, `selectStar` never returns a mutant that is a ghost in either file, and returns `ok: false` when zero or more than one mutant qualifies.

**Validates: Requirements 1.1, 1.2**

### Property 9: Witness rows follow the expected value

For any two JSON objects as expected and mutated values, `witnessView` returns one row per key of the expected value in its key order, no row for a key found only in the mutated value, and `differs` on a row if and only if the two values are not deeply equal.

**Validates: Requirements 5.2, 5.10**

### Property 10: Holes leave no marker

For any template and values, `fillHoles` returns `undefined` or a string with no `{{`, and returns `undefined` whenever a hole has no value.

**Validates: Requirements 7.4**

### Property 11: Only safe links are built

For any address, branch, path, line and commit id, `buildRepoLink` returns `undefined` if the address is not absolute, the path is empty, absolute or has a `..` segment, the line is out of range, or the commit id is not 40 hex characters, and otherwise returns the fixed `blob` or `commit` shape.

**Validates: Requirements 7.5**

### Property 12: The score branch is exclusive

For any two `strykerCounts`, the heading starts with "Same score. " and fact 1 reads "D of T, before and after." if and only if `detected`, `undetected` and `total` are all equal; otherwise the heading starts with "The score moved. ".

**Validates: Requirements 6.2, 6.5**

### Property 13: The count phrase follows the files of the New tests

For any Baseline tests of `before` and `after`, with M New tests in F files, `newTestsPhrase` ends with "in a new file." if and only if M is at least 1, F is 1 and no Baseline test of `before` belongs to that file; the number it prints is M; and "test" is singular if and only if M is 1.

**Validates: Requirements 6.1**

### Property 14: The promise line keeps the shared run and adds or removes nothing that the other string already holds

For any strings `original` and `replacement` placed in a line, the parts returned by `promiseLineParts` satisfy the round trip of Property 6; for any `original` that holds `replacement` as one piece (as a substring), no part is `added`; and for any `replacement` that holds `original` as one piece (as a substring), no part is `removed`.

**Validates: Requirements 3.5, 3.6**

Reflection: Properties 2 and 3 are kept apart because one guards the new branch and the other guards the old call sites. Properties 1 and 4 each catch a different faulty generator. Properties 6 and 9 are not inverses of each other and cover different functions. Property 14 repeats the round trip of Property 6 for `promiseLineParts`, because that function, not `diffReplacement`, is what the screen uses; its second and third clauses are the part Property 6 cannot state.

## Composition

Requirement 12 states sizes, columns and breakpoints for the Landing_Screen only. For each block: the selector, the CSS method, the breakpoints, the wrappers or attributes added, and the committed test that constrains the choice. Breakpoints are the Glossary's: Wide `(min-width: 1024px)`, Narrow `(max-width: 767px)`, and the named in-between `(min-width: 768px)` where a criterion states 768 px. Every rule is plain flexbox, grid or `@media`, the same techniques `layout.css` and `screens.css` use today; no `@container` query is added.

Rules that every block below follows, each read from a committed test: (1) a criterion is met with what is drawn, never by changing data that a committed test pins, so `landing-marks.ts`, `landing-text.ts` strings and `MarkGroup` keep their shape; (2) `.replay__left` keeps exactly the children `replay__text`, `replay__promise`, `replay__marks-panel` and `.replay__stage` exactly `replay__creature`, `replay__left` (`landing-replay-layout.e2e.ts`, committed); (3) `.load-run` keeps its five flat children (`drop-zone.test.tsx`); (4) tokens keep their values (`tokens.design.test.ts` pins `--page-pad` 1.5rem and `--section-gap` 2.5rem, `layout-rules.test.ts` 13.4 reads `--page-pad` as 24 px), so Landing-only values are scoped rules under `.page[data-screen="landing"]`; (5) every `font-size` is a `px`, `rem` or `clamp(<px>, <vw>, <px>)` of at least 14 px (`layout-rules.test.ts` 10.4 throws on any other unit); (6) every new class name in a `className` needs a rule with declarations (`class-rules.test.ts`); (7) a sentence stays one text in one element, and a text that `CriterionText` draws keeps its unstyled inner `span`s.

### Header (12.1, 12.2)

- Selector: `.page[data-screen="landing"] .page__header`, so every other screen keeps its flex row.
- Method: `display: grid`, `grid-template-columns: auto 1fr`, `grid-template-areas: "mark nav" "title title" "eyebrow eyebrow" "lede lede"`; Narrow keeps the same grid, and `.page__nav` keeps `flex-wrap: wrap`.
- Wrappers: none. `grid-area` goes on the five existing classes (`page__mark`, `page__title`, `page__nav`, `landing__eyebrow`, `landing__intro`).
- Constraining tests: `ScreenFrame.design.test.tsx` (`header.children` order by class name), `demo-links.test.tsx` (`compareDocumentPosition` for eyebrow/h1/lede and for `.page__header`). Grid areas change paint order only, never DOM order, so both stay green.

### Replay panel, bands, columns, plate, first screen (12.3 to 12.15, 12.19, 12.20)

- Selector: `.replay` (Panel look, 4 px radius); its three existing children `.replay__controls`, `.replay__stage`, `.replay__footer` stay the three Bands. No wrapper is added at this level.
- Controls band (12.4–12.6): `.replay__controls` stays `flex; flex-wrap: wrap`, adds `justify-content: space-between; align-items: center` from 768 px. The shown toggle extends `.replay__toggle[aria-pressed="true"]` with `background: var(--bone); color: var(--ink); font-weight: 700`; the other toggles get `background: transparent; border-color: var(--rule); color: var(--bone-dim)`. Narrow: toggles `flex: 1 1 0` each, main button `width: 100%`.
- Main button (12.5): Caught uses class `button button--secondary replay__main`; Broken/Unnoticed keep `button button--primary replay__main`. `.replay__main` adds `min-height: 48px; min-width: 240px`.
- Body columns (12.7–12.9): `.replay__stage` becomes `grid; grid-template-columns: minmax(0, 1fr)` (Narrow, one column, DOM order of 3.11) and `@media (min-width: 1024px) { grid-template-columns: minmax(0, 1fr) 400px }` (Wide). `.replay__creature { order: 2; border-left: 1px solid var(--rule) }`; the wrapper `<div className="replay__left">` (built by task 7.6) holds `.replay__text`, `.replay__promise`, `.replay__marks-panel` (`order: 1`), carries the left-column padding, and is itself the flex-wrap container with `gap: 20px 28px` wide and `16px 28px` below 1024 px. `landing-replay-layout.e2e.ts` pins its three children and that `row-gap`, so no later task adds a wrapper or changes the gap inside it. `order` changes paint order only.
- Plate (12.10, 12.12): one new wrapper `<div className="replay__plate-inner">` around the `<Creature>` svg only, inside the existing `<figure className="replay__plate">`; scaled by CSS (`max-width: 320px` wide, `max-width: 200px` narrow). No per-step class or inline style, so the box is identical across Steps.
- Status row (12.11): `.replay__under` becomes `flex; align-items: center; gap: 10px`; the Seal is wrapped in `<span className="replay__under-seal">` scaled to 28 px by CSS; `min-height: 48px` reserved.
- Constraining tests: `block-order.test.tsx` and `Replay.test.tsx` (descendant selectors into the stage, unaffected by the one added wrapper level), `Replay.design.test.tsx` (no colour literal, no inline style), `creature-sizes-table.test.ts` (`CREATURE_SIZES` unchanged), `layout-rules.test.ts` (no creature-adjacent selector above 320 px). 12.13/12.14 (first-screen fit) need no new class; they are checked only by the new e2e files.

### Step heading and line, promise, marks (12.15 to 12.20)

A sentence is one text in one element and is styled as a whole (Sentence rule of Requirement 12). The committed tests find sentences with `getByText`, which matches the own text nodes of one element, so a span inside a sentence would hide it. `cross-cutting.test.tsx` 10.10 counts words per nearest block (`p`, `li`, `h2`, ...), so a span inside a block does not split its sentence.

- Heading (12.15): `stepHeadingParts(step, n, entry)` in `landing-text.ts` returns `{ plain, emphasis? }`; only Unnoticed sets `emphasis` ("Nobody noticed."). The `<h2 className="replay__heading">` renders `plain` and then `<span className="replay__heading-emphasis">` (ember). The two parts join to the string of `stepHeading`. `Replay.test.tsx` reads the heading and the live region with `textContent`, which the span does not change.
- Line (12.15): no span and no helper. `stepLine` returns a plain string in `<p className="replay__line">`. Caught is styled by the attribute already on the Replay root: `.replay[data-step="caught"] .replay__line { color: var(--verdigris); font-weight: 700 }`. `Replay.test.tsx` (`getByText("Promises guarded 1 → 2.")`) needs the sentence in one element.
- Promise (12.16): `<p className="replay__criterion-text"><span className="replay__criterion-id">{id}</span>{" "}<CriterionText text={...} /></p>`. The id is alone in its span (`Replay.test.tsx` line 143 `getByText("7.4")` matches it). `CriterionText` is shared with other screens and wraps each plain part in an unstyled `span`, so the Criterion_Text is not the own text of the paragraph; the paragraph's font, size and colour apply to it and no rule targets those spans (`getByText("The discount never makes the total negative.")` at line 145 matches the inner span). "In plain words:" and "Removed:" stay two `<p className="replay__story">`, with no span on "Removed:". The source line and its label go in one new box `<div className="replay__codebox">` (ink background, 1 px rule border, 4 px radius, padding 10 px 12 px 12 px) that holds the existing `p.replay__source` and `pre.replay__code`; `pre.replay__code` gets `white-space: pre-wrap; overflow-wrap: anywhere`. The `pre` keeps its `span`, `del` and `ins` children as they are (`Replay.test.tsx` 3.5 lists them).
- Marks (12.17, 12.18): `MarksPanel` draws each mark in `viewBox="0 0 16 16"` at 16 × 16 (diamond `M8 2 L14 8 L8 14 L2 8 Z`, square `x=2 y=2 width=12 height=12`, ring `r=7.5`, cross `M5 5 L11 11 M11 5 L5 11`), so the shape is 12 px inside the 16 px cell. The `data-kind`, `data-filled`, `data-ringed`, `data-crossed` and `aria-label` attributes stay (`Replay.test.tsx` 3.7 to 3.9). Colours by rule: Broken outline `var(--mist)`; filled `var(--verdigris)`; `[data-crossed="true"]` fill and stroke `var(--ember)`, cross `var(--ink)`; ring `var(--bone)`.
- New-tests label and legend (12.19, 12.20): `newTestsLabel` is one `<p className="replay__new-label">` and the legend one `<p className="replay__legend">`, each a whole text at 14 px with no child element. 12.19 changes what is drawn, not the data: `newTestGroups`, `newTestsLabel`, `MarkGroup` and `landing-marks.ts` stay as they are, because `marks.test.ts` line 53 (`labels` equal `["b"]`), `text.test.ts` line 59 and `Replay.test.tsx` line 227 read the group label (`newTestsLabel` builds the whole file name from it). `Groups` in `MarksPanel.tsx` takes a boolean prop `showLabels`; the baseline `Groups` always gets `true`; the New-tests `Groups` gets `added.length > 1`, so exactly one group of New tests is drawn without its `<p className="replay__group-label">`, and several groups keep their labels. `Replay.test.tsx` line 203 (`.replay__group-label` equal `["a","b"]`) holds because the baseline labels stay. The new test reads the sentence with `textContent`. `.replay__caption` has `min-height: 46px`; it is drawn on Broken and Unnoticed only (empty on Caught, where `marksCaption` is `""` and the paragraph is not drawn), so the legend does not move between those two Steps.
- Heading span (12.15): `.replay__heading-emphasis` is the only child of `h2.replay__heading`; `stepHeadingParts` returns `plain` with its trailing space, so `plain + emphasis` equals `stepHeading` and `textContent` of the heading, the live region and `getByRole("heading", { name })` are unchanged (the `heading()` helper of `Replay.test.tsx`, `story-prop.test.tsx` 7.6).
- Other constraining tests: `step-text.test.ts` and `step-text.property.test.ts` (strings only; `stepHeadingParts` is an added export), `Replay.design.test.tsx` (no inline style, no colour literal in a `.replay__` rule).

### Footer band (12.21)

- `.replay__footer`: `@media (min-width: 768px) { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center }`; Narrow keeps `display: grid`. No wrapper. `Replay.test.tsx` reads its text and link order, which `display` does not change.

### One input, two answers (12.22 to 12.25)

- Selector: `.witness`. `h2.witness__title` and the opening line `<p className="witness__opening">` become direct children of `<section className="witness" aria-label="One input, two answers">`, drawn only when the witness exists, above one new wrapper `<div className="witness__columns">` holding `.witness__input` (the label and the call; left, `flex: 0 1 380px`; drawn only with a witness) and one new wrapper `<div className="witness__right">` (right, `flex: 1 1 420px`) that holds the table or the two answers and the note (only with a witness) and then `.witness__why` (always). DOM order stays heading, opening, label, call, table, note, why, which `WitnessBlock.test.tsx` needs for `container.querySelector("pre code")` (the first `pre code` must be the call) and for 5.8 and 7.6. `block-order.test.tsx` finds the section by its `aria-label`, which stays.
- Method: `.witness__columns { display: flex; flex-wrap: wrap; gap: 24px }` Wide, `flex-direction: column` below 1024 px.
- Table (12.23): drops `.witness__differs`'s `width: 2rem` (auto-layout shrinks it to content). `<td><code>{row.bug}</code></td>` gains `data-differs={row.differs}`; `.witness__table td[data-differs="true"] code { color: var(--ember); font-weight: 700 }`.
- Opening line (12.24): one `<p className="witness__opening">` (renamed from `witness__story`, which three different sentences share today, so they can have three sizes) holding the string `fillHoles` returns. No span, and `landing-story.ts` is not touched for it. The line is styled as a whole (18 px, 16 px narrow, bone-dim); its numbers take the font and colour of the paragraph.
- Why nobody noticed (12.25): the claim sentences are `<p className="witness__claim">` and the first and second paragraphs `<p className="witness__why-paragraph">`, each with no child element, so the "-100" of the second paragraph has no style of its own. Only the emphasised substring of the quoted line is a span, because that line is code.
- Constraining tests: `WitnessBlock.test.tsx` finds the opening line, the claim sentences and the paragraphs with `getByText`, which needs each sentence in one element. Its other selectors (`pre code`, `.witness__why pre`, `.witness__table`, `.witness__answer`, `tr.lastElementChild?.textContent`) are descendant- or text-based and do not name a parent of `.witness__table`, `.witness__note` or `.witness__title`.

### Same score rows and the three facts (12.26 to 12.28)

- Selector: `.coverage__row` becomes `flex; gap: 1rem` Wide (label column 80 px beside `.coverage__groups`), `flex-direction: column` Narrow.
- Panel (12.26): one new `<div className="coverage__panel">` around the two `SealRow`s and the caption. The heading and line stay direct children of the section. `CoverageBlock.test.tsx` reads everything by descendant class, so the wrapper is safe.
- Seals: `.coverage__seal svg { width: 20px; height: 20px }`, CSS scaling only. Each `li.coverage__seal` also holds `span.coverage__criterion`, a 14 px id that would make every cell about 28 px wide and break 12.27 (20 px Seals, 3 px apart, one line at 1280). The span and its text stay in the DOM (assistive technology reads "<id> <status>"); a rule gives `.coverage__criterion` the clip pattern of `.visually-hidden`. Requirement 12.27 needs a sentence that says so (see the report).
- Facts: `.coverage__facts` becomes `grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 32px` Wide, one column Narrow; `.coverage__fact` gains `border-top: 1px solid var(--rule); padding-top/bottom: 14px`.
- Constraining test: `CoverageBlock.test.tsx` (`.coverage__row`, `.coverage__group`, `.coverage__fact-heading`, `.coverage__fact-line` are descendant- and index-based, unaffected by `display` or border additions).

### Built inside Kiro, Load your own run, end of page (12.29 to 12.32)

- `.built__entries`: `@media (min-width: 768px) { grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 24px }`; `.built__entry` gains a top rule and 14 px padding. No wrapper. `BuiltInKiro.tsx` already draws link and description as siblings and needs no edit; it adds no `li` (the test counts `listitem` roles).
- Entry DOM (12.29): `<li className="built__entry"><a>{linkText}</a><p className="built__description">{description}</p></li>`. The link holds only its link text and the description is its sibling, outside the link. CSS gives `.built__entry a` weight 600 and `.built__description` 14 px bone-dim. `BuiltInKiro.test.tsx` fixes this DOM: the `textContent` of every link equals its link text, and `getByText` finds each description as one element.
- `.load-run` (12.30): stays five flat children, in this order: `.load-run__title`, `.load-run__sentence`, `.drop-zone`, `.load-run__privacy`, `.load-run__files`. A flex row cannot put the first two in a left column and the last three in a right column, so the earlier flex approximation is replaced by grid placement. From 768 px: `display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.1fr); column-gap: 48px; row-gap: 20px`. Left: `.load-run__title { grid-column: 1; grid-row: 1; align-self: end }` and `.load-run__sentence { grid-column: 1; grid-row: 2; align-self: start }`. Right: `.drop-zone { grid-column: 2; grid-row: 1 / span 2 }`, `.load-run__privacy { grid-column: 2; grid-row: 3 }`, `.load-run__files { grid-column: 2; grid-row: 4 }`. The left pair is centred against the drop zone, not against the whole right column. Below 768 px: one column, `gap: 20px`, every `grid-column` and `grid-row` set to `auto`. DOM order is untouched, so `drop-zone.test.tsx` (`kids[0]` H2, `kids[2]` the zone, last child the file names) holds.
- Provenance (12.31): one wrapper `<div className="landing__end-row">` around the provenance `<p>`, drawn only with the line; `flex; flex-direction: column; border-top: 1px solid var(--rule); padding-top: 18px`, 14 px, mist. (Edited by the twelfth message: the wrapper also held the `<FontLicences/>` call, was always drawn, and was a wrapping row with `justify-content: space-between` Wide.)
- Section spacing (12.32): `.page__main` keeps its grid `gap: var(--section-gap)` (40 px) so the fallback, error and notice states keep their spacing; a `gap: 0` override would collapse them. Each of `.witness`, `.coverage`, `.built`, `.load-run` gets the difference as `margin-top`: 56 px Wide, 32 px Narrow (40 + 56 = 96, 40 + 32 = 72). `.landing__end-row` gets 8 px Wide and 0 Narrow (40 + 8 = 48, 40 + 0 = 40, as 12.31 states). The bottom space is `padding-bottom: 96px` Wide and `56px` Narrow on `.page[data-screen="landing"] .page__main`. All rules are scoped under `.page[data-screen="landing"]`; heading sizes use `clamp(30px, 3.4vw, 44px)`.
- Constraining tests: `BuiltInKiro.test.tsx` (class- and role-based), `drop-zone.test.tsx` (direct `block.children` at indices 0, 1, 2 and the last — this is why `.load-run` keeps five flat children), `block-order.test.tsx` and `demo-links.test.tsx` (`screen.getByText`/`.closest("details")`, unaffected by the one new `landing__end-row` wrapper), `tokens.design.test.ts` and `layout-rules.test.ts` 13.4 (`--section-gap`, `--page-pad` and the unscoped `.page` rules are not touched), `cross-cutting.test.tsx` 3.6 (the wrapper adds no digit to `Landing.tsx`) and 10.4 (no `font-size` under 14 px).

### Page heights and 12.33 to 12.36

12.33 to 12.35 are outcomes of the sizes above, checked only by the e2e files below. 12.36 is satisfied throughout: every change is a style rule, a class, an attribute, or at most one layout wrapper per block, with no reordering or deletion of an existing node, no edit to `CREATURE_SIZES`, and no new `transition` or `animation`.

`CREATURE_SIZES` is fixed by `test/ui/creature-sizes-table.test.ts`; this design adds no key and changes no value, so every resize (the 200 px narrow plate, the 28 px status Seal, the 20 px coverage Seals) scales the existing svg by CSS.

### Promise and marks side by side (12.8)

Width available to the promise and marks row: viewport − 96 (page padding) − 400 (right column, rule included by `box-sizing: border-box`) − 48 (`.replay__left` padding). That is 721 px at 1265 px and 736 px at 1280 px. The row needs 400 + 280 + 28 = 708 px, so it fits at both. No wrapper is added: `.replay__left` is already the flex-wrap container (task 7.6) with `column-gap: 28px`, and `.replay__promise { flex: 1.6 1 400px }` and `.replay__marks-panel { flex: 1 1 280px }` (both `min-width: 0` already) wrap once the row no longer fits. The stacked gap of 24 px conflicts with the committed `row-gap` of 20 px (12.7 e2e line 279) and 16 px below 1024 px (12.9). The stacked gap is made up with `.replay__promise { margin-bottom: 4px }` (8 px below 1024 px): 20 + 4 and 16 + 8 give 24 when stacked, and the promise-to-text distance the e2e pins (20 and 16) is unchanged. Side by side, the margin only adds at most 4 or 8 px to the row's height.

### Seal drawings (12.37)

- Scope: only the `switch` in `SealDrawing`, in `apps/viewer/src/screens/verdict/SealGrid.tsx`. `Kind`, the `COLOUR` table, `className="seal__drawing"`, `viewBox`, `width` and `height` (`CREATURE_SIZES.sealDrawing`), `aria-hidden`, `focusable` and every `data-seal` value stay. Colours come from `COLOUR` only, because `no-raw-colour.test.ts` scans the source for literal colours. `unrecognised` keeps the diamond path with stroke 3 of today, its colour comes from the `COLOUR` table, 12.37 does not fix that colour, and criterion 9.6 (task 11.1 in group 2) changes it from amber to bone. The Verdict draws the same new Seals, which is intended.
- Shapes in the `0 0 64 64` box, all centred at (32, 32):
  - `closed`: one `circle`, r 27, filled, no stroke.
  - `cracked`: one `circle`, r 27, stroke 5, no fill, and one `path` through (35.6, 5), (24.8, 24.8), (39.2, 35.6), (26.6, 59), stroke 5, round caps and joins.
  - `skipped`: one `circle`, r 27, stroke 5, no fill, and one `path` from (18, 32) to (46, 32), stroke 6, round caps.
  - `empty`: one `circle`, r 27, stroke 5, no fill, `strokeDasharray="9 6.42"` (11 × 15.42 = 169.6 = 2π × 27).
  - `unrecognised`: the diamond `path` of today, stroke 3.
  No `fillOpacity`, gradient or filter remains.
- Distinctness without colour: a new unit test (`test/ui/seal-drawing.test.tsx`) renders the five kinds, replaces every `var(--…)` with one placeholder, and expects the five markups to be pairwise different. By construction they differ in element list or attributes: filled disc (fill, no stroke), circle plus 3-segment path, circle plus 2-point path, dashed circle, diamond path.
- Committed tests that read a Seal (`SealGrid*.test.tsx`, `criterion-text.test.tsx`, `Verdict*.test.tsx`, `CoverageBlock.test.tsx`, `creature-sizes-table.test.ts`, `layout-rules.test.ts` 13.18, `no-raw-colour.test.ts`, `screenshots.e2e.ts`) read `data-seal`, `data-criterion`, class `seal__drawing`, width and height 64 and colour literals only, never a shape, so 12.37 has no entry under "Blocked by a committed test".

## Finish

Nine style-only fixes in `screens.css` and `layout.css`. No component, token, animation or raw colour changes, and every `font-size` stays at 14 px or more. Test locations are file and line where the test starts, in `apps/viewer/e2e` unless a path is given.

- **a. Facts.** `.coverage__fact { align-content: start }` stops the grid rows from stretching (its 8 px gap stays). In `layout.css`, the rule `.page[data-screen="landing"] .coverage__facts` gets `margin-top: 18px` (10 px row gap plus 18 = 28 px under the Seals panel). `.coverage__code { padding: 0; border: 0; background: transparent; overflow: visible; white-space: pre-wrap; overflow-wrap: anywhere }`. Constrained by `landing-coverage-layout` 12.28 (l.194: padding 14/14, heading 24 px, code 14 px, gap 32) and 12.26 (l.59), and `landing-end-layout` 12.32 (l.205: block gaps and the 28 px under the line, none reads the facts distance).
- **b. Table.** `.witness__table thead th:first-child { text-align: left }`; `.witness__table th:first-child, .witness__table th[scope="row"] { padding-left: 0 }`; `th, td, code { white-space: nowrap }`. Under 768 px: cell side padding 4 px and `.witness__panel { padding: 20px 14px; overflow-x: auto }`. The widest row (`discountCents`, 13 characters at 8.4 px) then fits in 313 px. Constrained by `landing-witness-layout` 12.23 (l.116: first cell left, other two right, the sign cell touches the value) and 12.22 (l.44: panel padding `20px 22px`, checked only at 1280).
- **c. Promise and marks.** `.replay__promise-label { margin: 0; line-height: 1.4 }` (the default paragraph margin of 14 px is the 16 px offset; the marks label already uses 1.4). `.replay__codebox { margin: 10px 0 }`. Constrained by `landing-promise-marks` 12.8 (l.63: tops within 1 px side by side, 24 px stacked) and 12.16 (l.141: codebox padding 10/12/12/12, label 14 px mist).
- **d. Step line.** `.replay .replay__line { margin-top: 8px }`. The zone keeps `min-height: 96px`. Worst case is a two-line 28 px heading, 8 px and one 17 px line, which is 90 px. Constrained by `landing-replay-layout` 12.7 (l.255: `min-height` 96, 22 px above, 20 px to the promise) and `landing-promise-marks` 12.15 (l.93).
- **e. Caption.** `.replay__plate-caption { color: var(--bone) }`. Constrained by `landing-replay-layout` 12.10 (l.336), which checks size, alignment and font only.
- **f. Targets.** `.replay__footer a { display: inline-flex; align-items: center; min-height: 44px }` and `.replay__footer p:last-child { display: flex; flex-wrap: wrap; align-items: center; gap: 0 12px }`. In `layout.css`: `.page[data-screen="landing"] .page__nav a { display: inline-flex; align-items: center; min-height: 44px }`. Constrained by `landing-replay-layout` 12.21 (l.485: padding 6/24, one row, stacked below 768 px), 12.14 (l.473: Replay at most 760 px) and `landing-header` 12.1 (l.58: row at least 64 px, mark and nav centred within 2 px).
- **g. Why-nobody-noticed links.** `.witness__links a { font-size: var(--text-small); letter-spacing: -0.01em }`. The three links are set in text of 14 px (`font-size`) and share one row at 1280 px. The 20 px gap of 12.25 is unchanged. The letter spacing of -0.01em on `.witness__links a` is approved because 14 px alone does not fit: the three texts have 89 characters, which gives about 787.6 px with both gaps against 780 px available, and the letter spacing brings it to 775 px. The 44 px height stays. Constrained by `landing-witness-layout` 12.25 (l.192).
- **h. Header top.** In `layout.css`, `.page[data-screen="landing"] { padding-top: 0 }`. The base `.page` is `2rem` (32 px) and stays. Plate bottom at 1280x800 is about 762 px, so at least 24 px above 800. Constrained by `test/styles/layout-rules.test.ts` "13.4 the page frame" (l.49, reads only the unscoped `.page`), `landing-header` 12.1 and 12.2 (l.58 and l.112, measured from the header box) and `landing-replay-layout` 12.13 (l.445).
- **i. Toggles.** Under 768 px, `.replay .replay__toggle { line-height: 1.2; align-self: stretch }`. Two lines of 14 px text then fit inside the 44 px minimum, so all three are 44 px. Constrained by `landing-replay-layout` 12.6 (l.226) and 12.4 (l.119: size 14 px, height at least 44 px).
- **Together.** Adding a to f raises the Replay and the page by about 50 px at 1280 and by more at 375 (the footer links wrap); h lowers both by 32 px. 12.14 (760 px), 12.33 (4000 and 6800 px) and 12.13 are re-run after the change, as the figures are estimates. `test/styles/layout.test.ts` "11.2 no width declaration inside the narrow media rule" (l.88) and `layout-rules.test.ts` "10.4 no font size is below 14 px" (l.122) stay green: no width above 360 px and no font size under 14 px is added.

## Criterion-to-e2e-test map

Browser (`apps/viewer/e2e/*.e2e.ts`, Playwright/Chromium, headless, no scrollbar). A headless Chromium viewport has no scrollbar gutter, so a nominal 1280px-wide window with a scrollbar in a real browser loses roughly 15 px of layout width to the scrollbar; this is why 12.8 names 1265 px as its own check point (1280 - 15 ≈ 1265), and the e2e tests below check 12.8 at *both* 1265 px (standing in for a real, scrollbar-bearing 1280px window) and 1280 px (the headless-Chromium case, where no scrollbar exists so the full 1280 px is available and the side-by-side case holds with even more headroom per the arithmetic above).

New files, one per task, never editing a file an earlier task created:

| File | Checks |
| --- | --- |
| `e2e/landing-header.e2e.ts` | (a) header and page padding |
| `e2e/landing-replay-layout.e2e.ts` | (b) Replay panel/bands/columns/plate, first-screen fit |
| `e2e/landing-promise-marks.e2e.ts` | (c) Step heading, promise, marks, including 12.8 at 1265 and 1280 px |
| `e2e/landing-witness-layout.e2e.ts` | (d) One input, two answers |
| `e2e/landing-coverage-layout.e2e.ts` | (e) coverage rows and the three facts |
| `e2e/landing-end-layout.e2e.ts` | (f) Built inside Kiro, Load your own run, end of page, the two page heights |

| Criterion | Test (file · name) |
| --- | --- |
| 12.1 | `landing-header.e2e.ts` · "12.1 the header row shows the mark and the nav on one row at the stated heights" |
| 12.2 | `landing-header.e2e.ts` · "12.2 the eyebrow, h1 and lede stack under the header row in order with the stated gaps" |
| 12.3 | `landing-replay-layout.e2e.ts` · "12.3 the Replay panel has three bands separated by rules" |
| 12.4 | `landing-replay-layout.e2e.ts` · "12.4 the controls band shows toggles left and the main button right from 768px" |
| 12.5 | `landing-replay-layout.e2e.ts` · "12.5 the main button look per Step and no ember control" |
| 12.6 | `landing-replay-layout.e2e.ts` · "12.6 narrow: toggles share one row, the main button is full width below them" |
| 12.7 | `landing-replay-layout.e2e.ts` · "12.7 wide: two columns, right column 400px with a left rule" |
| 12.8 | `landing-promise-marks.e2e.ts` · "12.8 the promise and the marks panel are side by side at 1265px and at 1280px" |
| 12.9 | `landing-replay-layout.e2e.ts` · "12.9 narrower than 1024px: one column in the 3.11 order" |
| 12.10 | `landing-replay-layout.e2e.ts` · "12.10 the plate is a double frame sized 320px wide and at most 200px narrow" |
| 12.11 | `landing-replay-layout.e2e.ts` · "12.11 the status row shows a 28px seal and two lines with a 48px reserved zone" |
| 12.12 | `landing-replay-layout.e2e.ts` · "12.12 the plate frame has the same box on the three Steps" |
| 12.13 | `landing-replay-layout.e2e.ts` · "12.13 at 1280x800 the controls, heading/line and plate are above the fold" |
| 12.14 | `landing-replay-layout.e2e.ts` · "12.14 the Replay is at most 760px tall at 1280px on each Step" |
| 12.15 | `landing-promise-marks.e2e.ts` · "12.15 the heading colours Nobody noticed. only, and the Caught line is one verdigris bold text under data-step caught" |
| 12.16 | `landing-promise-marks.e2e.ts` · "12.16 the id is alone in its element, the Criterion_Text has the font, size and colour of its paragraph, the source box holds the label and the wrapping line, and Removed: is one text in one element" |
| 12.17 | `landing-promise-marks.e2e.ts` · "12.17 marks are 12px in a 16px cell and groups flow with the stated gaps" |
| 12.18 | `landing-promise-marks.e2e.ts` · "12.18 marks are coloured per Step and New tests per killingTests" |
| 12.19 | `landing-promise-marks.e2e.ts` · "12.19 a single New-test file shows the file name once, in one element, with no group label"; component test `test/screens/landing/marks-single-file.test.tsx` · "12.19 one file of New tests: the file name is in the new-tests label and the group has no label", "12.19 several files of New tests: each group has its label", "12.19 the baseline groups keep their labels in both cases" |
| 12.20 | `landing-promise-marks.e2e.ts` · "12.20 the new-tests label and the legend are one 14px text each with no child element, and the caption zone reserves the tallest Step's height" |
| 12.21 | `landing-replay-layout.e2e.ts` · "12.21 the footer band is one row from 768px and stacks narrower" |
| 12.22 | `landing-witness-layout.e2e.ts` · "12.22 One input two answers starts with its heading then two columns wide, stacks narrower" |
| 12.23 | `landing-witness-layout.e2e.ts` · "12.23 the table right-aligns values and the fourth column is as narrow as its content" |
| 12.24 | `landing-witness-layout.e2e.ts` · "12.24 the opening line is one text in one element at the stated size, and its numbers have no element, font or colour of their own" |
| 12.25 | `landing-witness-layout.e2e.ts` · "12.25 Why nobody noticed sizes, the quoted-line box, and two paragraphs of one text each" |
| 12.26 | `landing-coverage-layout.e2e.ts` · "12.26 the Before/After rows show a label column beside the groups" |
| 12.27 | `landing-coverage-layout.e2e.ts` · "12.27 Seals are 20px with the stated gaps and no group splits" |
| 12.28 | `landing-coverage-layout.e2e.ts` · "12.28 the three facts are equal columns wide and stack narrower" |
| 12.29 | `landing-end-layout.e2e.ts` · "12.29 Built inside Kiro entries are equal columns wide and stack narrower, each link holds only its link text and its description sits outside it" |
| 12.30 | `landing-end-layout.e2e.ts` · "12.30 Load your own run is one Panel, two columns wide and one column narrower" (grid placement of five flat children, see "Blocked by a committed test") |
| 12.31 | `landing-end-layout.e2e.ts` · "12.31 the provenance line and Font licences share one row with a rule above" (twelfth message: retired; the successor is listed under "Twelfth message: the font licences as a file") |
| 12.32 | `landing-header.e2e.ts` and `landing-end-layout.e2e.ts` · "12.32 side padding, content width and the stated block gaps" |
| 12.33 | `landing-end-layout.e2e.ts` · "12.33 the full page height is within budget at 1280x800 and at 375x812" |
| 12.34 | `landing-replay-layout.e2e.ts` · "12.34 no route is wider than its viewport at 375, 768 and 1280" (already covered by the sealed `landing-overflow.e2e.ts`; the new test only re-checks after this task's edits) |
| 12.35 | not newly tested: 12.35 is a scope statement ("this requirement changes the Landing_Screen only"), checked by the existing sealed non-Landing design tests (`Verdict.design.test.tsx`, `Hunt.design.test.tsx`, `Specimen.design.test.tsx`, `PlainView.design.test.tsx`, `ScreenFrame.design.test.tsx`) staying green, not by a new e2e test |
| 12.37 | `test/ui/seal-drawing.test.tsx` · "12.37 each Seal kind draws the stated circle, path and dash numbers, the five differ without colour, and no shape uses opacity, gradient or filter". The unit test alone checks 12.37, because the shapes are SVG markup; there is no browser test for it. |
| 8.2 | `landing-prose-font.e2e.ts` · "8.2 the prose elements use IBM Plex Sans and every other element keeps its face"; `test/styles/prose-font.test.ts` |
| 8.3, 8.5 | `landing-prose-font.e2e.ts` · "8.5 the faces of weight 400 and 600 load from the page's own origin and no other weight is requested"; `test/fonts/font-licences.test.tsx` |
| 8.4 | `test/fonts/font-licences.test.tsx` (unit); the sealed `landing/demo-links.test.tsx` 8.4 stays green (twelfth message: both retired; the successors are listed under "Twelfth message: the font licences as a file") |
| 8.6 | `landing-prose-font.e2e.ts` · "8.6 with the IBM Plex Sans files blocked the prose stays visible and no route is wider than its viewport" |
| 9.3 | `landing-links.e2e.ts`; `test/styles/amber-only-lock-log.test.ts` |
| 12.36 | not newly tested in the browser: 12.36 is a constraint on *how* the change is made (DOM order, no `CREATURE_SIZES` edit, no new animation, sealed tests passing), checked by the committed Vitest suite (`class-rules.test.ts`, `creature-sizes-table.test.ts`, `block-order.test.tsx`, `Replay.design.test.tsx`) continuing to pass, not by a dedicated e2e assertion |

### Blocked by a committed test

No committed test fixes a Seal shape (see "Seal drawings"), so 12.37 has no entry here. The three entries below are the only ones.

- **12.30's DOM grouping** (heading and sentence in one box, drop zone and file names in another) cannot be built with a wrapper, because `drop-zone.test.tsx`'s "6.9 the block holds the heading, the fixed sentence, the drop zone and the file-name line, in that order" reads `block.children` at indices 0, 1, 2 and the last. The two columns are drawn by grid placement of the five flat children (see above); the e2e test checks bounding boxes, not a DOM grouping.
- **12.32's 96 px and 72 px block gaps** cannot be the `--section-gap` token, because `tokens.design.test.ts` ("13.4 the spacing tokens have the listed values") pins it to `2.5rem`. The composition keeps the token and its 40 px grid gap and adds the difference as a scoped `margin-top` on each block (see above). A `gap: 0` override is not used, because it would remove the spacing of the fallback, error and notice states.
- **12.8's 24 px stacked gap** differs from the 20 px and 16 px `row-gap` of `.replay__left` that `landing-replay-layout.e2e.ts` (committed with task 7.6, lines 279 and 287) pins; it is made up with a `margin-bottom` on `.replay__promise`.

## Error handling

| Condition | Handling |
| --- | --- |
| A Demo_Run fails, is invalid, is late, or `selectStar` is `ok: false` | Fallback headline, links, error view, drop zone (criterion 2.10) |
| Story missing, or no entry for the Star id | Every story sentence and link is omitted; the Broken heading reads "We planted one bug." (3.2); the rest renders unchanged (7.6) |
| A hole has no value | That sentence alone is omitted (7.4) |
| A link is rejected | That link alone is omitted; an empty "Built inside Kiro." omits its title too (6.6, 7.5) |
| Witness absent | "One input, two answers." is omitted; "Why nobody noticed" stays (5.8) |
| Witness values are not objects | Two labelled text lines in place of the table (5.3) |
| A render error | The existing `ErrorBoundary` in `App.tsx`; no new boundary |

## Testing Strategy

Example tests are `*.test.ts(x)` and property tests `*.property.test.ts`, with the shared fast-check setup (`test/setup.ts`, fixed seed, 100 runs). Each property test carries `// Feature: bestiary-story, Property <n>: <title>`. Names start with the criterion id.

New unit tests, all in `npm run check`:

| File | Guards |
| --- | --- |
| `loader/story.test.ts` | 7.8: reads the committed file; every limit of 7.4 holds; no sentence has a digit outside a hole; every hole root is one the Landing fills; the first link carries a line and its `lineText`, and `emphasis` occurs in it; 10.6: no sentence has more than 20 words or an exclamation mark; 7.2: the file lives outside `public/demo` and outside `src` |
| `loader/story-links.test.ts` | 7.9: reads the working tree; every path exists, every file has at least the named line, and each `lineText` equals that line with spaces at both ends trimmed; the committed targets are those of criterion 7.9 |
| `screens/landing/story-prop.test.tsx` | 7.6, 7.7 (Added test 4): renders with the committed story, with no story, and with a story keyed by another id; draws every story sentence and link in the first case and none in the other two, and the rest of the page is equal |
| `screens/landing/promise-line.test.ts` | 3.5: the committed Star parts, the insertion `f(a);` to `f(a, b);`, ties (first in the original, then first in the replacement), no shared run |
| `screens/landing/marks-single-file.test.tsx` | 12.19: renders `MarksPanel` on Caught with New tests in one file and in several files; one group has no `.replay__group-label` and the file name is in `.replay__new-label` (read with `textContent`), several groups keep their labels, the baseline labels stay in both cases |
| `screens/landing/heading-parts.test.ts` | 12.15: `stepHeadingParts` joins to `stepHeading` on every Step, and only Unnoticed has an emphasis part |
| `screens/landing/*.test.ts(x)` | select-star, text, diff, marks, witness, claims, coverage, holes, links, Replay (steps, live region, no key listener, plate size), block order, fallback, facts 1 to 3 and each branch of 3.3, 6.1, 6.2, 6.11, 6.12 |
| `bestiary/creature.closed-eye.test.ts` | 4.2 |
| `styles/amber-only-lock-log.test.ts` | 9.1 to 9.7: sources read with comments stripped; links bone and underlined, hover thickness 2 px and no `text-decoration` shorthand in `a:hover`; the lit-eye guard by constant (closed-eye survivor holds no `LIT_EYE_COLOR`) |
| `fonts/font-licences.test.tsx` | 8.1 (exact dependency version 5.3.0), 8.3 (only weights 400 and 600 imported), 8.4 (three `[data-licence]` texts, the three headings, the sentence), 8.5 (no remote URL, no `public/fonts`) |
| `styles/prose-font.test.ts` | 8.2 (each class of the prose table gets `var(--font-prose)` under `.page[data-screen="landing"]`; no bare-class prose rule; the mono and display classes keep their families; `layout.css` and `screens.css` only), 8.6 (the stack ends in `sans-serif`), 10.5, 10.6 |

Property tests: Properties 1 to 4 in `bestiary/creature.closed-eye.property.test.ts`; 5, 6, 7, 8, 9, 10 and 11 in one file each under `screens/landing/`; 12 in `landing/coverage.property.test.ts`; 13 in `landing/marks.phrase.property.test.ts`; 14 in `landing/promise-line.property.test.ts`.

Browser_Suite (Playwright, not part of `npm run check`) adds `landing-fit.e2e.ts` (1280×800 and 375×812 fit), `landing-numbers.e2e.ts` (every number on the page is explained by the two runs and the story, with a decoy self-check), `landing-steps.e2e.ts` (toggles, main button, live region, focus, reduced motion) and `landing-overflow.e2e.ts` (no overflow at 375, 768 and 1280 in each Step). The story-file scenarios are no longer browser tests. Group 2 adds `landing-prose-font.e2e.ts` and `landing-links.e2e.ts`, described below.

### Browser tests of group 2

`e2e/landing-prose-font.e2e.ts` (task 10.2), with the helpers of the other Landing files (`installOriginGuard`, `open`, `css`):

- `8.2 the prose elements use IBM Plex Sans and every other element keeps its face`, at 1280x800 and at 375x812. It reads the computed first family (quotes removed) and weight of each element of the table above. Plex elements: family `IBM Plex Sans`, weight 400, with the exceptions of the table (`.replay__main` 600, `.built__entry a` 600, `.file-picker .button` 600). Mono and display elements: family `JetBrains Mono` or `IM Fell English`. Most elements are read on Unnoticed. `.replay__new-label`, the Caught `.replay__line` (computed weight 700) and the Caught `.replay__main` (600) are read after a click to Caught. The sentence and the third licence text are read after the `summary` is opened.
- `8.5 the faces of weight 400 and 600 load from the page's own origin and no other weight is requested`, at the two widths, each on a fresh page with the request listener installed before `goto`. After the three Steps and the opened details it asserts: the requests to `ibm-plex-sans` files are exactly two `.woff2` files, `latin-400` and `latin-600`, both status 200, both on the page origin under the base path `/trick-or-test/assets/`; the guard of foreign origins is empty; `document.fonts` holds exactly two faces of the family, weights 400 and 600, both `loaded`; no file name holds another weight.
- `8.6 with the IBM Plex Sans files blocked the prose stays visible and no route is wider than its viewport`: the two files are aborted with `page.route`, then every Plex element of the table is visible with a non-empty box, `document.fonts.check` for the family is false, and `scrollWidth` is at most the viewport width at 375 and 1280.

`e2e/landing-links.e2e.ts` (task 11.1): the links of 12.38 f (`.replay__footer a`, `.page__nav a`, `.witness__links a`, `.built__entry a`) have computed colour bone and `text-decoration-line` underline at rest, a computed `text-decoration-thickness` of 2px while hovered, and keep `min-height` 44px. Paint is not measured; the rule is in the sheet and the owner sees it in the screenshots.

**Measures that the new face could move.** IBM Plex Sans is narrower than JetBrains Mono (about 0.5 em against 0.6 em per character), and every line height of the prose elements is unitless, so text can only wrap less and boxes can only get shorter or stay equal. Task 10.2 runs the whole suite. The sealed measures that read a prose element:

| Measure (sealed test) | Effect | Margin before the change |
| --- | --- | --- |
| 12.8 side by side at 1265 and 1280 px | none: the row is decided by flex bases 400 + 280 + 28 and `min-width: 0` | 13 px at 1265 (721 available), 28 px at 1280 |
| 12.13 and 12.38 h plate bottom at most 776 px (1280x800), controls band and plate above 812 px (375x812) | up or equal, through the lede `.landing__intro` | about 14 px at 1280 (762 against 776) |
| 12.14 Replay at most 760 px, 12.33 page at most 4000 px and 6800 px | shorter or equal | not recorded in any document; task 10.2 prints the figures before and after in its commit body |
| 12.20 legend does not move (0.5 px) | `.replay__caption` is two lines, 44.8 px, in a 46 px floor; Plex is two lines or fewer | 1.2 px |
| 12.38 d heading zone 96 px | worst case 28 px heading, 8 px, one line: 90 px; Plex is equal or shorter | 6 px |
| 12.38 g the three links on one row | none: the links stay mono | 5 px (775 against 780) |
| 12.30 centre of the title and sentence against the drop zone, under 2 px | none: it holds by grid construction, whatever the content | 0 px |
| 12.31 provenance line and details tops within 2 px, 12.32 gaps | none: they measure edges and margins | not content-dependent |
| 12.34, 10.9 no overflow | cannot grow | not content-dependent |

Inline_Code inside a prose paragraph (`.load-run__files`) can shift a line box by at most about 2 px; no test reads that height. If a sealed measure fails, task 10.2 stops, names the test and the measured value, does not edit the test, and moves that element out of the Plex list for the owner to decide. It never weakens the rule silently.

## Transferred size

Measured on the working tree at commit `dd3d369` with `vite build` and `gzipSync` level 6. The script and its output are scratch under `.trickortest/`. The figure is the shell, the fonts and the `before` Demo_Run, which is what the old Landing fetches.

| File the `#/` route loads today | Raw bytes | Gzip bytes |
| --- | --- | --- |
| `index.html` | 521 | 314 |
| `assets/favicon-*.svg` | 248 | 177 |
| `assets/index-*.css` | 12,901 | 3,218 |
| `assets/index-*.js` | 371,101 | 111,372 |
| `assets/im-fell-english-latin-400-normal-*.woff2` | 59,880 | 59,898 |
| `assets/jetbrains-mono-latin-400-normal-*.woff2` | 21,168 | 21,196 |
| `assets/jetbrains-mono-latin-700-normal-*.woff2` | 21,908 | 21,936 |
| `demo/before/mutation-report.json` | 178,721 | 10,246 |
| `demo/before/verdict.json` | 174,532 | 9,805 |
| `demo/before/history.jsonl` | 12,370 | 2,989 |
| **Total** | **853,350** | **241,151** |

The story is part of the JS bundle, and the page requests no story file. The `landing-after` set in `.trickortest/measure-transfer.mjs` holds the shell, both Demo_Runs and the IBM Plex Sans files.

After group 2 is complete, rebuild, run the script in `landing-after` mode and fill in the table below with the measured figures. Until then it stays empty. The script's shell set takes every `.woff2` of `assets/`, so the two IBM Plex Sans files are counted without a change to the script. The new Landing loads both Demo_Runs and the old one loaded one, so task 13.1 also runs `landing-before` mode on the new build and fills a second table with the same files as the "Before" table, for a like-for-like comparison.

Measured on 2026-12-01 on the working tree at commit `235e672` (with the spec documents uncommitted), after `npm run build -w trick-or-test-viewer`, with `gzipSync` level 6. Every figure is the output of the script. The story is part of the JS bundle, so no story file is listed.

| File the `#/` route loads after this spec | Raw bytes | Gzip bytes |
| --- | --- | --- |
| `index.html` | 521 | 314 |
| `assets/favicon-*.svg` | 248 | 177 |
| `assets/index-*.css` | 30,935 | 6,107 |
| `assets/index-*.js` | 405,984 | 120,869 |
| `assets/ibm-plex-sans-latin-400-normal-*.woff2` | 22,588 | 22,598 |
| `assets/ibm-plex-sans-latin-600-normal-*.woff2` | 24,252 | 24,236 |
| `assets/im-fell-english-latin-400-normal-*.woff2` | 59,880 | 59,898 |
| `assets/jetbrains-mono-latin-400-normal-*.woff2` | 21,168 | 21,196 |
| `assets/jetbrains-mono-latin-700-normal-*.woff2` | 21,908 | 21,936 |
| `demo/before/mutation-report.json` | 178,721 | 10,246 |
| `demo/before/verdict.json` | 174,532 | 9,805 |
| `demo/before/history.jsonl` | 12,370 | 2,989 |
| `demo/after/mutation-report.json` | 234,007 | 11,299 |
| `demo/after/verdict.json` | 230,019 | 10,613 |
| `demo/after/history.jsonl` | 21,060 | 3,325 |
| **Total** | **1,438,193** | **325,608** |

The `landing-before` mode of the script lists every `.woff2` of the build, so it also lists the two IBM Plex Sans files. This table leaves those two rows out and takes its totals from the script's rows without them: the script's own totals are 953,107 raw and 300,371 gzip, and removing the two Plex rows gives the totals below.

| Same files as the "Before" table, on the new build | Raw bytes | Gzip bytes |
| --- | --- | --- |
| `index.html` | 521 | 314 |
| `assets/favicon-*.svg` | 248 | 177 |
| `assets/index-*.css` | 30,935 | 6,107 |
| `assets/index-*.js` | 405,984 | 120,869 |
| `assets/im-fell-english-latin-400-normal-*.woff2` | 59,880 | 59,898 |
| `assets/jetbrains-mono-latin-400-normal-*.woff2` | 21,168 | 21,196 |
| `assets/jetbrains-mono-latin-700-normal-*.woff2` | 21,908 | 21,936 |
| `demo/before/mutation-report.json` | 178,721 | 10,246 |
| `demo/before/verdict.json` | 174,532 | 9,805 |
| `demo/before/history.jsonl` | 12,370 | 2,989 |
| **Total** | **906,267** | **253,537** |

## Pull-request grouping

**Group 1, Landing** (Requirements 1 to 7, 10, 11, 12): delete the four tests; Closed-eye option and its tests; pure core and its tests; `data/story.json`, `loader/story.ts` and the two story tests; the screen components and `Landing.tsx`; the rewritten tests; the composition of Requirement 12, applied by tasks 7.5 to 7.11, one commit each; the Browser_Suite additions. The files of each composition commit:

- 7.5 header: `styles/layout.css` or `styles/screens.css` (whichever holds the rule), `e2e/landing-header.e2e.ts`.
- 7.6 Replay panel, bands, columns, plate: `e2e/landing-replay-layout.e2e.ts`, `styles/screens.css`, `styles/layout.css` (only if changed), `landing/Replay.tsx` (the `.replay__left` wrapper and `data-step`), `landing/CreaturePlate.tsx` (the `.replay__plate-inner` and `.replay__under-seal` wrappers).
- 7.7 heading, promise, marks: `e2e/landing-promise-marks.e2e.ts`, `test/screens/landing/marks-single-file.test.tsx`, `test/screens/landing/heading-parts.test.ts`, `landing-text.ts` (`stepHeadingParts`), `Replay.tsx`, `PromiseBlock.tsx` (id span, `.replay__codebox`), `MarksPanel.tsx` (`showLabels`, 16 px marks), `styles/screens.css`. `landing-marks.ts` is not changed. No span in the line of Caught, in "Removed:", in the new-tests label or in the legend.
- 7.8 One input, two answers: `e2e/landing-witness-layout.e2e.ts`, `WitnessBlock.tsx` (the `.witness__columns` and `.witness__right` wrappers, class renames `witness__opening`, `witness__claim`, `witness__why-paragraph`, `data-differs`), `styles/screens.css`. No change to `landing-story.ts`.
- 7.9 coverage rows and facts: `e2e/landing-coverage-layout.e2e.ts`, `styles/screens.css`, `CoverageBlock.tsx` (the `.coverage__panel` wrapper).
- 7.10 Built inside Kiro, Load your own run, end of page: `e2e/landing-end-layout.e2e.ts`, `Landing.tsx` (the `.landing__end-row` wrapper), `styles/screens.css`, `styles/layout.css`. `BuiltInKiro.tsx` and `LoadYourOwnRun.tsx` are not changed.
- 7.11 Seal drawings: `test/ui/seal-drawing.test.tsx` and `screens/verdict/SealGrid.tsx` (the `switch` of `SealDrawing` only). No browser test.

**Group 2, typography and colour** (Requirements 8, 9): the files of each commit.

- 9.1: deletes `apps/viewer/test/fonts/font-licences.test.tsx` and nothing else.
- 10.1: `apps/viewer/package.json`, `package-lock.json` (by `npm install`), `apps/viewer/src/fonts/fonts.ts`, `apps/viewer/src/fonts/licences.ts`, `apps/viewer/src/app/FontLicences.tsx`, `apps/viewer/src/styles/tokens.css`, `apps/viewer/src/styles/screens.css` (only the `.font-licences__text` rule, which `class-rules.test.ts` needs), `apps/viewer/test/fonts/font-licences.test.tsx`.
- 10.2: `apps/viewer/src/styles/screens.css`, `apps/viewer/src/styles/layout.css`, `apps/viewer/test/styles/prose-font.test.ts`, `apps/viewer/e2e/landing-prose-font.e2e.ts`. No component changes.
- 11.1: `apps/viewer/src/bestiary/creature.config.ts`, `apps/viewer/src/styles/base.css`, `controls.css`, `layout.css`, `screens.css`, `apps/viewer/src/screens/verdict/SealGrid.tsx`, `apps/viewer/src/screens/Hunt.tsx` (comment), `apps/viewer/test/styles/amber-only-lock-log.test.ts`, `apps/viewer/e2e/landing-links.e2e.ts`.
- 11.2: `.kiro/steering/bestiary.md` only.
- 13.1: `.kiro/specs/bestiary-story/design.md` in the working tree, no commit.

### Group 2 audit against the committed tests

| Edit | Test (file, line) | Finding | Resolution |
| --- | --- | --- | --- |
| 10.1 third licence as `<pre>` | `test/screens/landing/demo-links.test.tsx` l.177 to 184 (`querySelectorAll("pre")` has length 2) | would fail | the third text is a `<code data-licence>`; test untouched |
| 10.1 third licence as plain element | `test/ui/cross-cutting.test.tsx` l.199 to 200 (10.10 scans every element but `pre`, `code`, `svg`, `script`, `style` for sentences over 20 words) | would fail | `<code>` is excluded from the scan |
| 10.1 new sentence and third heading | `demo-links.test.tsx` l.183 to 184 (`getByText("IM Fell English")`, `getByText("JetBrains Mono")`) | none: the match is on the whole text of one element | the sentence is a separate `<p>` |
| 10.1 dependency | `test/package.test.ts` l.24 to 28 and l.38 to 42 | none: exact version, `public/fonts` absent | kept |
| 10.1 stylesheet imports | `test/build/build-output.test.ts` l.57 to 80 | none: the `im-fell-english-` and `jetbrains-mono-` files stay, the licence marker count is at least 2, every `url()` is under `/trick-or-test/assets/` | kept; the task runs this file |
| 10.1 `--font-prose` | `test/styles/tokens.test.ts` l.87 to 93, `tokens.design.test.ts`, `layout-rules.test.ts` l.11 to 17 | none: `base.css` is read only with `toContain`; `tokens.css` is read only for the names the tests list; `:root` values that are not lengths are never converted | kept |
| 10.2 prose rules | `landing-promise-marks.e2e.ts` l.127 to 134 (Caught `.replay__line` weight at least 700) | a 600 weight would fail | the declared 700 stays; the 600 face draws it |
| 10.2 `.replay__main` | `landing-replay-layout.e2e.ts` l.204 (weight `600` on Broken and Unnoticed, inside the non-Caught branch; no sealed test reads the weight on Caught) | none | kept; Caught now also draws 600 |
| 10.2 | `landing-witness-layout.e2e.ts` l.186 (`.witness__opening` weight 400), `landing-end-layout.e2e.ts` l.83 (`.built__entry a` 600) | none | kept |
| 10.2 | e2e tests that read a mono or display family (`landing-header` l.92 and l.155, `landing-replay-layout` l.373 and l.505, `landing-promise-marks` l.114, l.151, l.201, l.238, `landing-witness-layout` l.64, l.90, l.122, l.202, l.208, l.225, `landing-coverage-layout` l.77, l.166, l.218, l.227, `landing-end-layout` l.121 and l.231) | none: none of those elements is in the Plex list | kept |
| 10.2 | `test/styles/class-rules.test.ts`, `layout-rules.test.ts` l.122 (14 px), `cross-cutting.test.tsx` l.237 (`font:` shorthand) | none | no new class except `.font-licences__text`, no size, no shorthand |
| 11.1 `LIT_EYE_COLOR` | `test/bestiary/creature.states.test.ts` l.28 and `creature.config.test.ts` l.83 | none: they read the constant | kept |
| 11.1 `LIT_EYE_COLOR` | `creature.closed-eye.test.ts` l.14, l.15, l.62 and `creature.closed-eye.property.test.ts` l.87 (literal `#F2B544`) | still pass, no longer guard anything | guard by constant in `amber-only-lock-log.test.ts` |
| 11.1 focus ring | `tokens.test.ts` l.114 to 125 (2 px, token `bone`, `amber` or `verdigris`) | none | bone is allowed |
| 11.1 `a` colour | `ScreenFrame.current-page.test.tsx` l.42 to 50 | none: it reads `a[aria-current="page"]` only | the 3 px thickness stays |
| 11.1 drop zone and seal | `landing/drop-zone.test.tsx` l.71 to 78 (`data-dragging` attribute), `seal-drawing.test.tsx` (unrecognised colour comes from the table) | none | kept |
| 11.1 Hunt | `hunt-blocked-colour.test.ts`, `Hunt.blocked.test.tsx`, `Hunt.design.test.tsx` | none: `.hunt__blocked` is untouched | kept |
| 11.2 `bestiary.md` | `tokens.test.ts` l.38 to 46 (row regex ``| `--name` | `#hex` ``) | would fail if the row prefix changed | only the "Use" cell changes |
| 13.1 | none read `design.md` | none | kept |

Only `font-licences.test.tsx` is retired. No other committed test is edited.

# Group 3: the bar of every screen and the Verdict (Requirements 13 to 21)

This part of the design covers the second message of the spec. The Landing parts above do not change. Behaviour, exact texts and limits are in `requirements.md` (Requirements 13 to 21). This part records decisions, interfaces, the mapping of retired tests and the audit against committed tests.

## Group 3 overview

Decisions:

1. **Functional core, imperative shell** (ADR 0005). Every text, count, choice and limit of the Verdict is a pure function in a new `.ts` file with no `react` import (`boundaries.test.ts` 12.8 forbids it). New `.tsx` components call them and draw.
2. **No field is added** to `computeHeadlineCounts`, `HeadlineCounts`, `SealEntry`, `TimelineEntry`, `RunModel` or `Mutant`. New data comes from new functions that read `RunModel`, `computeCoverageView` and `buildTimeline`.
3. **The bar is derived** from `screen` and "a Run is open" in `ScreenFrame`. No new required prop.
4. **The Run_Origin lives in the run context**, next to the Run and never inside it (see "Run_Origin").
5. **The DOM is in the narrow order.** The wide layout is CSS grid on the same DOM (`order` is not used for the Verdict, only grid placement).
6. **Seals, the card creature and the stray drawings are the only `svg`.** Marks, squares, arrows and the sign of a `details` are CSS shapes (Requirement 19, criterion 4).
7. **Every Verdict rule is scoped** under `.page[data-screen="verdict"]`, except the rules of the bar, which are scoped under the four screens of Requirement 17.
8. **The Verdict sets its prose in IBM Plex Sans** (Requirement 8, criterion 2; Requirement 18, criterion 33). Each prose element has its own class, listed once in "Prose classes of the Verdict". Every class of that table gets `font-family: var(--font-prose)` in a rule scoped under `.page[data-screen="verdict"]`, at weight 400 (`verdict__card-cta` at 600). Titles keep the display font. Numbers, labels, ids, file names, status words and the tools line keep the data font. No new font file and no new weight is added: the faces 400 and 600 of the Landing are the only ones requested. `font-variant-ligatures: none` is set once on `.page[data-screen="verdict"]` (criterion 18.34). These rules are written only after `test/styles/prose-font.test.ts` is retired (see "Retirement map", second deletion), because that committed file fails on the first prose rule outside the Landing scope.
9. **The `verdict` case of `screenTitle`, and `Verdict.title.test.ts`, stay unchanged and unused by the Verdict_Screen until the owner retires that test.**
10. No dependency, no token, no inline style, no animation or transition is added.

```mermaid
flowchart TB
    subgraph Shell["Shell (.tsx)"]
        Verdict --> ScreenFrame
        Verdict --> RunLine & RunSwitch & Lead & Figures & PromiseCard
        Verdict --> ChecksBlock & PromisesBlock & ClaimsBlock & StraysBlock & VerdictFoot
        PromisesBlock --> SealGrid
        PromiseCard --> Creature
        SealGrid --> SealDrawing & CreatureLink
        StraysBlock --> Creature
        ScreenFrame --> barLinks
        App --> RunProvider
    end
    subgraph Core["Core (.ts, no react)"]
        plantedCounts
        verdictHeadline
        runLine
        leadSentences
        buildFigures
        chooseCard & cardView
        buildChecks
        groupPromises
        buildClaims
        buildStrayRows
        footLines & runFileLinks
        nextRunState
    end
    plantedCounts --> verdictHeadline & leadSentences & buildFigures
    computeCoverageView --> groupPromises & chooseCard & leadSentences
    buildTimeline --> chooseCard
```

## Bar and frame (Requirement 13, Requirement 17)

### ScreenFrame

`ScreenFrame` keeps its props `screen`, `title`, `eyebrow`, `intro` and `children`, and its exports `SCREEN_NAMES`, `ScreenId` and `ScreenFrame`. It calls `barLinks(screen, run !== undefined)` and draws the result.

```ts
// src/app/bar-links.ts (pure)
export type BarLink = { href: string; label: string; current: boolean };
export function barLinks(screen: ScreenId, hasRun: boolean): BarLink[];
```

| Run open | Links in order | `aria-current="page"` |
| --- | --- | --- |
| no | Plain view (`#/plain`) | on Plain view only when `screen` is `plain` |
| yes | Verdict (`#/verdict`), History (`#/hunt`), Plain view (`#/plain`) | on the link of `verdict`, `hunt` or `plain` when that is the shown screen; none on `landing` and `specimen` |

- "History" is the label of the link only. The code that holds `SCREEN_NAMES`, the document title and the Hunt `<h1>` is not edited, and sealed tests already fix those values, so this group adds no test for them.
- The mark is `<p className="page__mark">` holding one `<a href="#/">Trick or Test</a>` on every screen except `landing`, where it holds plain text. The `textContent` of `p.page__mark` is "Trick or Test" in both cases.
- The header has the children `page__mark`, `eyebrow`, `page__title`, `page__nav`, `intro`, as `ScreenFrame.tsx` draws them today. The children without `eyebrow` and `intro` stay `page__mark`, `page__title`, `page__nav` in that order. The header gains two attributes: `data-links="1"` or `data-links="3"` (the number of links of the bar) and `data-eyebrow="true"` (only when the screen passes an `eyebrow`). The style sheets read them, so no `:has()` and no wrapper is needed. An attribute does not change `kids.map(k => k.className)`, and the rule drawn by a pseudo-element is not a child, so `ScreenFrame.design.test.tsx` 13.5 (exact child class names) stays true.
- The links of `.page__nav` stay direct children of the `nav` (`ScreenFrame.design.test.tsx` 13.19, `demo-links.test.tsx` 10.3).
- Tab order is the DOM order: mark link, nav links, content (criterion 13.10).

### Frame layout (Requirement 17)

All rules are style rules scoped under `.page:is([data-screen="verdict"], [data-screen="specimen"], [data-screen="hunt"], [data-screen="plain"])`, called "the four screens" below. The Landing keeps Requirement 12.

- **Header as the Landing's grid, no wrapper.** The Landing rules in `src/styles/layout.css` (`.page[data-screen="landing"] .page__header` and the rules under it) are the model: two columns `minmax(0, 1fr) auto`, rows for mark and nav, rule, eyebrow, title, intro, `grid-template-areas: "mark nav" "rule rule" "eyebrow eyebrow" "title title" "lede lede"`, `align-items: center`, `gap: 0 2rem`, `padding-bottom: 0`, `border-bottom: 0`. The four screens get the same rules, copied under the scoped selector (the base `.page__header` rule with its `border-bottom` and `padding-bottom` is not edited; the scoped rule overrides it, as the Landing's does). Grid areas change paint position only, so DOM order is untouched. `.page__mark` is `grid-area: mark`, `.page__nav` is `grid-area: nav`, `.page__title` is `grid-area: title`. The eyebrow, which has no class of its own on every screen, is placed by position: `.page__header > :not(.page__mark):not(.page__title):not(.page__nav)` is `grid-area: eyebrow`, and a later, more specific rule `.page__header > .page__title ~ :not(.page__nav)` puts the element after the title (the intro) in `lede`. Empty rows have height 0 because the row gap is 0. The Landing's own classes (`.landing__eyebrow`, `.landing__intro`) and rules are not touched.
- **The one rule** is drawn as the Landing draws it: `.page__header::before { content: ""; grid-area: rule; border-top: 1px solid var(--rule) }`, on its own grid row. It is not a border of the `<h1>`. A screen with an eyebrow therefore has the order mark and nav, rule, eyebrow, `<h1>`, intro (17.2, 17.8). The header has no other border (17.2).
- **Space under the rule (17.8).** The first element under the rule starts 28px under it from 768px and 16px under it below. Without an eyebrow that element is the `<h1>`: `.page__title { margin-top: 28px }` (16px below 768px). With an eyebrow (`data-eyebrow="true"`) the eyebrow takes that margin and the `<h1>` gets 12px (8px below 768px), as the Landing does with 0.75rem and 0.5rem.
- **Row height.** The `min-height` belongs to the first grid row, not to the header, because the header also holds the title: `grid-template-rows: minmax(4rem, auto) auto auto auto auto` from 768px (64px) and `minmax(3.5rem, auto) …` below (56px), the same two values the Landing uses. `.page__mark` keeps `min-height: 44px`.
- **375px with three links (17.1, 17.7).** Content width is 375 − 32 = 343px. The mark is about 125px, three links about 202px plus two gaps of 28px (258px), so 383px does not fit in 343px. From 480px (448px of content) it fits on one row. A rule under `@media (max-width: 479px)` for `.page__header[data-links="3"]` therefore uses `grid-template-columns: minmax(0, 1fr)`, `grid-template-rows: 44px 44px auto auto auto auto` and `grid-template-areas: "mark" "nav" "rule" "eyebrow" "title" "lede"`, with `.page__nav { justify-self: start }`. The two bar rows are 44px each, the 56px minimum does not apply to them, and the header down to the bottom edge of the rule is 44 + 44 + 1 = 89px, at most 100px. The nav keeps `flex-wrap: wrap`, so a narrower window still wraps its links inside the second row. With one link (no Run) the one-row grid applies at every width (mark 125px plus "Plain view" 84px fits in 343px), at least 56px high below 768px.
- **Page frame.** `padding-top: 0; margin-top: 0` on `.page`, `.page__header` and the row. The unscoped `.page` rule is not touched, because `layout-rules.test.ts` 13.4 reads `base(".page")[0]` and the one narrow `.page` rule. Verdict-only side padding is a scoped rule (see "Verdict composition").
- **Mark.** `.page__mark a`: display font, 24px, weight 400, bone, `text-transform: none`, `letter-spacing: normal`, `min-height: 44px`, `display: inline-flex`, `text-decoration-line: none`; on hover `text-decoration-line: underline; text-decoration-thickness: 2px`. This is a scoped rule, so the global rule `a` (which `amber-only-lock-log.test.ts` 9.3 reads as the only rule with that exact selector) is not changed.
- **Logo (13.12).** `LogoMark` in `src/app/LogoMark.tsx` draws the small cut of the mark inline, following the inline SVGs of `MarksPanel.tsx`: no `<img>` (`frame-rules.test.ts` forbids one), and colours by class in `layout.css` (`.page__logo .page__logo-line` mist, `.page__logo .page__logo-dome` bone with `fill-rule: evenodd`), because `no-raw-colour.test.ts` forbids colour literals in `.tsx`. `.page__logo` has `flex: none` and `margin-right: 0.5rem`; the mark and its link are already `inline-flex` with `align-items: center`, so the logo sits on the middle of the name on every screen, the Landing included. The logo widens the mark by 36px; the rows of Requirement 57, criterion 8 still fit at 560px and at 375px (checked by `bar-layout.bestiary.e2e.ts`).
- **Nav links.** `data` font 14px, `min-height: 44px`, `display: inline-flex`, `gap` between links 28px, bone, underlined at rest, 2px on hover (inherited from the global `a` rules).
- **Current link.** The existing rule `.page__nav a[aria-current="page"]` stays, and keeps `font-weight: 700` and `text-decoration-thickness`, because the rewritten 15.11 test reads those two declarations. A scoped rule adds `text-decoration-line: none; border-bottom: 2px solid var(--bone); box-sizing: border-box`, so the link differs from the others by weight and a line. Its height stays 44px.
- **Landing with a Run open (17.10).** The Landing header already is this grid, with the rows `minmax(3.5rem, auto) auto auto auto auto` under 768px. Three links overflow its second column at 375px. One added rule, `@media (max-width: 479px) { .page[data-screen="landing"] .page__header[data-links="3"] { … } }`, gives it the same one-column areas and rows as above (44px, 44px, rule, eyebrow, title, lede) and `justify-self: start` on the nav. Its selector has four class-level parts, so it out-ranks the committed Landing narrow rule (three) and no Landing rule is edited. The bar is 89px down to the rule. Without a Run (`data-links="1"`) no rule applies, so the committed Landing header tests (`landing-header.e2e.ts`, `landing-finish.e2e.ts`, `demo-links.test.tsx`) read the same boxes as today; they run with no Run open.
- No `transition` or `animation` is declared anywhere in the header (17.11).

### Test map (bar)

| Criterion | Test |
| --- | --- |
| 13.1 to 13.4, 13.7, 13.9 to 13.11 | `test/app/ScreenFrame.bar.test.tsx` (new): exhaustive over five screens and two states; `aria-current` count; mark link or text; header children; nav changes from one link to three when a Run opens, without a route change |
| 13.1 to 13.3, 13.11 | `test/app/bar-links.test.ts` (new): the ten combinations of `barLinks` |
| 13.5 | `test/app/ScreenFrame.bar.test.tsx`: the link to `#/hunt` reads "History". Nothing else: sealed tests already fix `SCREEN_NAMES`, the document title and the Hunt `<h1>` |
| 13.6 | `test/app/ScreenFrame.bar.test.tsx` |
| 13.8 | the file compiles with the five props only; a render with only those props passes |
| 15.11 (rewritten, Requirement 20.5) | `test/app/ScreenFrame.bar.test.tsx`: `15.11 the Plain view entry is the current page on the Plain_View`, and the style rule `.page__nav a[aria-current="page"]` has weight at least 600 and `text-decoration-thickness`, plus `17.6` bottom border 2px |
| 17.1 to 17.7, 17.10, 17.11 | `e2e/bar-layout.e2e.ts` (new, browser): on the Verdict, Specimen, Hunt and Plain view and on the Landing with a Run, at 375, 768 and 1280: the mark, the links, the row, the rule and the height down to the bottom edge of the rule. Nothing under the rule is read on the Specimen, the Hunt and the Plain view |
| 17.8 | `e2e/bar-layout.e2e.ts`, on the Verdict only: the first element under the rule starts 28px (16px below 768px) under it |
| 17.9 | no test. This group keeps the `<h1>` size and font, the side padding and the main area of the Specimen, the Hunt and the Plain view as they are, and the owner checks it by eye. A test of it would fix the layout of three screens that later groups rebuild (Requirement 19, criterion 16) |

## Run_Origin (Requirement 21)

The origin is kept in the run context, as a second value next to the Run, never in the Run_Model.

```ts
// src/app/run-state.ts (pure)
export type RunOrigin = "before" | "after";
export type RunState = { run: RunModel | undefined; origin: RunOrigin | undefined };
export type RunEvent =
  | { kind: "file-load"; result: Result<RunModel, LoadError> }
  | { kind: "demo-load"; origin: RunOrigin; result: Result<RunModel, LoadError> };
export function nextRunState(state: RunState, event: RunEvent): RunState;
```

- A failed load of either kind returns `state` unchanged, so the Run and the origin are kept (21.1, as Viewer-spec criterion 1.7).
- A successful `file-load` sets `{ run, origin: undefined }`. A successful `demo-load` sets `{ run, origin }`.
- `RunProvider` holds one `useState<RunState>` and drives it with `nextRunState`. `RunContextValue` becomes `{ run, origin, applyLoad, applyDemoLoad }`.
  - `applyLoad(result)` keeps its one argument and its meaning. It is a `useCallback` with no dependency, so `Shell`'s effect does not restart. Its context value `run` stays the same object after a failed load (`run-context.test.tsx` 1.7 uses `toBe`).
  - `applyDemoLoad(result, origin)` is new. `Shell` in `App.tsx` calls it in the demo effect instead of `applyLoad`, with `origin = demo`. The effect dependencies become `[demo, applyDemoLoad]`.
- Every committed Loader and `run-context` check stays valid: `useRun()` still returns `run` and `applyLoad`; nothing reads the exact keys of the value. `buildRunModel` and the Run_Model are not touched. Nothing is written to storage or a cookie (`run-context.test.tsx` 11.9, `cross-cutting.test.tsx` 11.9).
- `Verdict` reads `origin` from `useRun()`. A click on "after the hunt" while on the Verdict goes to `#/demo/after`. `Shell` shows the Landing notice "Opening the demo run." while the fetch runs, keeps the previous Run, then replaces the Run and the origin and moves to `#/verdict`. A failed fetch leaves the previous Run and origin in place.
- Property test (Property 22) and example tests: `test/app/run-state.test.ts`, `test/app/run-state.property.test.ts`, and an App test `test/app/run-origin.test.tsx` (demo before, demo after, then a file drop clears the origin; a failed demo keeps it).
- This block goes in the last task of the group, because it is the first to be cut. Without it, `origin` is `undefined`, the switch and the files line are not drawn, and Requirements 13 to 20 stand alone.

## New files

All pure files are under `apps/viewer/src/screens/verdict/` unless stated. Each has its own test in `apps/viewer/test/screens/verdict/` (mirror path). `.tsx` files hold no logic beyond layout.

| File | Content | Criteria |
| --- | --- | --- |
| `src/app/bar-links.ts`, `src/app/run-state.ts` | as above | 13, 21.1, 21.2 |
| `planted.ts` | `plantedCounts`, `isPlanted` | 14.1, 14.5, 14.9 |
| `headline-text.ts` | `verdictHeadline` | 14.1 to 14.5 |
| `run-line.ts` | `runLineParts`, `formatRunTime` | 14.6 |
| `lead.ts` | `leadSentences` | 14.7, 14.8 |
| `figures.ts` | `buildFigures`, `formatPercent` | 14.9 to 14.11 |
| `card.ts` | `chooseCard`, `cardView` | 15 |
| `checks.ts` | `buildChecks` | 16.1 to 16.5 |
| `promise-groups.ts` | `groupPromises`, `statusWord`, `promiseLegend` | 16.6 to 16.13 |
| `claims.ts` | `buildClaimRows`, `claimsHeading`, `claimsSentence`, `claimsLegend` | 16.15 to 16.19 |
| `strays.ts` | `buildStrayRows`, `straysHeading`, `twinsSentence` | 16.20 to 16.25 |
| `foot.ts` | `footLines`, `runFileLinks` | 16.26, 21.5 |
| `state-words.ts` | the four state words of `CreatureLink` | 15.4, 16.24 |
| `Verdict.tsx` (rewritten), `RunLine.tsx`, `RunSwitch.tsx`, `Lead.tsx`, `Figures.tsx`, `PromiseCard.tsx`, `ChecksBlock.tsx`, `PromisesBlock.tsx`, `SealGrid.tsx` (rewritten), `ClaimsBlock.tsx`, `StraysBlock.tsx`, `VerdictFoot.tsx` | components | all |

Files that leave the Verdict with their rules and classes (Requirement 19.5): `WhoKilledPanel.tsx`, `StraysStrip.tsx`, `SpeciesLegend.tsx`. `Headline.tsx` stays and is not drawn by the Verdict (see "Conflicts with committed tests", conflict 1).

## The Verdict block by block (Requirements 14 to 16)

All functions are total: they never throw on a Run_Model that lacks an optional field. They use `m.requirement !== undefined` as "is a planted bug", the same test as `computeHeadlineCounts`, so the counts of the Verdict and of the Plain_View agree.

### Counts (`planted.ts`)

```ts
export type PlantedCounts = { total: number; caught: number; gotThrough: number; inTheDark: number; survivors: number };
export function plantedCounts(model: RunModel): PlantedCounts;
```

- `caught` is the number of planted bugs in state `killed` (a Timeout is `killed` in the Run_Model). `survivors` is the number in state `survivor` and `inTheDark` the number in state `in-the-dark`. `gotThrough = survivors + inTheDark`. `total = caught + gotThrough`. Ghosts and not-counted mutants are out.
- This does not use `mutantCounts`.

### Headline (`headline-text.ts`, criterion 14.1 to 14.5)

```ts
export function verdictHeadline(counts: PlantedCounts): string;
```

- `total` 0: "No planted bug was counted." Otherwise "C of T planted bugs caught." where "planted bug" is singular if and only if `total` is 1, then one space, then "None got through." (N = 0), "One got through." (N = 1) or "N got through." (N > 1).
- The result is one string, drawn as one text node in the `<h1>` (no child element), so no word of it is coloured.
- Without a Verdict_File, `Verdict` passes the existing title text "Mutants that survived the tests" to `ScreenFrame` as a literal in `Verdict.tsx`. It does not call `screenTitle` (`screenTitle("verdict")` and `Verdict.title.test.ts` stay unchanged and unused by the Verdict).

### Run line and switch (`run-line.ts`, criteria 14.6, 21.3, 21.4)

```ts
export type RunLineParts = { specName: string | undefined; rest: string[] };
export function runLineParts(verdict: Verdict | undefined): RunLineParts | undefined;
export function formatRunTime(timestamp: string): string | undefined;
```

- `rest` holds, in order and only when present: `"N tests"` (`"1 test"` for 1, from `baselineTests`), `"commit <first 7>"` (the whole value when shorter), `"<YYYY-MM-DD>, <HH:MM> UTC"`.
- `formatRunTime` accepts only `^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})(?::\d{2}(?:\.\d+)?)?Z$` and returns `undefined` otherwise. The time is read from the text, never parsed through `Date`, so there is no time-zone or locale effect.
- The component draws `<p className="verdict__run-line"><span className="verdict__spec-name">cart-pricing</span> · 47 tests · …</p>`. The spec name is the one coloured word (bone, bold). Its `textContent` is the whole line, and the tests read it by class.
- The switch is `<div role="group" aria-label="Which run" className="verdict__switch">` with two `<a>` (`#/demo/before`, `#/demo/after`). The one named by the origin has `aria-current="true"`. `RunLine` and the switch share a row, `.verdict__head`. It is a wrapping flex row wide and a column below 768px (21.4). The switch is not drawn when `origin` is `undefined`.

### Lead (`lead.ts`, criteria 14.7, 14.8)

```ts
export function leadSentences(input: { tests: number | undefined; stryker: StrykerCounts | undefined; planted: PlantedCounts; unguarded: number; coverage: number }): string[];
```

- S1 when `tests` is defined and at least 1: "All N tests pass." (N = 1: "The only test passes."). S2 when `stryker` exists: "StrykerJS scores them D of T." (after "The only test passes.": "StrykerJS scores it D of T."; without S1: "StrykerJS scores the tests D of T."). S3 when `planted.total >= 1` and `coverage >= 1`: "One promise was broken and no test failed." (U = 1), "U promises were broken and no test failed." (U > 1), "Every broken promise made a test fail." (U = 0).
- `unguarded` is the number of `computeCoverageView` entries whose status is `unguarded` (a promise with a surviving planted bug is never guarded there).
- The component joins the sentences with one space in one `<p className="verdict__lead">`. With no sentence, the paragraph is not drawn.

### Figures (`figures.ts`, criteria 14.9 to 14.11)

```ts
export type Tone = "good" | "bad" | "plain";
export type FigureValue = { text: string; caption: string | undefined; tone: Tone; testId: string | undefined };
export type FigureEntry = { id: "planted" | "promises" | "stryker" | "tests" | "killed"; label: string; values: FigureValue[]; wide: boolean };
export function buildFigures(model: RunModel): FigureEntry[];
export function formatPercent(detected: number, total: number): string;
```

- The entries and their conditions are those of 14.9. Entry "Planted bugs" draws "caught", "got through" and, when `inTheDark` is not 0, "in code no test runs". "Promises" counts the seals of `computeCoverageView`: guarded, unguarded, set aside (`skipped`), and only when not 0 "no bug planted" (`unattacked`) and "unrecognised status". "StrykerJS score" draws "D of T" and "P % of its own changes caught", only when `total >= 1`. "Tests" draws the number of baseline tests and "P property, E example". The last entry is labelled "K caught in all, planted bugs and strays" and draws four parts, "B by both kinds of test", "P by property tests only", "E by example tests only" and, when U' is not 0, "U' with no test named". `wide` is true for it.
- `formatPercent` uses integer arithmetic: tenths = `floor((2000 * D + T) / (2 * T))`, printed `${floor(tenths / 10)}.${tenths % 10}`. This is half-up rounding with no floating-point error.
- Tone (18.10): "caught" and "guarded" are `good`; "got through" and "unguarded" are `bad` when not 0 and `plain` at 0; every other number is `plain`.
- Test hooks (see conflict 1): the number of "caught" carries `data-testid="headline-killed"` and the number of "got through" carries `data-testid="headline-surviving"`. Both hold digits only.
- Markup: `<dl className="verdict__figures">`, one `<div className="verdict__figure">` per entry with one `<dt className="verdict__figure-label">` and one or more `<dd>`. A `<dd>` holds `<span className="verdict__figure-number" data-tone="good">24</span><span className="verdict__figure-caption">caught</span>`, so the `textContent` of the `dd` is "24 caught" and the coloured number is a span with its own class. The killed entry has four `<dd>` (one per part). The DOM does not change for the layout of 18.9 and 18.11; only the style rules do (the committed `Figures.test.tsx` reads this DOM).
- Layout (18.9, 18.11), style rules only, scoped under `.page[data-screen="verdict"]`:
  - `.verdict__figure` is `display: flex; flex-wrap: wrap; align-items: baseline; column-gap: 22px; row-gap: 6px`, and `.verdict__figure[data-wide="true"]` has `row-gap: 4px` (its parts flow on one wrapping row with 22px between parts and 4px between lines). The 14px top and bottom padding and the 16px right padding stay.
  - `.verdict__figure-label` (the `dt`) is `flex: 0 0 100%; min-width: 0`, so the label has its own line.
  - `.verdict__figure-value` (a `dd` holding a number and a caption) is `display: flex; align-items: baseline; column-gap: 8px; margin: 0; min-width: 0`. The text node `" "` between the two spans is dropped by flex layout, so the `textContent` stays "24 caught" and the gap is the 8px of the rule.
  - `.verdict__figure-note` (the note of the entries "StrykerJS score" and "Tests") is one more value of the row: `margin: 0; min-width: 0`, with no `flex: 0 0 100%`. The approved mockup forces the note onto its own line. Requirement 18.9 says it flows like the others, and the requirement wins. Where the row is full, the note wraps under the number and takes the 6px row gap.
  - Numbers stay `font-family: var(--font-data)`, weight 700, 30px (20px in the wide entry), line height 1.1. Captions and the note take the prose font (see "Prose classes of the Verdict"), 14px, bone-dim. The `dd` rule no longer sets `font-family`, so a caption does not inherit the data font from its `dd`.
  - Every rule that declares `flex` or `flex-basis` also declares `min-width: 0` (`shrink-and-scroll.test.ts`).

### The card (`card.ts`, Requirement 15)

```ts
export type CardChoice = { kind: 1 | 2; mutant: Mutant; entry: SealEntry; moreUnguarded: number };
export function chooseCard(coverage: readonly SealEntry[], mutants: readonly Mutant[], timeline: readonly TimelineEntry[]): CardChoice | undefined;
export type CardView = { /* strings only: see below */ };
export function cardView(model: RunModel, choice: CardChoice): CardView;
```

- **Case 1.** Among the coverage entries in coverage order, the first with status `unguarded` that has a survivor or a planted bug in the dark (a mutant with `requirement` equal to the criterion id). The mutant is its first survivor in Run_Model order, or, with none, its first planted bug in the dark. `moreUnguarded` is the number of unguarded promises minus 1.
- **Case 2.** Only when no promise is `unguarded` and `timeline.length >= 2`. Take `newlyKilledIds` of the last timeline entry. For each guarded coverage entry in order, take the first id in `newlyKilledIds` order whose mutant has that requirement and state `killed`. The first match wins.
- Otherwise `undefined`: no Card, and the left column takes the full width.
- `chooseCard` takes the coverage entries from `computeCoverageView` and the timeline from `buildTimeline`. It does not change either type.
- `cardView` holds: species name; state word (`<Species> · survived`, `· no test runs this code`, `· killed`); `#/mutant/<id>` through `mutantHash` (existing, exported by `CreatureLink.tsx`); id and status word; "Requirement <n>, <title>" (`<n>` is the part before the first dot; "Requirement <n>" alone when the title is missing); the Criterion_Text; the line of 15.2 or 15.3; the `description` read from `model.report.files[mutant.file].mutants` by id (the Run_Model's Mutant has no description and does not gain one); "<file> · line <n>"; `witnessView` (reused from `landing-witness.ts`) with only the rows where `differs` is true, or the two texts; and `K of N`, where K is `killingTests.length` of the mutant's Verdict entry and N is `baselineTests.length`. Each part is `undefined` when its source is absent, and the component does not draw it.
- Markup: `<article className="verdict__card" aria-label="…">`. Left part: `<div className="specimen__plate">` holding the `Creature` (place `specimenPlate`, so its `svg` has width and height 320 and CSS scales it to 200), then `<p className="verdict__card-state">Oathbreaker · <span className="verdict__card-state-word" data-state="survivor">survived</span></p>`, then `<a className="button button--primary verdict__card-cta" href="#/mutant/…">Open the autopsy</a>`. Right part: `<p className="verdict__card-head"><SealDrawing/> <span className="verdict__card-id" data-status="unguarded">7.4 unguarded</span> <span className="verdict__card-req">Requirement 7, Tax and Total</span></p>` (the Seal is hidden from assistive technology), the note `<p className="verdict__card-note">`, the Criterion_Text in `<p className="verdict__card-text"><CriterionText/></p>`, then `<dl className="verdict__card-facts">` with `dt` "The bug", "The proof", "Tests that failed". "The bug" `dd` holds `<p className="verdict__card-bug">` and `<p className="verdict__card-where">`. "The proof" `dd` holds a table with `th` "Field", "Spec says", "Bug gives" and `td.verdict__proof-bug` for the ember cells, or two labelled `p`. "Tests that failed" `dd.verdict__card-failed` carries `data-tone="bad"` (K = 0) or `data-tone="good"`.
- The existing class `.specimen__plate` already has rules (screens.css, with a `min-width: 1024px` rule). The Verdict overrides them under `.page[data-screen="verdict"] .specimen__plate` (scoped, per 19.6), so the Specimen keeps its size.
- `Creature` state for the card is `survivor`, `in-the-dark` or `killed`, taken from the mutant's state. With `state === "killed"` the erase animation can run when the state changes; it never does here, because the card mounts in its final state, and `motion.css` already disables it under reduced motion.

### Checks (`checks.ts`, Requirement 16.1 to 16.5)

```ts
export type CheckBand = { heading: string; numbers: { value: number; caption: string }[] };
export function buildChecks(counts: MutantCounts | undefined): CheckBand | undefined;
```

- `A` is the sum of the seven numbers of `counts.spec`; `undefined` when `counts` is absent or `A < 1`.
- The four numbers are A, A − NotApplicable − CompileError, that minus InvalidWitness, and that minus Ghost. Captions are those of 16.4. By construction each is at most the one before (Property 17).
- Heading: "All A planted bugs passed every check." when the fourth equals A (A = 1: "The planted bug passed every check."); otherwise "P of A planted bugs passed every check." ("planted bug" when A = 1).
- Markup: `<ol className="checks__band">`, one `<li>` per number. The arrow is `<span className="checks__arrow" aria-hidden="true">→</span>` in the `li` after the first. The number and its caption are two spans (`checks__number`, `checks__caption`) inside the same `li`, so the text of the `li` is "25 written from the spec". The DOM does not change for 18.18; the committed `ChecksBlock.test.tsx` reads it.
- Layout (18.18), style rules only: `.checks__band > li` is `display: flex; flex-wrap: nowrap; align-items: baseline; column-gap: 10px; min-width: 0; flex: 1 1 230px; padding: 14px 18px`. The arrow, the number and the caption are three flex items on one baseline with 10px between them. `.checks__arrow` and `.checks__number` are `flex: none`. `.checks__caption` is `flex: 1 1 0; min-width: 0`, so a long caption wraps inside its own box beside the number and never drops under it. The old `flex-wrap: wrap` on the `li` is removed, because it let the caption fall under the number. The four items still share one row at 1280px (4 × 230px fits in the band), which the committed `verdict-promises-layout.e2e.ts` 18.18 reads.
- The arrow takes the prose font, as in the mockup (see the table). If the latin subset of the two faces lacks the glyph U+2192, the browser draws it from the fallback stack (the Landing already prints the same arrow in prose); no file is added.

### Promises (`promise-groups.ts`, Requirement 16.6 to 16.14)

```ts
export type PromiseGroup = { number: string; title: string | undefined; rows: SealEntry[]; counts: { word: string; count: number }[]; open: boolean };
export function groupPromises(entries: readonly SealEntry[], requirements: readonly RequirementTitle[] | undefined): PromiseGroup[];
export function statusWord(entry: SealEntry): string;
export function promiseLegend(entries: readonly SealEntry[]): { status: SealEntry["status"]; count: number; text: string }[];
```

- The group key is the part of the Criterion id before the first dot (the whole id with no dot). Groups follow the order of first appearance. `open` is true when a row has status `unguarded`. Counts follow the order guarded, unguarded, set aside, no bug planted, unrecognised status, and omit zero counts.
- `statusWord`: guarded → "guarded", unguarded → "unguarded", skipped → "set aside", unattacked → "no bug planted", unrecognised → "unrecognised status". The words "skipped" and "no mutant bred" are no longer drawn (the sealed `SealGrid.test.tsx` that fixed them is retired).
- `promiseLegend` has one entry for each status with at least one promise: "guarded: the planted bug was caught", "unguarded: it got through", "set aside: no bug can show it", "no bug planted", "unrecognised status".
- **`SealGrid({ model })` is rewritten but keeps its export, its `SealDrawing` export and the literal `const COLOUR = {…} as const;`.** It draws only from `computeCoverageView(model)` and `model.verdict?.requirements`. It reads nothing else, so the sealed `SealGrid.design.test.tsx` and `criterion-text.test.tsx` models (`{ report: {}, verdict: { coverage }, history: [], mutants: [] }`) still render.
- Markup: `<div className="seal-grid">` holding one `<details className="promise-group" open={group.open}>` per group. The `summary` holds, as separate elements: `<span className="promise-group__number">`, `<span className="promise-group__title">` (omitted without a title), `<span className="promise-group__seals">` with one `SealDrawing` per promise (18px by CSS, `aria-hidden`, no text), and `<span className="promise-group__counts">` with `<span>N guarded</span> · <span className="promise-group__unguarded">1 unguarded</span>`. The `<ul className="promise-group__rows">` holds one `<li className="seal" data-testid="seal-<id>" data-seal="…">` per promise, with the Seal as its first `svg`, `<h3 className="seal__criterion">`, `<div className="seal__body">` (the `<p className="seal__text">` only when the entry has text; for a set-aside promise `<p className="seal__set-aside">Set aside.</p>` then `<p className="seal__reason">`; for an unrecognised status `<p className="seal__reason">` with the raw status), and `<div className="seal__aside">` with `<p className="seal__label" data-status="…">` and, for an unguarded promise, `<ul className="seal__survivors">` of `CreatureLink` at place `sealCreature`.
- `.seal__text` holds the Criterion_Text only and `.seal__reason` holds the reason only (`criterion-text.test.tsx` 15.6 to 15.8 read their whole text). The only links in a row are the survivor links (`SealGrid.design.test.tsx` 13.12 lists them).
- A closed `details` is not hidden from jsdom, so every committed test that queries a row finds it. The `summary` of jsdom has `tabIndex` 0 (checked), so `cross-cutting.test.tsx` 10.6 passes with `summary`.
- The sign of a `summary` (18.19) is a chevron made of CSS and nothing else: the browser marker is removed (`list-style: none`, `::-webkit-details-marker { display: none }`) and a `summary::before` box of 8px by 8px with `border-right: 2px solid var(--mist); border-bottom: 2px solid var(--mist)` is turned by `transform: rotate(-45deg)` (pointing right) while closed and `rotate(45deg)` (pointing down) under `details[open] > summary::before`. It is placed before the number (first in the flex row of the summary). It is a pseudo-element, so it is not an `svg`, an image or a text glyph, it is not in the accessibility tree (no `content` text, so it is hidden from assistive technology), and it carries no `transition` and no `animation`. The `promise-group__number` is therefore the first element of the summary in the DOM.
- `PromisesBlock` draws the heading ("All P promises of the spec", or "The 1 promise of the spec" for P = 1), the line, the legend (`<ul className="promises__legend">`, one `<li>` per status with its Seal and its text), and `SealGrid`. The legend lines of this block and of the claims block share one rule: data font, 14px, `var(--bone-dim)`, `gap: 8px` between a mark and its text, `column-gap: 24px` between two entries (18.19). The Seal in a legend entry stays 18px.

### Claims (`claims.ts`, Requirement 16.15 to 16.19)

```ts
export type ClaimOutcome = "held" | "not-held-others" | "not-held-none" | "unchecked" | "unknown";
export type ClaimRow = { file: string | undefined; name: string; claims: { criterion: string; outcome: ClaimOutcome }[] };
export function buildClaimRows(tests: readonly BaselineTest[]): ClaimRow[];
export function claimsHeading(counts: ClaimCounts): string;
export function claimsSentence(counts: ClaimCounts): string | undefined;
export const OUTCOME_TEXT: Record<ClaimOutcome, string>;     // text of a mark in a row
export const OUTCOME_LEGEND: Record<ClaimOutcome, string>;   // text of a legend entry
```

- The block is drawn when `claimCounts` exists and at least one baseline test has a claim. A row exists for each test that has at least one claim, in list order. The id is split at the first `::` into file and name.
- Outcome mapping: `held` → held; `not-held` with `otherTestsKilledAll === true` → `not-held-others`; any other `not-held` → `not-held-none`; `unchecked`; `unknown-criterion` → `unknown`.
- C is `held + notHeld` and never `total`. Sentence rule (16.16), tried in this order: F = 0; X + Y ≠ F; Y = 0; X = 0; otherwise the two-number form. Each singular form is used if and only if F = 1.
- DOM order of the section (16.19): `h2.verdict__block-heading`, `p.verdict__block-line`, `p.claims__sentence` (when drawn), `ul.claims__legend`, `ul.claims__rows`. `ClaimsBlock.tsx` moves the legend `ul` from after the rows to before them and changes nothing else in the markup. The legend names only the outcomes that at least one row has, as `claimsLegend(rows)` returns them. Its spacing is the rule given under the promises block (`margin: 16px 0 0`), and `.claims__rows` keeps `margin: 16px 0 0`, so the legend is 16px under the sentence and the rows 16px under the legend.
- Markup: `<ul className="claims__rows">` with `<li className="claim">` per row holding `<p className="claim__file">`, `<p className="claim__name">` and `<ul className="claim__marks">`. Each mark is its own `<li className="claim__item" data-outcome="held">` holding `<span className="claim__mark" aria-hidden="true">`, `<span className="claim__id">` and `<span className="claim__outcome">` (visually hidden text). The `li` text is "2.1 did not hold, another test caught the bug" (9 words). This keeps each part in an element of its own among `li`, `p` and `dd` (Requirement 19.10), so no row joins several marks into one long sentence in `cross-cutting.test.tsx` 10.10.
- The shapes are CSS only (`.claim__mark[data-outcome=…]`, 12px by 12px): filled circle, outlined circle, cross (two rotated bars as pseudo-elements), dashed circle, outlined square. They differ by shape and not only by colour (16.18, 18.31). Colours are tokens only (18.22):

  | Outcome | Mark | Mark colour | Criterion id |
  | --- | --- | --- | --- |
  | `held` | filled circle | `var(--verdigris)` | `var(--bone-dim)` |
  | `not-held-others` | outlined circle | `var(--ember)` | `var(--ember)` |
  | `not-held-none` | cross | `var(--ember)` | `var(--ember)`, weight 700 |
  | `unchecked` | dashed circle | `var(--mist)` | `var(--mist)` |
  | `unknown` | outlined square | `var(--mist)` | `var(--mist)` |

- Claim row layout (18.22), three tiers on the same DOM, with `column-gap: 20px; row-gap: 4px; align-items: baseline; padding: 12px 0; border-top: 1px solid var(--rule)` on every tier, and `.claim:last-child { border-bottom: 1px solid var(--rule) }`. The 4px is the row gap of the row and applies only where its parts wrap onto a second row (768px to 1023px and under 768px); it is not a gap between lines inside a part.
  - From 1024px: `grid-template-columns: 200px minmax(0, 1fr) 364px`, the three parts on one line sharing one baseline. At 1280px nothing wraps, so no row gap exists to read.
  - From 768px to 1023px: `grid-template-columns: 200px minmax(0, 1fr)`, the file and the name on the first row and `.claim__marks { grid-column: 2; grid-row: 2 }` under the name. The reason: beside a 364px marks box the name would have 720 − 200 − 364 − 2 × 20 = 116px.
  - Under 768px: `grid-template-columns: minmax(0, 1fr)`, the file, the name and the marks each on their own row, with every `grid-column` and `grid-row` reset to `auto`.
  - `.claim__file` is 14px mist in the data font (200px box, `overflow-wrap: anywhere`). `.claim__name` is 16px in the prose font (18.22, 18.33; `margin: 0`, `color: var(--bone)`, `overflow-wrap: anywhere`) and takes the free width. The two rules are separate, because the one combined rule of today sets both to 14px and the data font. The grid has `align-items: baseline`, so the 14px file and the 16px name share a baseline in the three tiers. `.claim__marks` is a flex wrap box 364px wide (`max-width: 100%`) with `column-gap: 16px` and no row gap of its own. The grid and `min-width: 0` on its items satisfy the successor `shrink-and-scroll.test.ts`.
- The legend is a `<ul className="claims__legend">` of `li`, one per outcome present, each a `span.claim__mark` and a `p.claims__legend-text`, with the legend rule given under the promises block (data font, 14px, bone-dim, 8px between a mark and its text, 24px between two entries). It stays in the data font: the mockup sets it in the data font and it is not in the prose table.
- The sentence `p.claims__sentence` is a prose element like `p.verdict__block-line` (18px, bone-dim). Today one rule styles both in the data font. The two get separate selectors in the prose rule, and `claims__sentence` is added to the table.
- `font-variant-ligatures: none` (18.34) comes from the one rule on `.page[data-screen="verdict"]`, so a test name such as "discount <= subtotal" is drawn as written. No claim rule repeats it.

### Strays (`strays.ts`, Requirement 16.20 to 16.25)

```ts
export const SQUARE_LIMIT = 60;
export const LINK_LIMIT = 6;
export type StrayRow = {
  species: Species; kind: string; total: number; caught: number; gotThrough: number;
  squares: { caught: number; through: number };
  moreSquares: number;
  links: StrayLink[]; moreLinks: number;
  label: string; // accessible name of the squares
};
export type StrayLink = { id: string; name: string; text: string }; // unchanged; strays.ts is not edited
export function buildStrayRows(model: RunModel): StrayRow[];
export function straysHeading(total: number, caught: number): string;
export function twinsSentence(model: RunModel, strayTotal: number): string | undefined;
```

- A counted stray is a mutant with no `requirement` whose state is `killed`, `survivor` or `in-the-dark`. A ghost is never one. S is their number and K the number of killed ones. The block is not drawn when S is 0, and is drawn with or without a Verdict_File.
- Rows: one per species with at least one counted stray, ordered by count from high to low, then in the order of `SPECIES_TABLE` with Unclassified last (the table of `bestiary/species.ts`). The kind text comes from `computeSpeciesLegend(model)`, which already returns `mutationType` for every species present (reuse, no new text table).
- **Limits** (the owner left them open): at most `SQUARE_LIMIT` = 60 squares for one Species and at most `LINK_LIMIT` = 6 links for one Species. Squares: first the caught ones, then the ones that got through. Squares of strays that got through are kept first (at most 60), and the rest of the 60 are caught squares. `moreSquares` is `total − squares.caught − squares.through` and draws the link "R more strays in the plain view" to `#/plain`. Links: only the strays that got through, ordered by file then line, at most 6; `moreLinks` is `gotThrough − links.length` and draws "R more that got through, in the plain view" to `#/plain`.
- Link name: `<Species>, <state word>: <file>:<line>` with the state word from `state-words.ts` ("survived", "no test runs this code"); visible text `<file>:<line>`. These links are plain `<a>` without the class `creature-link`, because `cross-cutting.test.tsx` 10.5 requires every `.creature-link` to hold a state shape. Their `href` is built in `StraysBlock.tsx`, which imports `mutantHash` from `bestiary/mutant-hash.ts` (free of `react`, as `card.ts` already uses it) and writes `href={mutantHash(link.id)}` (16.24). It no longer builds `#/mutant/${id}` by hand, which left an id with `/`, `::` or a space unencoded. `StrayLink` and `strays.ts` are not changed, so `strays.test.ts` and `strays.property.test.ts` are untouched.
- `twinsSentence` returns "StrykerJS counts D: it made X of these changes twice." only when the Verdict_File has `strykerCounts` and `mutantCounts`, `twinsMerged` is not 0, and `strykerCounts.total === S + twinsMerged`.
- The note (16.20, 16.21): under the heading and the first line the block draws one paragraph, `<p className="strays__note">One square per stray, grouped by species.</p>`. WHEN `twinsSentence` returns a text, the paragraph continues with `{" "}<span className="strays__twins">{twins}</span>`, so the second sentence is one `span.strays__twins` inside the same paragraph after one space, and the `p` is no longer the third paragraph `p.verdict__block-line.strays__twins` of today. `.strays__note` is 14px in `var(--bone-dim)`, `margin: 16px 0 0` (the mockup puts 16px between the line and the note), in the prose font. The `span` takes everything from its paragraph; `.strays__twins` keeps a rule with no declaration of its own beyond `color: inherit` so that `class-rules.test.ts` finds its selector.
- Markup: `<ul className="strays__rows">`; `<li className="stray-row">` holds, in order, `<div className="species-legend">` (only the `Creature`, place `speciesLegend`, so the `svg` is 96 by 96 and CSS scales it to 48), `<div className="stray-row__name">` with `<p className="stray-row__species">` and `<p className="stray-row__kind">`, `<div className="stray-row__marks">` holding `<div className="stray-row__squares" role="img" aria-label="<Species>: K' of N' caught, G got through">` with empty `<span className="stray-square" data-state="caught|through">` children (the Squares that got through come last), then one `<div className="stray-row__under">` (the one new wrapper of 18.23) holding `<p className="stray-row__through-line"><span className="stray-row__through">2 got through</span></p>` (only when G is at least 1) and the `<div className="stray-row__links">` of the `<a>` links and the two "R more" links, and last `<p className="stray-row__count">34 of 36 caught</p>`. The wrapper sits inside `.stray-row__marks`, so the four children of the row stay `species-legend`, `stray-row__name`, `stray-row__marks`, `stray-row__count`, which `StraysBlock.test.tsx` 16.22 lists. The wrapper is drawn when the row has a through-line, a link or an "R more" link, as the links `div` is today. The accessible name of the group is the `aria-label` (16.23). With `role="img"` the Squares are presentational, so they need no label of their own and hold no text.
- Square colours (16.23): a caught Square is filled with `var(--mist)`; a Square that got through is filled with `var(--ember)`. Neither has an outline of a different colour. The state does not rest on colour: the through-line and the `aria-label` state it (18.31).
- Stray row layout (18.23): `display: flex; flex-wrap: wrap; align-items: center; column-gap: 18px; row-gap: 8px; padding: 12px 0; border-top: 1px solid var(--rule)`, and `.stray-row:last-child { border-bottom: 1px solid var(--rule) }`. Parts: the drawing 48px; `.stray-row__name` a 330px box (`flex: 0 0 330px`), with the Species name in the display font at 22px, line height 1.2, directly above the kind at 14px in `var(--bone-dim)`, with no gap between the two (both `p` have `margin: 0`; the 8px of this row is its row gap, not a gap between the name and the kind); `.stray-row__marks` (`flex: 1 1 auto; min-width: 0`) with the Squares first, each 10px by 10px with `gap: 3px`, and under them `.stray-row__under` (`display: flex; flex-wrap: wrap; align-items: center; column-gap: 16px; row-gap: 0; margin-top: 4px`), so the line "G got through" and the links of the Species share one wrapping line with 16px between them and the line keeps its place 4px under the Squares (18.23). `.stray-row__links` inside it is `display: contents`, so each link is a flex item of the under-row and wraps alone. `.stray-row__through-line` is `margin: 0; display: flex; align-items: center; min-height: 44px`, so its box is as high as a link and its top is the top of the under-row. This matters because the committed `verdict-strays-layout.e2e.ts` 18.23 measures the top of `p.stray-row__through-line` against the bottom of the Squares and expects 4px; with `align-items: center` and a short line the box would sit about 11px lower. The line and the links share a centre line, which the new `verdict-polish-layout.e2e.ts` reads; `.stray-row__count` at the right (`white-space: nowrap`, data font 14px). The through-word is `var(--ember)` and bold, each stray link has `min-height: 44px` (`display: inline-flex; align-items: center`). Below 768px the row stacks in one column. The 8px row gap separates the wrapped parts of one row (below 768px) and is nothing else; at 1280px the parts do not wrap, so the browser test at that width reads no row gap. The Squares wrap inside `.stray-row__marks` (`flex-wrap: wrap`), at most 60 for a Species.
- No ancestor has the class `strays-strip`, so `creature-sizes-table.test.ts` gives the drawing the `speciesLegend` size (96).

### Foot (`foot.ts`, Requirement 16.26, 21.5)

```ts
export function footLines(verdict: Verdict | undefined): { sentence: string | undefined; tools: string | undefined };
export function runFileLinks(origin: RunOrigin, hasVerdict: boolean, historyLength: number, base: string): { label: string; href: string }[];
```

- The sentence "A guarded promise means its planted bug was caught. It does not prove the promise." is drawn when the coverage list holds at least one entry. The tools line joins the parts that exist with " · ": engine, stryker, vitest, typescript, node (each a non-blank text) and `seed <n>` (0 included). It does not name the date, which is in the run line.
- `runFileLinks` returns "verdict.json" (when the Verdict_File exists), "mutation-report.json", and "history.jsonl" (when the History_File holds at least one record). `href` is `${base}demo/${origin}/${name}`, with `base` normalised to end in "/". The component passes `import.meta.env.BASE_URL`, the same source as `fetchDemoRun`. No `http` literal is written.
- The foot is `<footer className="verdict__foot">` holding `<p className="verdict__foot-note">`, `<p className="verdict__foot-tools">` and, only when the origin is set, `<p className="verdict__foot-files">The files of this run:</p>` followed by the `<a>` links in a `<ul>`.

### Without a Verdict_File (criterion 14.3)

The Verdict draws the `<h1>` "Mutants that survived the tests", `<p className="verdict__no-verdict">no verdict file was loaded</p>` and the stray block. It draws none of the run line, the switch, the Lead, the Figures, the Card, the checks, the promises, the claims and the foot. The existing sealed message text is kept word for word.

## Verdict composition (Requirement 18)

### DOM order and wide layout

```text
header (ScreenFrame)            mark, h1, nav
main.page__main
  div.verdict__head             p.verdict__run-line, div.verdict__switch (when origin)
  div.verdict__area[data-card]  article.verdict__card (when chosen)
                                div.verdict__left  p.verdict__lead, dl.verdict__figures
  section.checks                (when buildChecks)
  section.promises
  section.claims                (when drawn)
  section.strays
  footer.verdict__foot
```

The DOM is the narrow order of Requirement 18.6 and 21.4: headline, run line, switch, card, lead, figures, blocks. One new wrapper, `.verdict__left`, holds the lead and the figures. It keeps their document order, and it lets the 22px between them differ from the 28px row gap between the card and the left column. `.verdict__area[data-card="true"]` is drawn only when a card exists.

| Selector (all under `.page[data-screen="verdict"]`) | Rule |
| --- | --- |
| `.page` | `padding-left/right: 48px` from 1024px, `24px` from 768px, `16px` below; `padding-bottom: 96px` from 768px, `56px` below. The unscoped `.page` rules are not touched. |
| `.page__title` | display font, weight 400, `clamp(36px, 4.2vw, 54px)`, line height 1.06, bone. At 1280px it takes one line (a measurement; see "Conflicts"). |
| `.page__main` | `gap: 0; margin-top: 10px` (the run line is 10px under the `<h1>`) |
| `.verdict__head` | flex row, wrap, `justify-content: space-between`, `gap: 8px 24px`; column below 768px |
| `.verdict__area` | grid, one column, `row-gap: 28px`, `margin-top: 24px`. From 1024px with `[data-card="true"]`: `grid-template-columns: minmax(0, 1fr) minmax(520px, 1.3fr); column-gap: 48px`, `.verdict__card { grid-column: 2; grid-row: 1 }` and `.verdict__left { grid-column: 1; grid-row: 1 }`, both `align-self: start`. Without a card the left column spans the full width. |
| `.verdict__left` | grid, `row-gap: 22px` |
| `.verdict__figures` | grid, `repeat(2, minmax(0, 1fr))` from 768px and one column below, `column-gap: 24px`, `border-top: 1px solid var(--rule)`; `.verdict__figure` `padding: 14px 16px 14px 0`, `border-bottom: 1px solid var(--rule)`; the wide entry `grid-column: 1 / -1` |
| `.verdict__figure` | flex wrap, `align-items: baseline`, `column-gap: 22px; row-gap: 6px` (the wide entry `row-gap: 4px`); the `dt` takes `flex: 0 0 100%`; a `dd` value is a flex row with `column-gap: 8px`; the note is one more value of the row (18.9, 18.11, see "Figures") |
| `.verdict__figure-number` | data font, weight 700, 30px, line height 1.1 (20px in the wide entry); tone by `data-tone` (verdigris, ember, bone) |
| `.verdict__card` | 1px rule border, 4px radius, plate background, 20px padding, flex wrap `gap: 16px 24px` from 768px, column below |
| `.specimen__plate` | scoped override: no padding or background of its own (the double frame is `.verdict__card .creature` wrappers: outer 1px rule border, 4px padding, ink background; inner 1px rule border, 8px padding), `max-width: 200px`; its `svg` is `width: 200px; height: 200px` by CSS |
| `.seal__drawing` | scoped: `28px` in the card head, `18px` in a summary, `20px` in a row, `18px` in the legend |
| `.checks`, `.promises`, `.claims`, `.strays` | `margin-top: 80px`; heading `clamp(28px, 3.1vw, 40px)`, line height 1.1, display font, bone; line 18px / 1.5 bone-dim 8px under the heading; content 16px under the line |
| `.checks__band` | flex wrap, 1px rule border, 4px radius; `.checks__band > li { display: flex; flex-wrap: nowrap; align-items: baseline; column-gap: 10px; flex: 1 1 230px; min-width: 0; padding: 14px 18px }`; arrow, number and caption on one baseline, the caption `flex: 1 1 0; min-width: 0`; numbers 26px data font bold (18.18) |
| `.seal-grid` | one column by default; from 1024px `repeat(auto-fit, minmax(min(520px, 100%), 1fr))`, `column-gap: 40px` |
| `.promise-group > summary` | flex wrap, `align-items: center`, `min-height: 56px`, `padding: 6px 0`, `gap: 6px 14px`, 1px rule above; the number in the data font 14px mist; the title display 22px, line height 1.2; Seals 18px with `gap: 3px` in one box, `flex: none`, `max-width: 100%`, and with more than 12 promises the box wraps without widening the page; the counts at the right (`margin-left: auto`), data font 14px, the unguarded part ember and bold; the chevron is `summary::before` (see "Promises") |
| `.promises__legend`, `.claims__legend` | data font 14px `var(--bone-dim)`; `li` is `display: flex; align-items: center; gap: 8px`; the list is a flex wrap with `column-gap: 24px` |
| `.seal` | row of Section 18.21: 12px/26px padding, 1px rule above, Seal 20px, id 34px wide, text 18px in the display font (`.seal__text` keeps IM Fell English, see conflict 25; code parts keep the data font), status word right |
| `.claim` | from 1024px a grid `200px minmax(0, 1fr) 364px` (file, name, marks on one baseline); from 768px to 1023px a grid `200px minmax(0, 1fr)` with the marks in the second column under the name; under 768px one column. `column-gap: 20px; row-gap: 4px` (the row gap applies only where the parts wrap onto a second row), `align-items: baseline`, 12px padding above and below, a 1px rule above each row and under the last; marks 12px with `column-gap: 16px`; the file is 14px in the data font and the name 16px in the prose font, on one baseline (see "Claims") |
| `.stray-row` | flex, `column-gap: 18px; row-gap: 8px` (the row gap applies only when the parts wrap), `align-items: center`, 12px padding above and below, 1px rule above each row and under the last; drawing 48px, name box 330px with the kind directly under the name (no gap), Squares 10px with 3px gaps; under them `.stray-row__under` (4px above it) holds the line "G got through" and the links on one wrapping line with 16px between them, links 44px high; count at the right without wrapping; one column below 768px (see "Strays") |
| `.page[data-screen="verdict"]` | `font-variant-ligatures: none` on the screen root, once (18.34); the prose rules of the table below are scoped under the same selector |
| `.verdict__foot` | `margin-top: 48px; padding-top: 18px; border-top: 1px solid var(--rule)`, 14px |

Every font size is `px`, `rem` or `clamp(<px>, <vw>, <px>)` of at least 14px (`layout-rules.test.ts` 10.4 reads these; `toPx` takes the smallest `px` argument of a `clamp`). No colour is written outside `tokens.css` (`no-raw-colour.test.ts`). No `box-shadow`, `filter`, gradient or `url(` is used. No transition or animation is declared (18.30), and the sign of a `details` turns with `transform` only.

### Creature and Seal places

| Drawing | Where | Place and size | Scaled by CSS to |
| --- | --- | --- | --- |
| Seal of a row, a summary, the card head, the legend | `SealDrawing`, class `seal__drawing` | attributes 64 by 64 | 20, 18, 28, 18 px |
| Creature of the card | inside `.specimen__plate` | `specimenPlate` (320 by 320) | 200 px |
| Surviving planted bug of a row | `CreatureLink` inside `.seal__survivors` | `sealCreature` (56) | as today |
| Species drawing of a stray row | `Creature` inside `.species-legend`, no `.strays-strip` ancestor | `speciesLegend` (96) | 48 px |

`creature-sizes-table.test.ts` stays sealed. It requires that every `svg` other than `svg.creature-link__shape` has the width and height of its place, that the Verdict draws at least one `sealDrawing`, one `sealCreature` and one `speciesLegend` creature, and that `CREATURE_SIZES` is unchanged. The fixture run has an unguarded promise with a survivor (`2.1`, `m6`) and counted strays (`m1` to `m4`), so all three are present. The marks, the squares, the arrows and the `details` sign are not `svg`.

### Prose classes of the Verdict

The mockup sets these elements in the prose font. Every class of this table gets `font-family: var(--font-prose)` in a rule scoped under `.page[data-screen="verdict"]`, at weight 400, except `verdict__card-cta` at 600 (Requirement 18, criterion 33; Requirement 19, criterion 6). The selector is always the scope followed by the class (for example `.page[data-screen="verdict"] .verdict__lead`), never a bare class. No rule uses the `font` shorthand. Each element has its own class, so a later change is style rules only. This is the one table.

The table was checked against the mockup by one rule: an element is prose when the mockup gives it no `font-family` of its own, because the page root there is IBM Plex Sans; it is not prose when the mockup sets the data or display font on it. By that rule the previous table had two faults, both fixed below: `seal__set-aside` is removed (the mockup sets "Set aside." in the data font, and the committed row markup keeps it in its own `p`), and `claims__sentence` and `checks__arrow` are added (the mockup draws the claims sentence inside the block line, and the arrow without a font). Elements the mockup sets in the data font are not in the table and keep `var(--font-data)`: the run line, the switch, the labels and numbers of the Figures, the state text and the id line of the Card, `verdict__card-where`, the proof table, the terms and "Tests that failed" of the Card, the legends of the promises and of the claims, the number and the counts of a `summary`, the id and the status word of a row, "Set aside.", the file and the marks of a Claim row, "G got through", the stray links, the count of a Stray row and the tools line. The foot has no mockup: `verdict__foot-note` follows 18.24 and `verdict__foot-files` is a sentence like it.

| Class | Element | Mockup size and colour |
| --- | --- | --- |
| `verdict__lead` | the Lead paragraph | 18px, bone-dim |
| `verdict__figure-caption` | caption of a figure number | 14px, bone-dim |
| `verdict__figure-note` | "P % of its own changes caught", "P property, E example" | 14px, bone-dim |
| `verdict__card-note` | the line of 15.2 and 15.3 | 14px, bone-dim |
| `verdict__card-cta` | text of "Open the autopsy" | 16px, weight 600, ink on bone |
| `verdict__card-bug` | the description of the planted bug | 16px |
| `verdict__block-line` | the line under a block heading (checks, promises, claims, strays) | 18px, bone-dim |
| `checks__arrow` | the arrow between two numbers (hidden from assistive technology) | 14px, mist |
| `checks__caption` | caption of a check number | 14px, bone-dim |
| `checks__note` | the sentence under the band | 14px, bone-dim |
| `claims__sentence` | the one sentence under the line of the claims block | 18px, bone-dim |
| `seal__reason` | the reason of a set-aside promise | 14px, bone-dim |
| `claim__name` | the name of a test | 16px |
| `stray-row__kind` | the kind of change of a Species | 14px, bone-dim |
| `strays__note` | "One square per stray…" and, inside it, the twins sentence in `span.strays__twins` | 14px, bone-dim |
| `verdict__foot-note` | the first sentence of the foot | 14px, bone-dim |
| `verdict__foot-files` | "The files of this run:" | 14px, bone-dim |

Titles keep the display font (the `<h1>`, block headings, `seal__text` (conflict 25), `promise-group__title`, `stray-row__species`, `verdict__card-text`). Numbers, labels, ids, file names, status words and the tools line keep the data font. No new font file and no new weight is requested: the faces 400 and 600 that the Landing loads cover the table, and `verdict__card-cta` is the only weight 600. Because IBM Plex Sans is narrower than JetBrains Mono (about 0.5em against 0.6em per character), every height of Requirement 18 stays met; the larger `claim__name` (16px against 14px) and the note margin are the only places that can add height, and `verdict-pages.e2e.ts` measures the page heights (4000px and 8600px) and the first screen. IF it fails, the task stops and names the measure (see "Conflicts", item 36).

The Landing rules and `landing-prose-font.e2e.ts` stay unedited. The classes of this table are not in the Landing lists, and a Verdict rule is scoped under another screen, so the Landing lists, weights and requests keep their results. The committed `test/styles/prose-font.test.ts` does clash (its first test accepts only the Landing scope), so the Verdict rules are written after that file is retired and replaced by `test/styles/prose-font-scope.test.ts`.

### Words that carry their own style

A word with its own colour is a `span` with its class, inside an element found by class, role or `data-testid`. A component test reads the `textContent` of that element.

| Element (read by) | Coloured word | Class and attribute |
| --- | --- | --- |
| `p.verdict__run-line` | the spec name (bone, bold) | `span.verdict__spec-name` |
| `p.verdict__card-state` | "survived" (ember, bold) | `span.verdict__card-state-word[data-state]` |
| `dd` of a figure | the number (tone) | `span.verdict__figure-number[data-tone]` |
| `span.promise-group__counts` | "1 unguarded" (ember, bold) | `span.promise-group__unguarded` |
| `li.claim__item` | the mark and the id, by outcome: held verdigris mark and bone-dim id; not held ember mark and ember id (bold when no test caught it); not checked and not in the spec mist mark and mist id (18.22) | `span.claim__mark`, `span.claim__id`, `[data-outcome]` on the `li`; colours are tokens only, set by `[data-outcome]` rules |
| `div.stray-row__squares` (`role="img"`) | each Square: caught mist fill, got through ember fill (16.23). No text in a Square | `span.stray-square[data-state="caught\|through"]`; the state is told by the `aria-label` and the through-line (18.31) |
| `p.stray-row__through-line` | "2 got through" (ember, bold) | `span.stray-row__through` |
| `p.strays__note` | the twins sentence, a second sentence of the same paragraph after one space; it has no colour or weight of its own | `span.strays__twins` |
| `p.seal__label` | the status word (ember, bold when unguarded) | `data-status` on the `p` itself (one text, no span) |

The `<h1>` and every sentence of a block are one text in one element. Only the elements named above carry a coloured word.

## Correctness Properties of Group 3

*A property is a characteristic or behavior that should hold true across all valid executions of a system, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

These properties continue the numbering of the Landing properties (1 to 14). The bar (Requirement 13) has ten combinations and is tested exhaustively by examples, not by a property.

### Property 15: The headline is consistent with the counts

For any Run_Model, `plantedCounts` gives `caught <= total` and `gotThrough = total - caught`, and `verdictHeadline` prints the digits of `caught` and `total` and, when `gotThrough >= 2`, of `gotThrough`, uses "planted bug" in the singular if and only if `total` is 1, and gives the same text for the same Run_Model.

**Validates: Requirements 14.1, 14.2, 14.5**

### Property 16: Figures add up

For any Run_Model, the parts of the entry "K caught in all, planted bugs and strays" add up to K, the entry "Promises" adds up to the length of the coverage list, and the "caught" and "got through" numbers of the entry "Planted bugs" add up to `total`.

**Validates: Requirements 14.9, 14.11**

### Property 17: The numbers of the check band never grow

For any `mutantCounts.spec` with seven non-negative integers whose sum A is at least 1, `buildChecks` returns four integers, the first equal to A, each at most the one before it and at least 0.

**Validates: Requirements 16.4, 16.5**

### Property 18: Promise groups partition the coverage list

For any coverage list, the rows of the groups number exactly the entries of the list, every entry is in exactly one group, the counts of each summary add up to the rows of its group, and the counts of the legend add up to the length of the list.

**Validates: Requirements 16.8, 16.13**

### Property 19: Strays add up

For any Run_Model, the squares of all rows plus the sum of `moreSquares` equal S, the numbers N' of the rows add up to S, the numbers K' add up to K, no row has more than 60 squares or more than 6 links, and every stray that got through has a square or is counted in `moreSquares`.

**Validates: Requirements 16.22, 16.23, 16.24, 16.25**

### Property 20: The card names the first promise that has a bug that got through

For any coverage list, mutants and timeline, `chooseCard` returns case 1 if and only if some unguarded promise has a survivor or a planted bug in the dark, names the first such promise in coverage order and its first survivor (or, with none, its first planted bug in the dark); otherwise it returns case 2 if and only if no promise is unguarded and the last of two or more timeline entries newly killed a planted bug of a guarded promise; otherwise it returns nothing.

**Validates: Requirements 15.1, 15.7**

### Property 21: The claims sentence follows the first matching rule

For any `claimCounts`, `claimsSentence` is chosen by the first matching rule of criterion 16.16 in the order F = 0, X + Y not equal to F, Y = 0, X = 0, otherwise both; it prints only the numbers F, X and Y, uses the singular if and only if F is 1, and has at most 20 words.

**Validates: Requirements 16.15, 16.16**

### Property 22: The origin follows the last successful load

For any sequence of load events (successful demo loads of either name, successful file loads, failed loads), the state after each event has the Run and the origin of the last successful load, with an absent origin after a file load, and a failed load leaves the state equal to the one before.

**Validates: Requirements 21.1, 21.2, 21.8**

### Property 23: The percent is the exact half-up value

For any integers 0 <= D <= T with T >= 1, `formatPercent(D, T)` matches `^\d+\.\d$` and equals 100 × D / T rounded half up to one decimal, computed with exact integer arithmetic.

**Validates: Requirements 14.9**

### Property 24: The run time is read only from the stated form

For any string, `formatRunTime` returns `YYYY-MM-DD, HH:MM UTC` for `YYYY-MM-DDTHH:MM`, with optional seconds and fraction, followed by `Z`, with the same digits as the input, and returns `undefined` for every other string.

**Validates: Requirements 14.6**

Reflection: Property 16 and Property 18 are kept apart because they guard different functions with different partitions. Property 15 holds the arithmetic of the headline, and the exact text of each branch is an example test. Property 19 states the law of the owner's message ("the squares of the rows add up to S"). Property 17 states the law "the numbers of the band never grow". Property 22 covers the pure reducer, and the App test covers the wiring.

## Error handling (Group 3)

| Condition | Handling |
| --- | --- |
| No Run | The Verdict is not drawn. `App` already shows the Landing with "no run is open". |
| Run without a Verdict_File | `<h1>` "Mutants that survived the tests", "no verdict file was loaded", the block "strays" (14.3) |
| `T = 0` | `<h1>` "No planted bug was counted." with no second sentence; the Lead is drawn only if S1 or S2 exists; the Card is absent |
| Optional field absent (`mutantCounts`, `strykerCounts`, `baselineTests`, `claimCounts`, `requirements`, `metadata.timestamp`, `witnesses[id]`, `description`) | The part that needs it is not drawn. No placeholder (Requirement 14 preface) |
| A requirement title is missing | The group `summary` omits the title; the Card says "Requirement <n>" |
| A witness is absent for the Card's bug | "The proof" is not drawn |
| `timestamp` does not match the stated form | The time part of the run line is not drawn |
| An unknown status | The row says "unrecognised status", the raw status is in `.seal__reason` |
| A failed demo fetch from the switch | The Landing shows the error (existing); the previous Run and origin stay |

## Testing strategy (Group 3)

Example tests are `*.test.ts(x)` and property tests `*.property.test.ts`, with the fixed seed of `test/setup.ts`. Every test name starts with the criterion id. Each property test carries `// Feature: bestiary-story, Property <n>: <title>`. Every component test reads a sentence with `textContent` of an element found by class, role or `data-testid`, never with `getByText` on the whole sentence.

| File (all new) | Guards |
| --- | --- |
| `test/app/bar-links.test.ts`, `ScreenFrame.bar.test.tsx` | 13.1 to 13.11, 15.11 (rewritten) |
| `test/app/run-state.test.ts`, `run-state.property.test.ts` (P22), `run-origin.test.tsx` | 21.1, 21.2, 21.8 |
| `verdict/planted.test.ts`, `headline-text.test.ts`, `headline-text.property.test.ts` (P15) | 14.1 to 14.5: singular, T = 0, N = 0, 1, many |
| `verdict/run-line.test.ts`, `run-line.property.test.ts` (P24) | 14.6 |
| `verdict/lead.test.ts` | 14.7, 14.8 |
| `verdict/figures.test.ts`, `figures.property.test.ts` (P16, P23) | 14.9 to 14.11 |
| `verdict/card.test.ts`, `card.property.test.ts` (P20), `PromiseCard.test.tsx` | 15.1 to 15.8 |
| `verdict/checks.test.ts`, `checks.property.test.ts` (P17), `ChecksBlock.test.tsx` | 16.1 to 16.5 |
| `verdict/promise-groups.test.ts`, `promise-groups.property.test.ts` (P18), `SealGrid.groups.test.tsx` | 16.6 to 16.14 |
| `verdict/claims.test.ts`, `claims.property.test.ts` (P21), `ClaimsBlock.test.tsx` | 16.15 to 16.19 |
| `verdict/strays.test.ts`, `strays.property.test.ts` (P19), `StraysBlock.test.tsx` | 16.20 to 16.25 |
| `verdict/foot.test.ts`, `VerdictFoot.test.tsx` | 16.26, 21.5, 21.6 |
| `verdict/state-words.test.ts` | the four words equal those drawn by `CreatureLink` |
| `screens/Verdict.screen.test.tsx` | order of blocks, one `h1`, no verdict file, document order of 18.6 and 21.4, Tab reachability of every `summary` and link |
| `screens/Verdict.forbidden-words.test.tsx` | 19.8 over the visible text of the committed fixture and the two demo runs |
| `screens/Verdict.sentences.test.tsx` | 19.10 each part is in an element of its own among the allowed list; no sentence over 20 words; no `!` |
| `screens/Verdict.status-not-colour.test.tsx` | 18.31: each pair of statuses differs in text or in markup other than colour. Seals: the shape (element list and attributes, colours replaced by one placeholder). Claim marks: the `data-outcome` shape rules and the outcome text. Squares, which differ in colour only: the text. The test reads the line "G got through" and the `aria-label` of the group of Squares (`role="img"`, "<Species>: K' of N' caught, G got through"), and checks that two rows with different G have different labels. Figures: the words |
| `screens/Verdict.title.test.ts` | **stays unchanged** |
| `verdict/ClaimsStrays.polish.test.tsx` (new, one file, no committed test edited) | `16.19` the children of `section.claims` are heading, line, sentence, `ul.claims__legend`, `ul.claims__rows` in that order, and the legend `li` count equals the outcomes present; `16.20` `section.strays` has `p.strays__note` as its second `p`, its text is exactly "One square per stray, grouped by species." and it holds no `.strays__twins` without twins; `16.21` with twins the note is that sentence, one space, then `span.strays__twins` holding the twins sentence as its only child element, and `.strays > p` is still two paragraphs; `16.24` each stray link `href` equals the literal hand-worked route of its id, including an id with `/`, `::` and a space (for the id `a/b::c d`, `#/mutant/a%2Fb%3A%3Ac%20d`), and a plain id gives `#/mutant/c` |
| `styles/prose-font-scope.test.ts` (new, written after the second deletion) | 8.2, 8.6, 10.5, 10.6 (the seven rules of the retired file, kept) and 18.33, 18.34; see "Retirement map" |
| `styles/*` successors, below | 19.7, 19.12, 19.16, 20.6 |
| `e2e/*` below | 17, 18, 20.7, 20.9 |

`strays` and `claims` property generators build Run_Models by hand (same style as `test/bestiary/counts.property.test.ts`) so they do not depend on a fixture.

## Retirement map (Requirement 20)

The first task of the group deletes the 14 files of Requirement 20.1 and nothing else. Every test of each file maps to the criterion that replaces it, or to "behaviour gone". Successor files are new, and each test name starts with the criterion id.

The style rules of the retired classes (`WhoKilledPanel`, `StraysStrip`, `SpeciesLegend` and the classes only they used, for example `.who-killed`, `.strays-strip`, `.verdict__columns`, `.verdict__seals`) leave the style sheets in task 18.1, not in the deletion commit, because the deletion commit holds only deletions of test files (Requirement 20, criterion 1). The commit body of task 18.1 says that the rules of the retired classes leave the style sheets with their components, and names them (Requirement 19, criterion 5). The rules that a sealed test still reads stay (`.species-legend`, `.seal`, `.seal[data-seal=…]`, `.specimen__plate`, `.hunt__timeline`, `.table-scroll`).

### Second deletion: `test/styles/prose-font.test.ts` (Requirement 20, criteria 1, 2 and 10)

The first deletion task keeps its 14 files and does not touch this one. `test/styles/prose-font.test.ts` (7 tests, criteria 8.2, 8.6, 10.5 and 10.6) is retired by its own deletion-only task, with its own commit whose body names the file and those four criteria. That task comes after the Verdict is rebuilt (the components, the composition and the numbers tests) and before the first rule that uses `var(--font-prose)` under `.page[data-screen="verdict"]`. The reason for the order is that the first test of the file accepts a `var(--font-prose)` rule only when its selector starts with the Landing scope, so it would fail on the first Verdict rule. `npm run check` passes with that commit applied (20.3). The successor `test/styles/prose-font-scope.test.ts` is created in the next task, and it keeps every rule of the retired file, with the one change of 20.10: the scope is `.page[data-screen="<screen id>"]` of a screen and never a bare class.

| Retired test (all 7) | Replaced by, in `prose-font-scope.test.ts` |
| --- | --- |
| 8.2 every class of the Plex list gets `var(--font-prose)` under the Landing scope, and no bare-class rule uses it | `8.2 every class of the Landing Plex list …` (same lists, same selectors) and `8.2 every rule that uses var(--font-prose) is scoped under .page[data-screen=landing] or .page[data-screen=verdict] and under no bare class` |
| 8.2 the mono and display classes keep `var(--font-data)` and `var(--font-display)` | `8.2 the Landing mono and display classes …` (same lists) and `18.33 the titles keep var(--font-display) and the data-font classes of the Verdict keep var(--font-data)`, by a hand-written list of the classes named under "Prose classes of the Verdict" |
| 8.2 weights 400 and 600, and the 700 of the Caught line | `8.2 weights …` (unchanged) and `18.33 every Verdict prose rule is weight 400, and verdict__card-cta is 600` |
| 8.2 no rule uses the `font` shorthand | `8.2 no prose rule uses the font shorthand`, over the Landing and Verdict rules |
| 8.6 `--font-prose` ends with `sans-serif` | `8.6 the --font-prose value ends with sans-serif` |
| 10.5 no hex, rgb, hsl, gradient, shadow, filter or `url(` in a prose rule | `10.5 …`, over all prose rules |
| 10.6 no font size under 14px in a prose rule | `10.6 …`, over all prose rules |

It adds two checks of its own: `18.33` every class of the table "Prose classes of the Verdict" has a rule `.page[data-screen="verdict"] .<class>` with `font-family: var(--font-prose)` (a hand-written list in the test, not read from this document); `18.34` one rule whose selector is exactly `.page[data-screen="verdict"]` declares `font-variant-ligatures: none`. The test names start with the criterion id. The Landing lists in it are copied from the retired file without change.

### Verdict and its parts

| Retired test | Replaced by |
| --- | --- |
| `Verdict.test.tsx` 6.1 headline, seals, who-killed panel, strays, species legend | `Verdict.screen.test.tsx`: 14.1 headline; 16.6 promises; 16.20 strays. The panel, the legend and the strip: behaviour gone |
| 6.13 a creature opens the Specimen | `Verdict.screen.test.tsx`: 15.4 (link "Open the autopsy"), 16.12 (survivor link in a row), 16.24 (stray link) |
| 6.14 without a Verdict_File | 14.3 |
| 10.11 one `h1` and the document title | 14.1, and the sealed `cross-cutting.test.tsx` 10.11 and `ScreenFrame.test.tsx` |
| `Verdict.design.test.tsx` 13.6 `h1` "N monsters disagree" | 14.1 (the text is replaced) |
| 13.6 no Verdict_File `h1` | 14.3 |
| 13.10 four `.count` items | 14.9 (Figures replace them; `<Headline>` stays and keeps its sealed `Headline.test.tsx`) |
| 13.20 two `.button` actions | behaviour gone ("Release the hunt" and "Plain table view" leave). The History and Plain view links are in the bar, 13.1 |
| 13.9 run bar facts, no fact when absent, blank omitted | 14.6 (run line), 16.26 (tools line), 19.9; blank and absent parts are omitted |
| 13.9 lead paragraph and two-column area | 14.7, 14.8, 18.4 |
| `SealGrid.test.tsx` 6.2 id on each seal | 16.10 |
| 6.3 guarded, closed, "guarded" | 16.10, 16.11 |
| 6.4 unguarded, cracked, survivor links | 16.10, 16.12 |
| 6.5 unattacked "no mutant bred" | 16.11: the word is now "no bug planted" |
| 6.6 skipped with its reason | 16.11, 16.12: the word is now "set aside" |
| 6.7 unrecognised | 16.11, 16.12 |
| 6.16 seal count equals coverage length | 16.13 (Property 18) |
| `StraysStrip.test.tsx` 6.10 60 creatures, no link at 60 | 16.23: 60 squares, no overflow link at 60 or fewer |
| 6.11 61 strays, "N more", link to the plain view | 16.23: "R more strays in the plain view" |
| 6.11 order by status, file, line | 16.24: links of strays that got through, by file then line |
| 6.10 leaves out Mutants tied to a Criterion | 16.20, 16.25 |
| `StraysStrip.design.test.tsx` 13.14 at most 60 creatures at the strays place | behaviour gone: the strip and the `straysStrip` place leave the Verdict (the table `CREATURE_SIZES` is unchanged) |
| 6.10 the strip is a list of creature links | behaviour gone |
| `WhoKilledPanel.test.tsx` 6.8 four groups with counts, zero included | 14.9: the entry "K caught in all": "with no test named" only when not 0 |
| 6.9 an open group lists its mutants | behaviour gone |
| 6.9 an empty group says "no mutants in this group" | behaviour gone |
| 6.15 the sum of the counts equals the killed with a class | 14.11 (Property 16) |
| `WhoKilledPanel.design.test.tsx` 13.13 bar widths (three tests), label and count on one line | behaviour gone: the bars and their one runtime `style` leave |
| `SpeciesLegend.test.tsx` 6.12 only the species present | 16.22 (rows for species with counted strays only; the Oathbreaker has no row) |
| 6.12 omits a species whose only mutants are not counted | 16.22 (a ghost is never counted) |
| 6.12 the count of each species | 16.22 "K' of N' caught" |
| 6.12 body description and mutation type | 16.22 shows the mutation type; the body description is gone |
| 6.12 a plain note without mutants | 16.20: the block is not drawn when S is 0 |
| `SpeciesLegend.design.test.tsx` 13.14 creature at the legend size, name, description, type, count | 16.22 and 19.4 (`.species-legend` at `speciesLegend`) |

### Frame and general rules

| Retired test | Replaced by |
| --- | --- |
| `ScreenFrame.current-page.test.tsx` 15.11 Plain view is current on the Plain_View | `ScreenFrame.bar.test.tsx` `15.11 …` (13.3) |
| 15.11 ×4, on the other screens Plain view has no `aria-current` | 13.3, 13.4: Verdict and History are current on their screens; the Landing and Specimen mark none |
| 15.11 the style sheet marks the current link by weight and a thicker underline | `15.11 …` plus 17.6: weight at least 600, `text-decoration-thickness`, and a 2px bottom border |
| `inline-style.test.ts` 13.24 every `style` is marked | `styles/no-inline-style.test.ts`: no `style=` attribute in any source under `apps/viewer/src` (19.15). The scanner `inlineStyleUses` and its two scanner self-tests are kept |
| 13.24 only the bar width computes a style | behaviour gone: the list of users must now be empty |
| 13.24 the scanner flags an unmarked and accepts a marked style | kept in the successor |
| `overflow-containment.test.ts` 15.1 `.specimen__details`, `.specimen__line`, `.specimen__change` have `min-width: 0` (3) | `styles/shrink-and-scroll.test.ts`: the rule is general (below). The Specimen classes are not named (19.16) |
| 15.1 the generic child selectors `.app > *`, `.grid > *`, `.flex > *` have `min-width: 0` | kept as is |
| 15.1 the seven containers are covered | `.seal__body`, `.verdict__seals`, `.who-killed` are gone; the successor requires `min-width: 0` on every flex or grid item of this group (below) |
| 15.2 `.specimen__change` scrolls, `.specimen__line pre` is at most 100% | general rule: a block that holds `pre` text scrolls inside its own box or wraps |
| `layout-rules.test.ts` 13.4 frame centred, `--page-max` 1280, `--page-pad` 24 | `styles/frame-rules.test.ts` keeps it |
| 13.4 one narrow `.page` rule with 1rem side padding | kept: no second `.page` rule inside the narrow media block |
| 13.21 grids one column by default and columns only from 768px | general rule over every `grid-template-columns` outside a media block |
| 13.21 `.headline__counts` two columns until 1024px | kept: the component stays exported and sealed |
| 13.21 two-column areas wrap (`.verdict__columns`, `.specimen`) | `.verdict__columns` is gone. The Verdict area is one column by default, so it stacks on its own; `.specimen` is not named |
| 13.21 `.table-scroll` scrolls inside its box | kept (`.table-scroll` is a permitted name) |
| 13.18 no creature container above 320px, creatures only scale down | kept |
| 10.4 no font size under 14px | kept, over every style sheet |
| 13.25 no gradient, filter or shadow; 10.9 no `url(` | kept |
| `e2e/prime-fixture.e2e.ts` 16.10 Verdict numbers | `e2e/verdict-numbers.e2e.ts` |
| 16.10 Plain view numbers | `e2e/plain-numbers.e2e.ts` |

### Successor rules of the three general files

Each successor is written against the style sheets that exist at the end of the group, and is checked over all style sheets or all sources, not over a list of classes (19.16). Because the sealed Landing rules are not edited, each general check is first run against the committed sheets. If a committed Landing selector fails a general check, the check is narrowed to the scope of this group (`.page[data-screen="verdict"]` and the bar selectors) and the narrowing is reported. No Landing rule is changed to satisfy a check.

- `styles/no-inline-style.test.ts`: no `style` attribute in any `.tsx` under `apps/viewer/src` (the only runtime style, the panel bar, leaves).
- `styles/shrink-and-scroll.test.ts`: (a) the generic selectors `.app > *`, `.grid > *`, `.flex > *` declare `min-width: 0`; (b) every rule scoped under `.page[data-screen="verdict"]` that declares `flex`, `flex-basis` or `grid-column`, and every rule of a class of this group, also declares `min-width: 0` or an `overflow` other than `visible`; (c) every rule over all sheets that declares `white-space: pre` or `pre-wrap` also declares `overflow-wrap` or `overflow-x`.
- `styles/frame-rules.test.ts`: the page frame, one-column-by-default grids and the narrow page rule, the table that scrolls, the creature size and scaling rules, no font under 14px, no gradient, filter, shadow or `url(`, and no `<img>`.

## Browser tests (Requirement 17, 18, 20.7, 20.9)

All run only through `npm run test:browser -w trick-or-test-viewer -- <file name>`, never through `npx playwright`. Each is a new file under `apps/viewer/e2e/`. None is part of `npm run check`. They use the helpers `installOriginGuard`, `VIEWPORTS` and the fixture module `e2e/fixtures/prime-fixture.ts`, which stays as it is.

| File | Covers |
| --- | --- |
| `bar-layout.e2e.ts` | 17.1 to 17.7, 17.10, 17.11 on the Verdict, Specimen, Hunt, Plain view and the Landing with a Run, at 375, 768 and 1280: on the Specimen, the Hunt and the Plain view it reads only the mark, the links, the row, the rule and the height down to the rule, never anything under the rule. 17.8 is read on the Verdict only. There is no test of 17.9; the owner checks it by eye (Requirement 19, criterion 16) |
| `verdict-layout.e2e.ts` | 18.1 to 18.5, 18.16 to 18.29 at 375, 768 and 1280 in both demo runs, with every `details` closed and open: first screen above 800 and 812px, page height at most 4000px and 8600px, no overflow, one-line `<h1>`, the figures grid, the card, the band, the groups (summary height, chevron box 8px turned 45 degrees, legend gaps 8px and 24px), the promise rows, the Claim rows (200px, 364px, 16px, 12px marks, one baseline at 1280px; marks under the name at 768px; the 4px row gap read at 768px only) and the Stray rows (48px drawing, 330px name box with the kind directly under the name, 10px squares with 3px gaps, 18px between parts; no row gap read at 1280px) |
| `verdict-prose-font.e2e.ts` (new) | 8.2, 8.3, 8.6, 18.33, 18.34 on the Verdict, both demo runs, at 1280x800 and 375x812, with the helpers of `landing-prose-font.e2e.ts` (copied, not imported from an edited file). `18.33 every prose class of the table has the computed first family IBM Plex Sans, weight 400 (600 for verdict__card-cta), and the titles, numbers, labels, ids, file names, status words and the tools line keep IM Fell English or JetBrains Mono`, with the classes read open (every `details` open) and the Card read in both runs; it never expects prose on `.seal__text`, and checks that its computed first family stays IM Fell English; `8.3 only latin-400 and latin-600 of IBM Plex Sans are requested and loaded, from the page origin`; `18.34 the computed font-variant-ligatures of the screen root and of a claim name is none`; `8.6 with the two Plex files blocked every prose element is visible and no route is wider than its viewport at 375 and 1280`. |
| `verdict-polish-layout.e2e.ts` (new) | One test for each of the seven points, in both demo runs, at 1280px, and none of them reads a row gap (at 1280px the parts of a row do not wrap, or the wrapping is not stable). **1** (18.9, 18.11): the `dt` fills its own line; the numbers of the values that share a line share a baseline; `column-gap` is 22px; caption left minus number right is 8px; the note is a sibling `dd` of the numbers, not forced to 100% width; the wide entry is `flex-wrap: wrap` with `column-gap` 22px. **2** (18.18): arrow, number and caption of each item share a baseline within 1px; the gaps are 10px; the caption starts at or right of the number's right edge plus 10px and never under it, also after an item is narrowed to 150px by the test. **3** (16.19): the legend sits between the sentence and the first row, 16px under the sentence and 16px above the rows. **4** (18.22, 18.34): the name is 16px, IBM Plex Sans, weight 400, bone; the file is 14px; the computed ligatures of the root are none. **5** (16.20, 16.21): `p.strays__note` is 14px, bone-dim, IBM Plex Sans, 16px under the line; when `span.strays__twins` exists it is inside that paragraph and has the same size and colour. **6** (18.23): in each row with a through-line the line and the first link have centres within 2px, the first link starts 16px right of the line, the line top is 4px under the squares, and every link is at least 44px high. **7** (16.24): each stray link `href` starts with `#/mutant/` and the tail re-encoded with `encodeURIComponent` after `decodeURIComponent` is the same string; following the first one shows the Specimen of the same file and line. The row gaps of points 1 (6px and 4px) are read by one more test of the same file at 375px, where the values of an entry wrap. |
| `verdict-numbers.e2e.ts` | 20.7: the Verdict screen, same fixture; every number shown is explained by the fixture or by a formula of 14 to 16. This includes the time of day of the run line. The self-checks (`424242` and `8`) are kept |
| `plain-numbers.e2e.ts` | 20.7: the Plain view, same fixture, with the same self-checks |

The old allow-list table is replaced by one that lists the new sources: headline counts (14.1), figures (14.9), promise counts per group, check band numbers, claim counts, stray counts per species, square limits, run line time (`HH`, `MM` from the fixture timestamp), versions and seed of the tools line. The fixture lacks `baselineTests`, `mutantCounts`, `strykerCounts`, `claimCounts` and `requirements`. A new helper `e2e/fixtures/prime-verdict-extras.ts` adds them with prime values (13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53) to the verdict text, and is used by `verdict-numbers.e2e.ts` only. It exports the expected numbers beside the text, as `prime-fixture.ts` does. The sealed `prime-fixture.ts` is not edited.

The sealed browser files (`overflow.e2e.ts`, `reduced-motion.e2e.ts`, `console-and-network.e2e.ts`, `screenshots.e2e.ts`) visit `#/verdict` after `#/demo/before` and stay valid: the foot links are not fetched, and no animation or transition is declared. Once the Verdict uses the prose font, the browser also requests the two IBM Plex Sans files of the Landing (weights 400 and 600) from the page origin. The four files read only failed requests, bad responses, console errors, overflow and motion (`console-and-network.e2e.ts` lists no request), so they stay valid. `landing-prose-font.e2e.ts` and every Landing rule stay unedited.

## Conflicts with committed tests and how the design meets them

Each edit of the group was run against the committed tests of the files it touches. Retired files are not listed. No committed test blocks a criterion. One test contradicts the owner's message, and several edits needed a different form.

1. **`PlainView.test.tsx` 9.8 contradicts the request.** It renders `<Verdict />` and reads `data-testid="headline-surviving"` and `"headline-killed"`, each `"1"`. The request says the Verdict does not draw `<Headline>` (its labels hold forbidden words). *Correction:* `<Headline>` stays exported and unchanged (sealed `Headline.test.tsx`). The Verdict gives its Figures numbers the two test ids: "caught" is `headline-killed` and "got through" is `headline-surviving`. They hold digits only. For the committed fixture both are 1. *Residual difference:* `headline-surviving` counts survivors alone and "got through" also counts planted bugs in the dark, so the two agree only when no planted bug is in the dark. The owner may prefer to retire the test or name another hook.
2. **`ScreenFrame.test.tsx` 9.1 and `ScreenFrame.design.test.tsx` 13.5, 13.19.** The bar now has more links on every screen. The tests read one named link, the children `page__mark`, `page__title`, `page__nav` by class and the parent of each nav link. All stay true: the mark link is inside `p.page__mark`, `data-links` and `data-eyebrow` are attributes on the header, and the rule is a `::before` pseudo-element, which is not in `header.children`. The eyebrow and intro are not wrapped.
3. **`demo-links.test.tsx` 1.5 and 10.3.** The Landing's nav is `Plain view` only because the Landing does not open a Run in the context. It stays true. A Run opened by the Landing's drop zone shows three links (13.1).
4. **`SealGrid.design.test.tsx` 13.12.** It lists the links of a row with `toEqual(["#/mutant/oath-4.3-x"])`. The row holds the survivor link only, and the status word and Criterion_Text are not links. A closed group is open for the test (an unguarded row opens its group). The test model has no `requirements`, `metadata` or history, and `SealGrid` reads only the coverage list and optional titles.
5. **`criterion-text.test.tsx` 15.6 to 15.8.** `.seal__text` and `.seal__reason` hold their own text only. "Set aside." is a separate `p.seal__set-aside`, and the status word is `p.seal__label`.
6. **`cross-cutting.test.tsx` 10.10** joins the text of the nearest block (`p`, `li`, `dd`, `dt`, `td`, `th`, heading, `summary`, `button`, `a`, `label`). A claim row with several marks in bare spans would run together into more than 20 words. Each mark is its own `li`, the figures are one `dd` each, the card description and the file and line are two `p`, the stray links are `a`. Each text node therefore joins only its own element. A `summary` joins number, title and counts, which is a short phrase.
7. **`cross-cutting.test.tsx` 10.5** requires a state shape and label in every `.creature-link`. The stray links do not use the class `creature-link`.
8. **`cross-cutting.test.tsx` 10.6** (Tab) includes `summary`. jsdom gives `summary` `tabIndex` 0 (checked), so it passes. A `<details>` needs no `tabindex`.
9. **`cross-cutting.test.tsx` 10.4** scans source text for `font-size` under 14px and a `font:` shorthand. Every new size is at least 14px, and none is written as the shorthand.
10. **`creature-sizes-table.test.ts` 13.23.** The card creature must have width and height 320 (`specimenPlate`), not 200. The 200px is CSS. The strays drawing is 96 and CSS makes it 48. No `svg` is added outside the four places.
11. **`App.test.tsx`** replaces `Verdict` with a wrapper that calls `actual.Verdict()`. `Verdict` stays a plain function without `memo` or `lazy`, and calls hooks only at its top. The demo redirect to `#/verdict` stays, and the origin is set in the same state update as the Run, before the redirect.
12. **`run-context.test.tsx` 1.7, 11.8, 11.9.** `applyLoad` keeps one argument and a stable identity, a failed load keeps the same `run` object, and no storage is used.
13. **`amber-only-lock-log.test.ts` 9.3.** It requires exactly one rule with the selector `a` and one with `a:hover`. The bar and mark rules use scoped selectors, so these stay unique. 9.6 reads the literal `const COLOUR = {…} as const;` in `SealGrid.tsx`, which is kept. It also reads the first `.seal` rule in `layout.css`, and the new look is in later scoped rules.
14. **`layout-rules.test.ts`** (retired) pinned one narrow `.page` rule; the successor keeps it. The Verdict page padding is in a rule scoped to `.page[data-screen="verdict"]`.
15. **`class-rules.test.ts`.** Every class of the new components has a rule in `src/styles`. A task writes the rule in the same commit as the class. The classes of the retired components keep their rules only where a sealed test needs them (`.species-legend`, `.seal*`, `.specimen__plate`).
16. **`prose-font.test.ts`.** Superseded by item 24: the Verdict now sets prose rules under its own scope, so the committed file is retired first.
17. **`Hunt.test.tsx` 8.4** finds the first link whose `href` starts with `#/mutant/`. The new nav links are `#/verdict`, `#/hunt`, `#/plain` and the mark is `#/`, so the first mutant link is the same.
18. **`PlainView.test.tsx` 9.1** and **`Specimen.design.test.tsx` 13.15** are unaffected.
19. **`Verdict.title.test.ts`** stays unchanged. The `verdict` case of `screenTitle` is unused by the Verdict.
20. **`landing-*.e2e.ts`** run without a Run, so `data-links="1"` leaves the Landing as it is. `landing-finish.e2e.ts` reads `padding-top: 0` of `.page`, `.page__header` and `.page__mark` on the Landing, unchanged.
21. **The header grid of the four screens.** No committed test reads the base `.page__header`, `.page__mark` or `.page__title` rules (`test/` was searched for the three class names). The base rules are not edited and the grid, the rule and the margins are scoped rules, so `layout-rules.test.ts` 13.4 (successor `frame-rules.test.ts`) still reads the unscoped `.page` rule. The only committed test that reads a bar rule is `.page__nav a[aria-current="page"]` (the 15.11 successor), which stays. `prose-font.test.ts` lists `.page__nav` as data font; the bar rules keep it so.
22. **The Landing bar with a Run.** The one new rule for `data-links="3"` below 480px is scoped to the Landing and out-ranks, and does not edit, the committed Landing narrow header rule. `landing-header.e2e.ts` 12.1 and `landing-finish.e2e.ts` run without a Run and read the one-link grid, which no new rule changes.
23. **Claims and strays markup (18.22, 18.23, 18.31).** The marks and squares hold no text and no `svg`, so `creature-sizes-table.test.ts` and `cross-cutting.test.tsx` 10.10 read nothing new. The group of squares is one `div` with `role="img"` and an `aria-label`, so `cross-cutting.test.tsx` 10.5 (state shape in a `.creature-link`) does not see it. The three-tier Claim row and the Stray row gaps are style rules on the same DOM, so no committed test sees them; the 4px and 8px row gaps are read by the browser test at 768px and never at 1280px, where the parts do not wrap.

New in this revision (the prose font, the ligature rule and the five layout points of Requirements 16, 18 and 19). Each edit was run against the committed tests of the files it touches, including those of tasks 15.1 to 19.1. Items 24 and 25 block a task until they are resolved; the others are met by the form of the edit.

24. **`test/styles/prose-font.test.ts` blocks the Verdict prose rules.** Its first test requires every `var(--font-prose)` rule to start with `.page[data-screen="landing"] `, so the first Verdict rule fails it. *Correction:* the file is retired by its own deletion-only task (Requirement 20, criteria 1 and 2) before any Verdict prose rule is written, and `prose-font-scope.test.ts` replaces it (see "Second deletion"). The task order is part of the design: Verdict components and numbers, then the deletion, then the successor test, then the prose rules. No other test of the file fails (its mono and display lists name only Landing classes).
25. **`verdict-promises-layout.e2e.ts` (18.21 test, line 263) and `.seal__text`: met.** That test expects the computed font family of `.seal__text` to contain "IM Fell English", and the file stays unedited. *Decision:* `.seal__text` keeps the display font. It is not in the table "Prose classes of the Verdict", gets no `var(--font-prose)` rule, and `verdict-prose-font.e2e.ts` and `prose-font-scope.test.ts` do not expect prose on it (the browser test may check that it stays IM Fell English). This deviates from the mockup, which sets the text in IBM Plex Sans, and from the wording of 18.21 and 18.33 for this one class. The deviation is recorded here, and the owner may move the class to the prose font in a later group, together with an edit of that one expectation. No other committed assertion on a font family changes: the committed Verdict e2e files read the display or data font only for the `<h1>`, the block headings, `promise-group__title`, the card text, `stray-row__species`, the run line, the figure label and number, the card terms and proof table, the claim file, both legend lists, `seal__criterion`, the counts of a `summary`, `seal__label` and the mark and links of the bar, and none of those classes moves.
26. **`StraysBlock.test.tsx` 16.20 reads `.strays > p`.** It expects exactly two paragraphs with the texts of the line and of "One square per stray, grouped by species.". *Correction:* the note stays the second `p` (now `p.strays__note`, no longer `p.verdict__block-line`), and the twins sentence moves from a third `p.strays__twins` into a `span.strays__twins` inside the note. Without twins the note's text is the one sentence, so the test passes. Its 16.21 test reads the text of `.strays__twins` and expects `null` when the condition fails; the span is the one element with that class and holds only the sentence. With twins the note's `textContent` is 16 words in two sentences, which `cross-cutting.test.tsx` 10.10 accepts (each sentence is under 20 words).
27. **`StraysBlock.test.tsx` 16.22 and `Verdict.status-not-colour.test.tsx` 18.31 fix `p.stray-row__through-line`.** They expect its `textContent` to be exactly "G got through", so the links cannot sit inside that paragraph as the mockup draws them. *Correction:* a wrapper `div.stray-row__under` inside `.stray-row__marks` holds the paragraph and the links `div` (`display: contents`). The row keeps its four children (the 16.22 test lists them), and `.stray-row__links a` and `.stray-row__squares` are found where the tests look.
28. **`verdict-strays-layout.e2e.ts` 18.23 (line 79) measures the line against the squares.** It expects the top of `p.stray-row__through-line` 4px under the bottom of `.stray-row__squares`. With `align-items: center` and 44px links a short line would sit about 11px lower. *Correction:* the paragraph is a flex box with `min-height: 44px` and `align-items: center`, so its box is as high as a link and starts at the top of the under-row, which has the 4px margin. Its heights test (links at least 44px) and the 375px stack test (row gap 8px, parts stacked) still hold.
29. **`Figures.test.tsx` and `verdict-head-layout.e2e.ts` 18.9.** The first reads `dd.textContent` "24 caught", two spans per `dd` and a note `dd` with no span and no `data-tone`; the second reads a gap of 8px between a number and its caption and the font size and colour of the caption and the note. *Correction:* none needed in the DOM. The `dd` becomes a flex row, so the `" "` text node is dropped by layout and the 8px is the `column-gap`. The note stays a plain `dd`. The wide entry test (18.11: full width, 20px bold numbers) still holds.
30. **`ChecksBlock.test.tsx` 16.4 and `verdict-promises-layout.e2e.ts` 18.18.** They read the arrow, number and caption spans by class, the arrow count, and that the four items share a row with the band, padding and number styles. *Correction:* none in the DOM. The `li` stays four items on one row at 1280px; only `flex-wrap`, the gap and the caption's flex change.
31. **`ClaimsBlock.test.tsx` 16.16 and 16.19, and `verdict-claims-layout.e2e.ts`.** The first reads `.claims > p` (two paragraphs) and the legend by `ul.claims__legend > li`, in any order; the e2e legend test reads styles only. *Correction:* none. The legend `ul` moves before the rows without a change of markup, and the claims sentence stays its own `p`. The 18.22 e2e baseline and column tests keep passing: the name is a 16px prose element in the same grid cell, on the grid's baseline alignment.
32. **`cross-cutting.test.tsx` 10.4 and 10.10.** 10.4 scans every source file and the markup for `font-size` under 14px and for a `font:` shorthand. *Correction:* no size under 14px is added (the claim name is 16px), the ligature rule is `font-variant-ligatures`, which that scan does not match, and no CSS comment or source text writes `font:` followed by a value. 10.10 joins the text of the nearest block; the note with the twins span is one block of 16 words.
33. **`shrink-and-scroll.test.ts`, `class-rules.test.ts`, `frame-rules.test.ts` and `amber-only-lock-log.test.ts`.** Every new rule that declares `flex` or `flex-basis` (the figure label, the figure values, the check caption) also declares `min-width: 0` in the same rule, because the test merges declarations only for rules with the same selector string. The new classes `strays__note` and `stray-row__under` get rules in the same commit that writes the class. No new `grid-template-columns` is added, no font size is under 14px, no gradient, filter or shadow appears, and no new rule uses `--amber`.
34. **`strays.test.ts`, `strays.property.test.ts` and `StraysBlock.test.tsx` 16.24 (hrefs).** They read `id`, `name`, `text`, the number of links and the hrefs "#/mutant/c" and "#/mutant/b". *Correction:* `StrayLink` and `strays.ts` are not changed. `StraysBlock.tsx` builds each `href` with `mutantHash(link.id)`, and `encodeURIComponent` leaves those ids as they are, so the committed hrefs are unchanged. Task 19.2 touches only `verdict.css`, `ClaimsBlock.tsx` and `StraysBlock.tsx`.
35. **`landing-prose-font.e2e.ts`, `prose-font.test.ts` lists and `font-licences.test.tsx`.** The Landing rules are not edited. The Verdict classes are not in the Landing lists, a Verdict selector never ends with a Landing class, and no new font file or weight is added, so the request count of the Landing test (two Plex files) is unchanged. The licence text and its test do not change.
36. **Heights of Requirement 18.** The prose font is narrower than the data font, so wrapped text can only get shorter. Three changes can add height: the claim name at 16px, the 16px margin of the strays note (about 8px more than the line margin of today) and the figure notes that now wrap under their number. The committed `verdict-pages.e2e.ts` measures the first screen and the page heights (4000px and 8600px). IF one of them fails, the task stops and names the measure; no rule is weakened.

Two measurements are not decided by the design and a browser test decides them: the `<h1>` of the longest demo run ("24 of 25 planted bugs caught. One got through.") takes one line at 1280px (18.2), and the first screen at 1280x800 ends above 800px (18.16). If either fails, the task stops and names the measure. It does not weaken the rule.

## Texts the design completed

The owner's message and the requirements left these open. The design chose:

| Case | Text or rule chosen |
| --- | --- |
| `T = 0` headline | "No planted bug was counted." (no second sentence) |
| `T = 1` headline | "1 of 1 planted bug caught. None got through." and "0 of 1 planted bug caught. One got through." |
| Without a Verdict_File | `<h1>` "Mutants that survived the tests", "no verdict file was loaded", and the block "strays" |
| Run line | `<spec name> · N tests · commit <first 7> · <YYYY-MM-DD>, <HH:MM> UTC`, each part drawn only when the file holds it; "1 test" for one |
| Lead | "All N tests pass." ("The only test passes."), "StrykerJS scores them D of T." ("scores it", "scores the tests"), and the promise sentence of 14.7 |
| Percent | one decimal, half up, by integer arithmetic ("95.5") |
| Figures, other statuses | "no bug planted" and "unrecognised status" only when not 0; "with no test named" only when not 0 |
| Card state words | "<Species> · survived", "· no test runs this code", "· killed" |
| Card note | "1 more unguarded promise is in the list below.", "M more unguarded promises are in the list below.", "Guarded since the previous run." |
| Card, no witness, no description | "The proof" and "The bug" description are not drawn; "<file> · line <n>" stays |
| Checks | "All A planted bugs passed every check.", "The planted bug passed every check." (A = 1), "P of A planted bugs passed every check." ("planted bug" for A = 1) |
| Promises | "All P promises of the spec", "The 1 promise of the spec"; counts "N guarded · N unguarded · N set aside · N no bug planted · N unrecognised status" |
| Promise legend | "guarded: the planted bug was caught", "unguarded: it got through", "set aside: no bug can show it", "no bug planted", "unrecognised status" |
| Claims heading | "C claims checked. H held.", "1 claim checked. H held.", "No claim was checked." |
| Claims sentence | "Every checked claim held." / "F did not hold: another test caught X of the bugs, and no test caught Y." / "F did not hold, and another test caught the bug each time." ("1 did not hold, and another test caught the bug.") / "F did not hold, and no test caught any of the bugs." ("1 did not hold, and no test caught the bug.") / "F did not hold." |
| Claim outcome text in a row | "held", "did not hold, another test caught the bug", "did not hold, no test caught the bug", "not checked, no bug was planted", "not in the spec" |
| Claim outcome text in the legend | "held", "did not hold, another test caught the bug", "did not hold, no test caught it", "not checked: no bug was planted", "not in the spec" |
| Strays heading | "S strays, K caught", "1 stray, K caught" |
| Stray limits | at most 60 squares and at most 6 links for one Species; the rest by the links "R more strays in the plain view" and "R more that got through, in the plain view", both to `#/plain` |
| Stray counts | "G got through" only when G is at least 1; "K' of N' caught" |
| Twins sentence | "StrykerJS counts D: it made X of these changes twice." only when `twinsMerged` is not 0 and `strykerCounts.total` equals S plus `twinsMerged` |
| Foot | "A guarded promise means its planted bug was caught. It does not prove the promise."; the tools line with the seed (0 included); "The files of this run:" with the links only when the origin is set |
| Switch | `aria-current="true"` on the link of the origin; drawn only when the origin is set; the Landing keeps its own two links |
| Ghost and not-counted | never a planted bug and never a counted stray |
| Group `summary` order | number, title, Seals, counts |
| Test hooks on the Figures | `headline-killed` and `headline-surviving` (conflict 1) |
| Strays note | "One square per stray, grouped by species." in `p.strays__note`, followed after one space by the twins sentence in `span.strays__twins` when it exists; 16px under the line of the block |
| Claims legend | above the rows, under the sentence, 16px from each |
| State words for stray links | "survived" and "no test runs this code", copied in `state-words.ts` and checked against the text `CreatureLink` draws |

## Pull-request grouping: Group 3

Group 3 is one pull request that the owner merges. Order of the work, which the tasks will follow: the deletion of the 14 files; the pure functions, one task per block; the frame (`bar-links.ts`, `ScreenFrame.tsx`, header styles, `bar-layout.e2e.ts`); the components, block by block, each with its composition when small; the browser tests of numbers and of the two demo runs; the run switch last (`run-state.ts`, `run-context.tsx`, `App.tsx`, `RunSwitch.tsx`, the foot links); then the polish group, in this order: the deletion-only task for `test/styles/prose-font.test.ts` (alone, with its own commit); `prose-font-scope.test.ts` with the prose rules and the ligature rule of the Verdict (`styles/verdict.css` and, for the classes of the table, the components that need a class); the claims legend and name, the strays note, the under-row and the `mutantHash` hrefs with `ClaimsStrays.polish.test.tsx`; the Figures and check-band rules; `verdict-prose-font.e2e.ts` and `verdict-polish-layout.e2e.ts`; and a checkpoint with no commit. `.seal__text` is not moved to the prose font (conflict 25). A task that needs more than six source files is split. Files outside `apps/viewer` and `.kiro/specs/bestiary-story` are not changed.

# Group 4: the Autopsy (Requirements 22 to 29)

This part of the design covers the third message of the spec. Groups 1 to 3 above do not change. Behaviour, exact texts and limits are in `requirements.md` (Requirements 22 to 29). This part records decisions, interfaces, the retirement map and the audit against committed tests.

## Group 4 overview

Decisions:

1. **Functional core, imperative shell** (ADR 0005). Every text, grouping, choice and limit the Autopsy shows is a pure function in a new `.ts` file with no `react` import. `Specimen.tsx` and its new `.tsx` helpers call them and draw.
2. **No field is added** to `RunModel`, `Mutant`, `SealEntry` or `VerdictWitness`. The Autopsy reads them as they are, the same way `card.ts` and `landing-witness.ts` already do for the Verdict and the Landing.
3. **The breadcrumb is passed to `ScreenFrame` as its existing `eyebrow` prop.** `ScreenFrame`, `bar.css` and `bar-links.ts` do not change: criterion 22.2 is met because the Specimen screen draws no `aria-current` link in the bar, which is already true today (Requirement 13, criterion 4).
4. **The witness input and table are shared with the Landing**, through the same two presentational components the Landing already has (`witnessCall`, `witnessView` from `landing-witness.ts`; the table markup is extracted into one component both screens import, so neither screen's DOM changes). The Verdict's Card keeps its own smaller markup (`verdict/card.ts`, `CardProof`) unchanged, because no sealed test ties the three screens to one shared component and the Card's proof only ever shows differing rows (Requirement 15, criterion 4), while the Autopsy and the Landing show the whole table.
5. **The Change box replaces `.specimen__change` and `.specimen__line`.** This is the one place where the new screen cannot keep the old DOM: Requirement 24 asks for numbered context lines, which `.specimen__change` never had. The two sealed tests that read the old shape (`Specimen.test.tsx` 7.2, 7.11; `Specimen.design.test.tsx` 13.15 "change") are retired (Requirement 29).
6. **The screen id, the route kind, `SCREEN_NAMES` and the document title stay `specimen`.** Only the `<h1>` text, the breadcrumb content and the body change.
7. **Every new rule is scoped under `.page[data-screen="specimen"]`, in a new style sheet `specimen.css`.** The unscoped rules that `creature-sizes-table.test.ts`, `specimen-section-shrink.test.ts` and `criterion-text.test.tsx` read stay where they are (`screens.css`, `layout.css`): `.specimen__plate`, `.specimen__section`, `.specimen__promise`. `screens.css` loses the rules that no class uses once the old body is replaced; `specimen.css` is a new, separate file so that a reviewer can see the whole new screen in one place, matching `verdict.css`'s role for group 3.
8. **The Autopsy sets its prose in IBM Plex Sans**, the same token and weights as the Landing and the Verdict (Requirement 8, criterion 2; `verdict-prose-font.e2e.ts`'s pattern). Each prose element has its own class, listed once in "Prose classes of the Autopsy". No new font file and no new weight.
9. **No `svg` outside the four existing places plus the Autopsy plate's `specimenPlate`.** The marks of a Test box, the cross of a failed claim and any other small shape are CSS, following `creature-sizes-table.test.ts` and the Verdict's claim marks (`claims.ts`, `ClaimsBlock.tsx`).
10. No dependency, no token, no inline style, no animation or transition is added.

```mermaid
flowchart TB
    subgraph Shell["Shell (.tsx)"]
        Specimen --> ScreenFrame
        Specimen --> AutopsyPlate & ThePromise & TheBug & TheProof & ClaimTests & WhatCaughtIt & RanWithoutFailing & AutopsyFoot
        ThePromise --> CriterionText
        TheProof --> WitnessInput & WitnessTable
        AutopsyPlate --> Creature
        ScreenFrame --> Breadcrumb
    end
    subgraph Core["Core (.ts, no react)"]
        autopsyHeadline
        buildChangeBox
        sameLineStrays
        buildClaimTests
        buildCaughtBy
        buildCoveredBy
        autopsyRequirementLine
    end
    buildSpecimenView --> autopsyHeadline & buildChangeBox & sameLineStrays
    buildSpecimenView --> buildClaimTests & buildCaughtBy & buildCoveredBy
    computeCoverageView --> buildSpecimenView
```

## The headline (Requirement 22)

```ts
// src/screens/specimen/autopsy-headline.ts (pure, no react import)
export type AutopsyBugState = "survivor" | "killed" | "in-the-dark" | "ghost" | "not-counted";

export type AutopsySubject =
  | { kind: "planted"; criterionId: string }
  | { kind: "other"; file: string; line: number };

/** The `<h1>` text of the Autopsy_Screen (22.1, 22.5, 22.6, 22.10). One string, no child element. */
export function autopsyHeadline(
  subject: AutopsySubject,
  state: AutopsyBugState,
  killingCount: number,
  timedOut: boolean,
): string;

/** 22.7, for an unknown id or no Run. */
export const BUG_NOT_FOUND = "Bug not found.";
```

The App sends an unknown id to the Landing_Screen with its notice (sealed `App.test.tsx`, 11.5), so `Bug not found.` is drawn only when `Specimen` is rendered with an id the Run does not hold, which the component tests check.

- The first sentence: `Promise <id> was broken.` for `{ kind: "planted" }`, `Line <n> of <file> was changed.` for `{ kind: "other" }`.
- The State sentence, chosen by `state` (then by `killingCount` and `timedOut` for `"killed"`): `survivor` → `"No test failed."`; `killed` with `killingCount === 1` → `"1 test failed."`; `killed` with `killingCount >= 2` → `` `${killingCount} tests failed.` ``; `killed` with `killingCount === 0` and `timedOut` → `"The suite timed out."`; `killed` with `killingCount === 0` and not `timedOut` → `"Tests failed, but no name was recorded."`; `in-the-dark` → `"No test runs this code."`; `ghost` or `not-counted` → `"It is not counted."`.
- `autopsyHeadline` returns `` `${first} ${state}` `` with exactly one space, as one string; `Specimen.tsx` renders it as the single text child of the `<h1>`, never split into two elements (so `getByRole("heading", { level: 1 }).textContent` reads the whole sentence, matching the pattern of `verdictHeadline`).
- `screenTitle`, its `specimen` case and `Specimen.title.test.ts` are unchanged and unused by the rewritten Autopsy_Screen, exactly as `Verdict.title.test.ts` stayed unused by the rewritten Verdict (group 3, "Headline"). `Specimen.tsx` passes a literal string to `ScreenFrame`'s `title` prop, built by `autopsyHeadline` or by `BUG_NOT_FOUND`/the no-run text, never by calling `screenTitle("specimen", …)`.

### Breadcrumb (Requirement 22, criteria 2 to 4)

```ts
// src/screens/specimen/autopsy-breadcrumb.ts (pure)
export type BreadcrumbItem =
  | { kind: "link"; label: string; href: string }
  | { kind: "text"; label: string }
  | { kind: "id"; id: string };

/** 22.3, 22.4: the last item alone carries the Bug's id as its whole text. */
export function autopsyBreadcrumb(
  subject: AutopsySubject | undefined,
  requirementTitle: string | undefined,
): BreadcrumbItem[];
```

- `[{ kind: "link", label: "Verdict", href: "#/verdict" }]`, then, only for `{ kind: "planted" }` with a `requirementTitle`, `{ kind: "text", label: "Requirement <n>, <title>" }` (`<n>` is the part of the criterion id before the first dot), then `{ kind: "id", id }`.
- `Breadcrumb.tsx` (new, replaces the Specimen's current inline `Breadcrumb` function) renders this as `<nav aria-label="Breadcrumb"><ol>…</ol></nav>`, the last `<li>` carrying `aria-current="page"` and holding one `<span>{id}</span>` that is the only element on the page whose whole text is the Bug's id (criterion 22.4). It is passed to `ScreenFrame` as `eyebrow`, so `ScreenFrame`, `bar.css` and `bar-links.ts` need no change: the frame already places `eyebrow` under the rule and above the `<h1>` for every one of the four screens (group 3, "Frame layout").

## The Autopsy plate and the promise (Requirement 23)

```ts
// src/screens/specimen/autopsy-plate.ts (pure)
export type PlateView = {
  species: string;
  state: AutopsyBugState;
  /** "<Species> · <state label>", the state label never "in the dark" (23.2). */
  caption: string;
  seal: { kind: "closed" | "cracked" | "empty" | "skipped" | "unrecognised"; text: string } | undefined;
  failedCount: { text: string; k: number; n: number } | undefined;
};
export function buildPlateView(
  species: string,
  state: AutopsyBugState,
  coverage: SealEntry | undefined,
  killingCount: number | undefined,
  baselineCount: number | undefined,
): PlateView;

// src/screens/specimen/autopsy-promise.ts (pure)
export type PromiseView = { id: string; line: string; criterionText: string };
/** 23.6; undefined when the Bug is not planted or the coverage entry has no text. */
export function buildPromiseView(
  subject: AutopsySubject,
  coverage: SealEntry | undefined,
  requirementTitle: string | undefined,
): PromiseView | undefined;
```

- `buildPlateView` reads `STATE_WORDS` (reused from `verdict/state-words.ts`, which already writes "no test runs this code" for `in-the-dark`) and the coverage status through `computeCoverageView`'s `SealEntry` (reused, not redefined): `seal` is `{ kind: "closed", text: "<id> guarded" }` or `{ kind: "cracked", text: "<id> unguarded" }` for those two statuses, and `{ kind, text: STATUS_WORD[status] }` (the words of `promise-groups.ts`'s `statusWord`, reused) for `skipped`, `unattacked` and `unrecognised`. `failedCount` is drawn only when `baselineCount` is defined and the state is `survivor`, `killed` or `in-the-dark` (23.4); its `text` is `` `${k} of ${n} tests failed` ``.
- `PlateView.seal` is `undefined` when the Bug is not a planted bug, so `<Figure>`/`AutopsyPlate.tsx` draws no Seal and no status text for a stray or an unrecognised mutant (matching the Card's own per-bug Seal in group 3, which is likewise absent without a coverage entry).
- `buildPromiseView` returns `undefined` for an "other" bug or when the coverage entry has no `text`, so the section "The promise" (criterion 23.6) is omitted, matching `Specimen.test.tsx` 7.12's two omission cases (listCriterion false, criterionText undefined) carried into the new behaviour.
- `line` is `` `${id} · Requirement ${n}, ${title}` `` or `` `${id} · Requirement ${n}` `` without a title, reusing the same "no title" fallback the Card already uses in `requirementOf` (`card.ts`).

### Components

```tsx
// src/screens/specimen/AutopsyPlate.tsx
export function AutopsyPlate({
  species, seed, state, mutant, view,
}: { species: Species; seed: string; state: CreatureState | undefined; mutant: CreatureMutant; view: PlateView }): JSX.Element;
```

- Markup: `<figure className="specimen__plate"><div className="specimen__creature" ref={...}>{state === undefined ? null : <div className="specimen__creature-inner"><Creature … place="specimenPlate" /></div>}</div><figcaption className="specimen__caption" data-state={…}>{view.caption}</figcaption>{view.seal === undefined ? null : <p className="specimen__seal-line"><SealDrawing kind={…}/> <span className="specimen__seal-text" data-status={…}>{view.seal.text}</span></p>}{view.failedCount === undefined ? null : <p className="specimen__failed-count">{view.failedCount.text}</p>}</figure>`. This keeps `.specimen__plate` (the unscoped rule stays, "Static and DOM checks") and keeps the creature inside it at `specimenPlate`, so `creature-sizes-table.test.ts` reads it exactly as it reads today's Specimen plate; only the figcaption's two spans (`.specimen__species`, `.specimen__state`) are replaced by one `.specimen__caption` element holding the whole "<Species> · <state label>" text, because the request's part 5 gives the caption as one joined string and no sealed test outside the two retired files reads `.specimen__species` or `.specimen__state` separately (see the retirement table).
- The double frame (23.1, 23.8). `.specimen__creature` is the OUTER frame: 1 px `--rule` border, 4 px padding, `--ink` background, `box-sizing: border-box`, 380 by 380 px from 768 px. The new element `div.specimen__creature-inner` is the INNER frame: 1 px `--rule` border, 24 px padding. It wraps `<Creature>` and is rendered only when the creature is drawn, so `.specimen__creature:empty` still hides the frame of a Bug that is not counted, and `.specimen__plate .specimen__creature svg[role="img"]` still finds the creature. The arithmetic: 1 + 4 + 1 + 24 = 30 per side, and 320 + 2 × 30 = 380 (the Landing's 8 px inner padding would give 348). The eye-tracking `ref` stays on `.specimen__creature`.
- The caption (23.9). `data-state` on the one `figcaption.specimen__caption` carries the state of the Bug, and the whole caption is ember and bold (700) for `survivor` and bone at 400 otherwise. The caption holds no child element. The mockup's split caption (Species in bone, state word in ember) cannot be met without editing the committed `Specimen.plate.test.tsx` 23.2 (one element whose own text is the whole caption) and 23.7 (`childElementCount` 0), so the design draws the whole caption in ember and names those two assertions for the owner. It does not edit them, split the caption or draw it twice.
- The Seal text and the count (23.9). `data-status` already exists on `.specimen__seal-text`. A rule by that attribute sets bold, with `closed` in verdigris, `cracked` in ember and every other status in bone, with no new attribute. `.specimen__failed-count` is in bone-dim.
- `AutopsyPlate` reuses `SealDrawing` from `verdict/SealGrid.js` unchanged, so no new Seal-drawing code exists; its class stays `seal__drawing`, 64 by 64, as `creature-sizes-table.test.ts` requires for every Seal on every screen.

## The bug and the changes StrykerJS made (Requirement 24)

```ts
// src/screens/specimen/change-box.ts (pure)
export type ChangeLine = { lineNumber: number; sign: "-" | "+" | ""; text: string; suffix?: "the original" | "with the bug" };
export type ChangeBox =
  | { kind: "rows"; file: string; startLine: number; lines: ChangeLine[] }
  | { kind: "no-source"; file: string; startLine: number; replacement: string | undefined }
  | { kind: "no-replacement"; file: string; startLine: number; lines: ChangeLine[] };

/** Context: up to 6 lines before, up to 1 after (24.4, 24.11). */
export const CONTEXT_BEFORE = 6;
export const CONTEXT_AFTER = 1;

export function buildChangeBox(
  file: string,
  location: ReportLocation,
  original: string | undefined,
  mutated: string | undefined,
  replacement: string | undefined,
  source: string | undefined,
): ChangeBox;
```

- `kind: "no-source"` when `source` is `undefined` or empty (24.8, mirrors `Specimen.test.tsx` 7.11's "original line unavailable").
- `kind: "no-replacement"` when `source` exists but `replacement`/`mutated` is `undefined` (24.8, second half: "mutated line unavailable" becomes the removed rows with no added rows, per 24.8's second sentence).
- `kind: "rows"` otherwise. Builds context rows from `source.split(/\r?\n/)` sliced `[start.line - 1 - CONTEXT_BEFORE, start.line - 1)` and `(end.line, end.line + CONTEXT_AFTER]` (clamped to the file's bounds, giving fewer rows for a short file, 24.4's last sentence), each with `sign: ""`. For a one-line change (24.5) it reuses `promiseLineParts` (from `landing-diff.ts`, unchanged) on the original line to build the removed row's struck parts, and appends the suffix `"the original"` to the last removed row and `"with the bug"` to the last added row (24.7), each in that row's `suffix` field, which `ChangeBox.tsx` renders as text in its own `span.specimen__change-state` after a space, never relying on colour. For a multi-line change (24.6) every source line from `start.line` to `end.line` becomes a removed row numbered as in the source, and the replacement text (prefixed by the kept start-of-line text before `start.column` and suffixed by the kept end-of-line text after `end.column`, split on `\n`) becomes added rows numbered from `start.line`, with no character struck (24.6's last sentence).
- `ChangeBox.tsx` renders one `<div role="group" aria-label="The change">`, a `<p className="specimen__where"><code>{file}</code> · line <span>{startLine}</span></p>` (keeping the `.specimen__where` class and its two-child shape that the e2e tests already read: `.specimen__where code` for the file, `.specimen__where span` for the line), then a CSS grid of rows (three columns: line number, sign, text), each row `<div className="specimen__change-row" data-sign={sign}>`. The `no-source` and `no-replacement` kinds render the two notice paragraphs of 24.8 instead of rows, keeping the literal texts `"original line unavailable"` and `` `replacement: ${replacement}` `` / `"mutated line unavailable"`.

```ts
// src/screens/specimen/same-line-strays.ts (pure)
export type SameLineStray = { line: ChangeLine; species: string; stateLabel: string; href: string };
/** 24.9 to 24.11. Empty array when the Run holds no counted stray, or for an other bug. */
export function sameLineStrays(
  subject: AutopsySubject,
  file: string,
  startLine: number,
  endLine: number,
  mutants: readonly Mutant[],
): SameLineStray[];
```

- A counted stray of the open Run (`m.requirement === undefined` and `m.state` is `"survivor" | "killed" | "in-the-dark"`) in the same `file`, whose own location starts and ends on `startLine` (Glossary "Same-line stray"; `startLine === endLine` is required of the Bug's own location for this to be meaningful, matching the Glossary's wording "starts and ends on the line where the planted bug starts"). Returns `[]` for an `{ kind: "other" }` subject, matching 24.9's "and for an other bug". `line` is built by applying `promiseLineParts`/`diffReplacement` logic to the source line and the stray's own replacement, reusing `buildChangeBox`'s single-line branch through a small shared helper `changedLine(source, location, replacement)` that both call (no code duplication), with no `"the original"`/`"with the bug"` suffix, because 24.10 says a row shows only the changed line, the Species state and a link, not the before/after pair.
- `SameLineStraysList.tsx` renders the sentence of 24.9 (`buildStrayCountSentence(n)`: "no change" for 0, "1 change" for 1, "N changes" otherwise), then `<ul>` of `<li>` holding `<code>{row.line.text with its own strikethrough rendered the same way as the Change box row}</code>`, `<span>{row.species} · {row.stateLabel}</span>`, `<a href={row.href}>Open the autopsy</a>` — no creature drawn (24.10's last sentence, and `creature-sizes-table.test.ts`'s rule that an `svg` must sit in a known place or not be drawn at all: a bare row has no creature container, so none is drawn).

## The proof (Requirement 25)

```ts
// src/screens/specimen/autopsy-proof.ts (pure)
export type ProofInput = { call: string };
export type ProofView =
  | { kind: "table"; input: ProofInput; rows: WitnessRow[] }
  | { kind: "text"; input: ProofInput; spec: string; bug: string | undefined };
/** undefined when the Bug has no witness (25.1 says the section is drawn only then). */
export function buildProofView(witness: VerdictWitness | undefined): ProofView | undefined;
```

- Reuses `witnessCall` and `witnessView` from `landing-witness.ts` unchanged (decision 4). `kind: "table"` shows every row (not only differing ones, unlike the Card's `proofOf`, because 25.1/25.2 ask for "a table... with one row for each key", matching the Landing's table, not the Card's filtered one). `kind: "text"` carries `bug: undefined` when `witness.mutatedOutcome` is absent (25.5: "Spec says" and the confirmation sentence draw, "Bug gives" and the table do not).
- `WitnessTable.tsx` and `WitnessInput.tsx` (new, under `src/screens/landing/` since they are shared, not under `specimen/`) are extracted from the body of `WitnessBlock.tsx`'s `Answers` function and its `<pre className="witness__code">` input block, with the exact same JSX and classes (`witness__table`, `witness__answer`, `witness__label`, `witness__code`), so `WitnessBlock.tsx`'s own output is byte-identical and its sealed consumers (none directly; `landing-witness-layout.e2e.ts` reads the rendered DOM, not the component boundary) keep passing. `Autopsy` composes them inside its own section, under its own classes for the surrounding layout (`specimen__proof-columns`), reusing only the table/input internals.
- The confirmation sentence and the "Spec says"/"Bug gives" two-line form are written directly in `TheProof.tsx` (new), reading `ProofView`.

## The claims and the tests that caught it (Requirement 26)

```ts
// src/screens/specimen/claim-tests.ts (pure)
export type ClaimSentenceKind = "held" | "not-held" | "unchecked";
export type ClaimTestView = {
  file: string | undefined;
  name: string;
  claimedIds: string[];
  /** The index of `criterionId` inside claimedIds, for the bold span (26.2). */
  highlightIndex: number;
  claimSentence: { kind: ClaimSentenceKind; text: string };
  bugSentence: string | undefined;
  othersSentence: string | undefined;
};
/** 26.1 to 26.4. `[]` for an other bug, or when no baseline test holds a claim on criterionId. */
export function buildClaimTests(
  criterionId: string,
  tests: readonly BaselineTest[],
  killingTests: readonly string[],
  bugState: AutopsyBugState,
): ClaimTestView[];

export function claimTestsHeading(n: number, criterionId: string): string; // 26.1
```

- `buildClaimTests` filters to tests with a claim whose `criterion === criterionId` (the same predicate `claimingTests`/`buildClaimRows` already use, reused via a small shared helper `claimsOn(test, criterionId)` placed in `claims.ts` and imported by both the Verdict and the Autopsy, so the rule "which claims count" lives in one place). `claimSentence` is chosen by the outcome of the *first* such claim (26.3): `held` → `{ kind: "held", text: `Its claim on ${id} held.` }`; `not-held` → `{ kind: "not-held", text: `Its claim on ${id} did not hold.` }`; anything else → `{ kind: "unchecked", text: `Its claim on ${id} was not checked.` }`.
- `bugSentence` (26.4, first bullet): `undefined` when `bugState` is `"in-the-dark"`, `"ghost"` or `"not-counted"` (no Bug sentence is drawn, and for a ghost/not-counted bug `buildClaimTests` itself is never called because the whole section is absent under criterion 26.1's "planted bug" requirement — `autopsyHeadline`'s caller already knows whether the subject `kind` is `"planted"`, and only a planted bug reaches this function). For `"survivor"`/`"killed"`: `"It failed with this bug in place."` when the test's id is in `killingTests`, else `"It passed with this bug in place."`.
- `othersSentence` (26.4, second bullet): `undefined` unless the claim's outcome is `not-held` or unless it is drawn with "no sentence" per the "and no Bug sentence is drawn" carve-out (26.4's exact wording: "SHALL be absent for O equal to 0 WHEN this test is among the Killing tests"). Let `o = killingTests.length - (testId in killingTests ? 1 : 0)`. Omit when claim outcome ≠ `not-held`, or when `o === 0` and the test is a killing test; otherwise `"No test caught the bug."` (`o === 0`, test not killing), `"1 other test caught the bug."` (`o === 1`), `` `${o} other tests caught the bug.` `` (`o >= 2`).
- `TestBox.tsx` renders the claim sentence's bold-ember styling via `data-outcome` on its own `<p className="specimen__claim-sentence" data-outcome={kind}>` with a CSS-drawn cross pseudo-element exactly like the Verdict's claim marks (reuses the same pattern as `.claim__item[data-outcome]`), never an `svg` (criterion 26.4's "hidden from assistive technology" is met the same way the Verdict's cross is: `aria-hidden` via `content: ""` on the pseudo-element).

```ts
// src/screens/specimen/caught-by.ts (pure)
export type CaughtByGroup = { file: string; m: number; tests: { name: string; kind: "property" | "example" }[] };
export type CaughtByView = {
  sentence: string;                 // "K of the N tests failed with the bug in place."
  groups: CaughtByGroup[];
  shownCount: number;
  hidden: number;                   // R; "R more tests are not shown."
  killClassSentence: string | undefined;
};
/** 26.5 to 26.8, 26.12. undefined for a non-killed Bug. */
export function buildCaughtBy(
  killingTests: readonly string[],
  baselineTests: readonly BaselineTest[] | undefined,
  killClass: KillClass | undefined,
  timedOut: boolean,
): CaughtByView | { kind: "no-names"; timedOut: boolean } | undefined;

// src/screens/specimen/covered-by.ts (pure)
/** 26.9. undefined for a non-survivor or an empty coveredBy. */
export function buildCoveredBy(coveredBy: readonly string[] | undefined): TestList | undefined;
```

- `buildCaughtBy` groups `killingTests` (capped to `MAX_TEST_NAMES = 50`, reused from `specimen-view.ts`, unchanged export) by the file part before `::` (an id without `::` groups under its own whole id, with `M` equal to that file's baseline count read the same way, 26.12's exact carve-out), in order of first appearance, each test's `kind` read from the matching `baselineTests` entry when `baselineTests` exists. When `baselineTests` is absent, 26.12 applies: the group text drops to the bare file name with no test kind and the "K of the N…" sentence is omitted — modelled by `buildCaughtBy` returning `sentence: ""` and `CaughtByGroup.m: undefined`-less groups whose `kind` fields are all `undefined`, which `CaughtBySection.tsx` reads to skip the per-test kind label and the top sentence. Returns `{ kind: "no-names", timedOut }` when `killingTests.length === 0` (26.8), letting the component draw "The suite timed out with the bug in place." or "No test names were recorded." in place of the sentence and groups. `killClassSentence` follows 26.7's four-way `killClass` switch, reusing the existing `KillClass` union, drawn as `undefined` for `"unattributed"` or absent.
- `buildCoveredBy` is a thin wrapper over the existing `limit()` helper of `specimen-view.ts` (unchanged), kept as its own exported name because the request's part "11" names the section by its own behaviour, independent of `killedBy`'s shape.

## The screen assembly

```ts
// src/screens/specimen/specimen-view.ts (rewritten; MAX_TEST_NAMES and TestList exports kept)
export type AutopsyView = {
  subject: AutopsySubject;
  mutant: Mutant;
  headline: string;
  breadcrumb: BreadcrumbItem[];
  plate: PlateView;
  creatureState: CreatureState | undefined;
  promise: PromiseView | undefined;
  changeBox: ChangeBox;
  sameLineStrays: SameLineStray[];
  proof: ProofView | undefined;
  claimTests: { heading: string; rows: ClaimTestView[] } | undefined;
  caughtBy: CaughtByView | { kind: "no-names"; timedOut: boolean } | undefined;
  coveredBy: TestList | undefined;
};
export function buildAutopsyView(run: RunModel, mutantId: string): AutopsyView | undefined;
```

`buildAutopsyView` is the single assembly point, composing every function above exactly as `buildSpecimenView` already composes `codeChange`/`witnessView`/`limit` today; it is not a rewrite of the Run-reading logic, only of the shapes it returns. `formatValue`, `WitnessOutcome`-derived types specific to the Autopsy's own outcome labels (`throws: <class>`, `timed out: <message>`, `no outcome: <message>`, reused verbatim from `OUTCOME_LABEL`/`outcomeView` in the current file, unchanged) stay in `specimen-view.ts` because `TheProof.tsx`'s `kind: "text"` branch needs the same three distinct forms criterion 25.4 asks for.

`Specimen.tsx` is rewritten to call `buildAutopsyView`, keep its `useEffect`/`trackEyes` wiring (`use-eye-tracking.ts` is unchanged, decision/retirement table), and render the sections of Requirements 23 to 26 each as `<section className="specimen__section" aria-labelledby="...">`, keeping the class `.specimen__section` so its unscoped `min-width: 0` rule (`specimen-section-shrink.test.ts`) still applies. The headline-not-found and no-run branches keep their existing literal paragraphs and the link "Back to the verdict" (22.7, 22.8; `Specimen.test.tsx` 7.10's assertions carry over unedited in behaviour, retested in a new file per the retirement table).

## Prose classes of the Autopsy

Every class below gets `font-family: var(--font-prose)` in a rule scoped under `.page[data-screen="specimen"]`, at weight 400. No class in this table is at weight 600: unlike the Verdict's `verdict__card-cta`, the Autopsy has no filled button of its own prose (the link "Open the autopsy" inside a Same-line stray row and the foot's "Back to the verdict" are plain links in the data font, matching the Verdict's `.seal__survivors a` and the bar links, not buttons). Titles, ids, labels, file names, status words and the Change box keep the display or data font and are listed under "Verdict data classes" style classification, named here for completeness.

| Class | Element | Weight |
| --- | --- | --- |
| `specimen__description` | the `description` paragraph in "The bug" | 400 |
| `specimen__same-line-sentence` | "StrykerJS made N changes on this line in this run." | 400 |
| `specimen__same-line-state` | "<Species> · <state label>" of a Same-line stray row | 400 |
| `specimen__proof-opening` | "One input, two answers." | 400 |
| `witness__note` | the confirmation sentence (shared class, already Plex under the Landing scope; this table adds the Autopsy scope for the same class name) | 400 |
| `specimen__claim-intro` | the opening sentence of "Tests that say they check it" | 400 |
| `specimen__test-name` | the name of a Test box | 400 |
| `specimen__claim-note` | the Bug sentence and the Others sentence of a Test box | 400 |
| `specimen__caught-sentence` | "K of the N tests failed with the bug in place." | 400 |
| `specimen__kill-class-note` | "Caught by both kinds of test." and its two siblings | 400 |
| `specimen__no-names` | "The suite timed out with the bug in place." / "No test names were recorded." | 400 |
| `specimen__hidden-note` | "R more tests are not shown." / "R more test is not shown." (both sections that show it) | 400 |

Classes kept in the display font (titles): `.specimen__section h2` (unchanged selector and rule), `specimen__promise` (unchanged, display font, 26px, kept by `criterion-text.test.tsx`). Classes kept in the data font (ids, labels, code, status words): `specimen__where`, `specimen__caption`, `specimen__seal-text`, `specimen__change-row`, `specimen__test-file`, `specimen__claim-sentence`, `specimen__claim-ids`, `specimen__failed-count`, the breadcrumb (`.specimen__breadcrumb`, unchanged). This split follows the same rule group 3 used for "Prose classes of the Verdict": an element is prose when the mockup gives it no `font-family` of its own (the mockup's root is IBM Plex Sans), and it is not prose when the mockup sets the data or display font on it directly — read against `Autopsy.dc.html`, whose paragraphs of running prose (the bug description, "One input, two answers.", the confirmation line, the opening sentences of "Tests that say they check it" and "What caught it", the Bug/Others sentences, the "Caught by..." sentence, the "R more..." notices) carry no explicit `font-family` in the mockup's inline styles, while the ids, file names, test kinds and code all declare `'JetBrains Mono'` explicitly.

`test/styles/prose-font-scope.test.ts` is extended in-place by a new, separate test file (not an edit to the sealed one — see "Retirement map") that adds the same two checks group 3 added for the Verdict: every class of this table has a rule under `.page[data-screen="specimen"]` with `font-family: var(--font-prose)` at weight 400, and `font-variant-ligatures: none` is declared exactly once on `.page[data-screen="specimen"]` (criterion 27.13).

## The new style sheet `specimen.css`

A new file `src/styles/specimen.css`, imported from `main.tsx` after `verdict.css` and before `motion.css` (mirroring the import order `verdict.css` already established for group 3). Every rule is scoped under `.page[data-screen="specimen"]`. It holds:

- The head: no new rule (the bar and the breadcrumb already come from `bar.css` and the shared `.specimen__breadcrumb`/`.page__header` rules; `ScreenFrame`'s existing `intro` vs `eyebrow` placement needs no Autopsy-specific override because the breadcrumb is passed as `eyebrow`, which `bar.css` already positions under the rule and above the `<h1>` for every one of the four screens).
- The two-column layout (27.2, 27.9): `.specimen__layout { display: grid; grid-template-columns: minmax(0, 1fr); gap: 32px }` narrower than 1024px; `@media (min-width: 1024px) { .specimen__layout { grid-template-columns: 380px minmax(0, 1fr); gap: 40px } .specimen__plate-column { position: sticky; top: 24px } }`. From 768px to 1023px the plate is drawn as at the narrow width (not sticky), per 27.9.
- The plate frame (23.8, 27.2): a double frame of two elements. `.page[data-screen="specimen"] .specimen__creature { box-sizing: border-box; border: 1px solid var(--rule); padding: 4px; background: var(--ink) }` is the outer frame, and from 768px `width: 380px; height: 380px`. `.page[data-screen="specimen"] .specimen__creature-inner { border: 1px solid var(--rule); padding: 24px }` is the inner frame. 1 + 4 + 1 + 24 = 30 per side, and 320 + 60 = 380. The creature is 320 by 320 and centred in the inner frame. Narrower than 768px the outer frame fits its column and the creature is at most 280px (27.8). `.specimen__creature:empty` keeps `display: none`, and the inner frame is absent with the creature. The `.specimen__plate` rules stay as they are (the old text made `.specimen__creature` a single 8px frame; it no longer does). The caption rule sets `[data-state="survivor"]` to ember and 700 and the other states to bone at 400. The Seal text is bold, chosen by the existing `data-status` (`closed` verdigris, `cracked` ember, other statuses bone), and `.specimen__failed-count` is bone-dim.
- The breadcrumb (22.11): `.page[data-screen="specimen"] .specimen__breadcrumb ol { display: flex; align-items: center }`. The separator is `li + li::before { content: "/"; color: var(--mist); margin: 0 10px 0 0 }`, and the 10px on the other side is the `gap: 10px` of the list, so each side has 10px. The `[aria-current]` item keeps the bone colour, and the separator stays mist. The link keeps `min-height: 44px` with `display: inline-flex; align-items: center`, so the 44px target does not push it off the centre line of the other items. The separator is drawn by the rule alone, with no element and no `svg`, and does not change the whole text of the item that holds the id (22.4).
- The run line (22.12): `.page[data-screen="specimen"] .verdict__run-line` and `.page[data-screen="specimen"] .verdict__spec-name` are restated here: the data font at 14px in mist for the line, and the spec name in bone at 700. The Autopsy then does not depend on the style sheet of the Verdict. Both are data-font rules, as in the Verdict.
- The promise (23.10): `.page[data-screen="specimen"] .specimen__promise { border: 0; padding-left: 0; }` over the unscoped rule of `screens.css` (left border in verdigris, left padding). The unscoped rule stays, because the committed `specimen-retired-classes.test.ts` 28.4 requires a rule for `.specimen__promise`. The font stays the display font at 26px.
- The plate sizes (27.2) otherwise stay: `.page[data-screen="specimen"] .specimen__plate { width: 380px; max-width: 100% }`.
- The sections (27.3): `.specimen__section + .specimen__section { margin-top: 44px; padding-top: 25px; border-top: 1px solid var(--rule) }`, heading `clamp(26px, 2.5vw, 32px)`, description `18px`.
- The Change box (24.12, 27.4): `ChangeBox.tsx` renders `div.specimen__change-box` holding `p.specimen__where` first, then a `table` with the new class `specimen__change-rows`, and the notices after it. The box carries what the committed `autopsy-layout.e2e.ts` 27.4 reads on `.specimen__change-box`: `background: var(--plate); border: 1px solid var(--rule); border-radius: 4px; font-family: var(--font-data); font-size: 14px; overflow-x: auto`. The label is in the data font at 14px in mist, its `code` inheriting that colour, and sits above the first row. `.specimen__change-row { display: grid; grid-template-columns: max-content max-content minmax(0, 1fr) }` keeps its three columns. The line-number column is right-aligned in `var(--mist)`. Every row carries `data-sign` with its sign (`"-"`, `"+"` or `""`), and `[data-sign="+"]` gives an added row `background: var(--ink)` and its `+` sign `var(--ember)`, for a change on one line and for a change on several lines alike; the struck text is in `var(--ember)`. The words "the original" and "with the bug" sit in their own `span.specimen__change-state`, after a space, in `var(--mist)`, so they do not read as code. The rows scroll together: `.specimen__change-rows` declares `white-space: pre` and `overflow-x: auto`, and its `tbody` is `width: max-content; min-width: 100%`, so every row is as wide as the widest line, no `.specimen__change-line` scrolls on its own, the indentation stays lined up and the label does not move. The owner asked for this after a long line showed its own scroll bar and lost its indentation when scrolled.
- The Same-line rows (24.13): each row has `border-top: 1px solid var(--rule)`, the last row also `border-bottom`, `padding: 12px 0` and no gap. The state text "<Species> · <State label>" has `margin-left: auto`, in mist, directly before the link "Open the autopsy", which stays last with `min-height: 44px`. The markup order stays line of the stray, state, link, so the line is at the left.
- The proof columns (25.7, 25.8, 27.5): `TheProof.tsx` moves `p.witness__note` inside `div.specimen__proof-columns` as its third child. The first child stays the input and the second child stays the table (or the two labelled lines). Narrower than 1024px the container is one column (`display: flex; flex-direction: column; gap: 24px`). From 1024px it is a grid: `@media (min-width: 1024px) { .specimen__proof-columns { display: grid; grid-template-columns: 300px minmax(0, 1fr); align-items: start } .specimen__proof-columns > :nth-child(3) { grid-column: 2 } }`, so the note has the left edge of the table and sits under it. Every child keeps `min-width: 0`. The table itself reuses `.witness__table` unchanged.
- The table row names (25.8): `.page[data-screen="specimen"] .witness__table tr:has(td[data-differs="true"]) th { font-weight: 700 }` and the other row names at 400. `WitnessTable.tsx` and the Landing do not change.
- The Test box (27.6): `.specimen__test-box { border: 1px solid var(--rule); padding: 18px; border-radius: 4px }`, `.specimen__claim-sentence[data-outcome="not-held"] { color: var(--ember); font-weight: 700 }` and its `::before` cross, `aria-hidden` via empty content with no text, matching the Verdict's `.claim__item[data-outcome]` pattern byte-for-byte in technique.
- `font-variant-ligatures: none` on `.page[data-screen="specimen"]` exactly once (27.13).
- No `gradient`, `box-shadow`, `text-shadow`, `filter` or `url(` anywhere in the file (27.14; `frame-rules.test.ts`'s general check already covers every sheet, so this is a constraint on authoring, not a new test).

Rules of the old Specimen body removed from `screens.css` and `layout.css` because no class uses them once `.specimen` / `.specimen__details` / `.specimen__change` / `.specimen__line` / `.specimen__mark` / `.specimen__witness` / `.specimen__card*` / `.specimen__species` / `.specimen__state` / `.specimen__outcome` / `.specimen__criterion-id` / `.specimen__kill-class` go: all of the above, plus the `@media (min-width: 768px) { .specimen__witness {…} }` and `@media (min-width: 1024px) { .specimen__plate {…} }` blocks in `screens.css`, and the `.specimen__creature svg` rule in `layout.css` (superseded by the `specimen.css` rule above, which sets the same property under the scoped selector). Rules that stay, unscoped, because a sealed test reads them outside the Autopsy's own scope or because this document's decision 7 keeps them: `.specimen__plate` (base box model, `creature-sizes-table.test.ts` and `verdict.css`'s override both key off it), `.specimen__plate figcaption` (now holds `.specimen__caption` instead of two spans; the rule itself, which sets `display: grid; gap: 0.25rem; margin-top: 1rem`, needs no change because it does not name the children), `.specimen__section` and `.specimen__section h2` (`specimen-section-shrink.test.ts`, `criterion-text.test.tsx`), `.specimen__promise` (`criterion-text.test.tsx`), `.specimen__breadcrumb` and its three descendant rules (unchanged shape: `li + li::before`, `li[aria-current="page"]`), `.specimen__where` and `.page pre` in `layout.css` (reused unchanged by the new Change box's label and by `.witness__code` wherever shared).

## The plate, the Same-line stray rows and the Seal: `creature-sizes-table.test.ts`

- The plate's creature is drawn as today, now inside the double frame: `.specimen__plate` holds `.specimen__creature` (outer frame), which holds `.specimen__creature-inner` (inner frame), which holds the `svg` at the place `specimenPlate` (320 by 320). The new wrapper is a `div` and adds no `svg`, so the sealed test's `PLACE_CONTAINERS` entry `[".specimen__plate", "specimenPlate"]` and its "every `svg` has width and height equal to its place" check both pass unchanged.
- The Seal of criterion 23.3 is drawn by the existing `SealDrawing`, class `seal__drawing`, attributes 64 by 64, exactly like the Verdict's Card and promise rows; `creature-sizes-table.test.ts`'s "a Seal has `seal__drawing`" branch (`expectedSize` returning `CREATURE_SIZES.sealDrawing` for that class) is met without a new branch in the test or in `expectedSize`, because the class and size are unconditional on which screen draws it.
- A Same-line stray row (24.10) draws no creature: its `<li>` has no container from `PLACE_CONTAINERS`, so if it held an `<svg>` the sealed test would fail with "no place for an svg". The design therefore draws no `<svg>` there at all, matching the request's explicit "A row of a Same-line stray SHALL draw no creature."
- No other `<svg>` is added anywhere in the Autopsy: the marks and crosses of a Test box are CSS (decision 9), and the Change box's line numbers, signs and `+`/struck text are plain text and `<span>`/`<del>`/`<ins>` (reusing `promiseLineParts`'s `DiffPart` kinds, the same approach `PromiseBlock.tsx` already uses on the Landing).

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

These properties continue the numbering of the Landing and Verdict properties (1 to 24).

### Property 25: The headline names its state sentence consistently

For any subject, state, killing count and timed-out flag, `autopsyHeadline` returns one string that starts with "Promise " if and only if the subject is `{ kind: "planted" }` and with "Line " if and only if it is `{ kind: "other" }`, holds the digits of `killingCount` in the State sentence if and only if the state is `"killed"` and `killingCount` is at least 1, and gives the same string for the same arguments.

**Validates: Requirements 22.5, 22.6, 22.10**

### Property 26: The Change box context is bounded and the parts round-trip

For any source text, location and replacement, `buildChangeBox` of kind `"rows"` returns at most `CONTEXT_BEFORE` rows with `sign: ""` before the first changed row and at most `CONTEXT_AFTER` after the last, and, for a one-line change, the removed row's parts that are not `added` join to the original line and the parts that are not `removed` join to the replacement-applied line (the round trip of `promiseLineParts`, Property 6, carried into the Change box).

**Validates: Requirements 24.4, 24.5, 24.11**

### Property 27: Same-line strays never include the Bug itself or an uncounted mutant

For any Run_Model and planted-bug subject, `sameLineStrays` returns no entry whose mutant is a ghost, is not counted, or is itself a planted bug (has a `requirement`), and the number of entries it returns equals the number the sentence of criterion 24.9 states.

**Validates: Requirements 24.9, 24.11**

### Property 28: The claim and Bug sentences follow the Verdict's own outcome rule

For any baseline tests, killing tests and criterion id, each row of `buildClaimTests` has a Claim sentence chosen by the first matching claim's outcome (held, not-held, or any other), a Bug sentence that reads "It failed with this bug in place." if and only if the test's id is among `killingTests`, and an Others sentence that is present if and only if the claim did not hold and the row does not already report, via the Bug sentence, that this same test caught the bug with no other killer.

**Validates: Requirements 26.3, 26.4, 26.11**

### Property 29: The shown test names never exceed the limit and the remainder is exact

For any list of killing tests or covered tests, the number of names `buildCaughtBy` or `buildCoveredBy` shows is the smaller of the list's length and `MAX_TEST_NAMES` (50), and the shown count plus the hidden count equals the list's length.

**Validates: Requirements 26.6, 26.9, 26.11**

Reflection: Property 25 is the Autopsy's counterpart to Property 15 (the Verdict headline), stated once because both functions are pure string builders keyed by a small state enum; no second property is needed for the "not found" and "no run" branches, which are literal constants covered by example tests only. Property 26 subsumes a inner round-trip check that would otherwise duplicate Property 6/14; it is kept separate from them because it asserts a different function's contract (row count bounds) in addition to the inherited round trip. Property 27 and Property 29 each state one counting law from the request's own vocabulary ("never includes the Bug itself", "the limit of 50"), matching the two properties the Verdict group already wrote for its own counting rules (Properties 17 and 19).

## Composition of the Autopsy (Requirement 27)

Wide is 1024px and up; narrow is under 768px. Every rule is scoped under `.page[data-screen="specimen"]`, in `specimen.css` (see above); numbers restated here are the ones a browser test measures.

| Criterion | Rule |
| --- | --- |
| 27.1 | Head = bar (Requirement 17, unedited) + rule + breadcrumb (14px, data font, 44px link targets) + `<h1>` (`clamp(36px, 4.2vw, 54px)`) + run line (Requirement 18, criterion 3's component, reused: `RunLine` already takes `RunLineParts \| undefined` and is screen-agnostic) |
| 27.2 | Two columns from 1024px, gap 40px; left column 380px, `position: sticky; top: 24px`; plate frame 380px square (outer frame 380 by 380 with the inner frame, 30px per side), creature 320px, caption/Seal(24px)/count centred |
| 27.3 | Sections stacked, 44px above each rule, 25px from the rule to content, first section no rule; heading `clamp(26px, 2.5vw, 32px)`; Criterion_Text 26px (kept from the unscoped `.specimen__promise` rule); description 18px |
| 27.4 | Change box: plate background, 1px rule border, 4px radius, 14px data font; grid rows of 3 columns; struck text and `+` in ember; added rows ink background; horizontal scroll inside the box |
| 27.5 | Proof: input 300px beside the table from 1024px, stacked under 1024px; table scrolls in its own box |
| 27.6 | Test box: 1px rule border, 18px padding; Claim sentence bold ember with a cross when not held |
| 27.7 | At 1280x800, scrolled to top: bottom of `<h1>`, of the whole plate with caption, and of "The promise" above 800px, for a planted bug of the demo, both runs |
| 27.8 | Narrow: `<h1>`, run line, plate, sections, one column, 16px side padding; creature at most 280px; at 375x812 the `<h1>` and the whole creature frame above 812px |
| 27.9 | 768 to 1023px: one column, plate not sticky, drawn as at 27.2's box model; page frame side padding and bottom space from Requirement 18, criterion 1 (reused, unscoped to the Verdict only in name — the Autopsy repeats the same numbers in its own `specimen.css` rule, because `verdict.css`'s page-padding rule is scoped to `[data-screen="verdict"]` and does not apply here) |
| 27.10 | The Star's page at most 2600px tall at 1280x800 and 5200px at 375x812, both demo runs |
| 27.11 | No horizontal overflow at 375, 768, 1280 for: a planted-bug survivor, a planted-bug killed, a stray survivor, a stray killed, and the page with the longest test name |
| 27.12 | Prose in IBM Plex Sans under the table above, weight 400, scoped to `.page[data-screen="specimen"]` |
| 27.13 | `font-variant-ligatures: none` once, on `.page[data-screen="specimen"]` exactly |
| 27.14 | Every font size at least 14px; no raw colour outside `tokens.css`; no gradient/shadow/filter/`url(` |

The page-padding numbers of criterion 27.9 are restated (not inherited by selector) because `verdict.css`'s `.page[data-screen="verdict"] { padding-left/right/bottom: … }` rule is selector-scoped to the Verdict alone; `specimen.css` declares the same pixel values (16/24/48 side padding at the three breakpoints, 56/96 bottom padding) under its own `.page[data-screen="specimen"]` selector, matching `bar.css`'s existing precedent of giving each of the four screens its own copy of shared numbers rather than a shared class.

## Error handling (Group 4)

| Condition | Handling |
| --- | --- |
| No Run | `<h1>` "Bug not found.", the paragraph "no run is loaded.", the foot link only (22.8) |
| Unknown id | `<h1>` "Bug not found.", the paragraph `No bug with the id "<id>" is in this run.`, the foot link only, no breadcrumb, no plate, no section (22.7). The App sends an unknown id to the Landing_Screen with its notice (sealed `App.test.tsx`, 11.5), so `Bug not found.` is drawn only when `Specimen` is rendered with an id the Run does not hold, which the component tests check. |
| Bug not counted (ghost or not-counted) | `AutopsyPlate` draws no creature and no frame (23.1); "Tests that say they check it", "What caught it" and "Tests that ran this code and passed" are all absent (they require a planted bug or a specific state) |
| Mutation_Report has no source for the file | `ChangeBox` kind `"no-source"`: label, "original line unavailable", and the replacement notice when one exists (24.8) |
| Mutation_Report has source but no replacement | `ChangeBox` kind `"no-replacement"`: removed rows, then "mutated line unavailable" (24.8) |
| No coverage entry, or entry has no text | "The promise" section absent (23.6) |
| No witness for the Bug | "The proof" section absent (25.1) |
| Witness never ran against the Bug (`mutatedOutcome` absent) | "Spec says" line and the confirmation sentence draw; "Bug gives" and the table do not (25.5) |
| No baseline test claims the criterion | "Tests that say they check it" absent (26.1) |
| `killingTests` empty for a killed Bug | "What caught it" shows the Timeout/no-names notice instead of the sentence and groups (26.8) |
| No `coveredBy` for a survivor | "Tests that ran this code and passed" absent (26.9) |
| `baselineTests` absent from the Verdict_File | the caught-by group text drops the test-count suffix and the kind label; the top sentence is omitted (26.12) |

## Testing strategy (Group 4)

Example tests are `*.test.ts(x)` and property tests `*.property.test.ts`, with the fixed seed of `test/setup.ts`. A property test is never in the same file as an example test (`no-fake-tests.md`). Every test name starts with the criterion id. Each property test carries `// Property <n>: <title>. Validates: Requirements <ids>`.

| File (all new) | Guards |
| --- | --- |
| `specimen/autopsy-headline.test.ts`, `autopsy-headline.property.test.ts` (P25) | 22.1, 22.5, 22.6, 22.10 |
| `specimen/autopsy-breadcrumb.test.ts` | 22.2 to 22.4 |
| `specimen/autopsy-plate.test.ts` | 23.1 to 23.4, 23.7 |
| `specimen/autopsy-promise.test.ts` | 23.6 |
| `specimen/change-box.test.ts`, `change-box.property.test.ts` (P26) | 24.1 to 24.8, 24.11 |
| `specimen/same-line-strays.test.ts`, `same-line-strays.property.test.ts` (P27) | 24.9 to 24.11 |
| `specimen/autopsy-proof.test.ts` | 25.1 to 25.6 |
| `specimen/claim-tests.test.ts`, `claim-tests.property.test.ts` (P28) | 26.1 to 26.4, 26.11 |
| `specimen/caught-by.test.ts`, `caught-by.property.test.ts` (P29) | 26.5 to 26.8, 26.11, 26.12 |
| `specimen/covered-by.test.ts` | 26.9 |
| `screens/Specimen.not-found.test.tsx` (new) | 22.7, 22.8: unknown id, no run; the old 7.10 assertions, same expectations, new file |
| `screens/Specimen.sections.test.tsx` (new) | each section absent when its data is absent: no witness (25.1), no criterion text (23.6), no claims (26.1), no `coveredBy` (26.9), not-counted bug (23.1) |
| `screens/Specimen.outcomes.test.tsx` (new) | the distinct outcome texts of 25.4: error, timeout, missing outcome (old 7.4's second test, same three cases, new file) |
| `screens/Specimen.limits.test.tsx` (new) | the limit of 50 names for killing tests and for covered tests (old 7.5/7.6's "at most 50" tests, new file) |
| `screens/Specimen.no-source.test.tsx` (new) | the Change box notices without source and without replacement (old 7.11, new file) |
| `screens/Specimen.breadcrumb.test.tsx` (new) | the two breadcrumb shapes of old 13.15 ("requirement part" / no requirement part), new file |
| `screens/Specimen.plate.test.tsx` (new) | the plate's creature, caption, Seal and count (old 13.15's plate and old 7.1), new file |
| `screens/Specimen.change-box.test.tsx` (new) | the Change box's rows, signs and suffixes for a one-line and a multi-line change, new file |
| `screens/Specimen.claims.test.tsx` (new) | the Test box content: claim/Bug/Others sentences (old 7.5's killed-by list becomes "What caught it"; this file is the new claim-note coverage) |
| `screens/Specimen.caught-by.test.tsx` (new) | grouped killing tests, kill-class sentence, 51-test truncation (old 7.5's two tests) |
| `screens/Specimen.covered-by.test.tsx` (new) | the covered-tests list and its truncation (old 7.6's two tests) |
| `screens/Specimen.title.test.ts` | **stays unchanged** |
| `test/screens/specimen/eye-tracking.test.tsx` | **stays sealed**; `trackEyes`/`use-eye-tracking.ts` is not touched |
| `styles/prose-font-scope-specimen.test.ts` (new) | the Autopsy's own "Prose classes" table and its single `font-variant-ligatures` rule, following the pattern `prose-font-scope.test.ts` already set for the Verdict |
| `test/screens/Verdict.forbidden-words.test.tsx` | **stays sealed**; unaffected, no Verdict text changes |
| `apps/viewer/e2e/autopsy-polish-layout.e2e.ts` (new) | 22.11, 22.12, 23.8 to 23.10, 24.12, 24.13, 25.7, 25.8, 27.15: both demo runs at 1280px, one test per point 1 to 8 (breadcrumb line, run line, double frame, caption and Seal colours, promise, code box, Same-line rows, proof note and row names) |
| `apps/viewer/test/screens/Specimen.polish.test.tsx` (new) | the points that change markup: the inner frame wraps the creature and is absent without it (23.8); `data-state` on the caption (23.9); `p.specimen__where` is the first child of `.specimen__change-box` (24.12); the note is the third child of `.specimen__proof-columns` (25.7) |

### Test map of `test/screens/Specimen.test.tsx` (15 tests)

| Test | Replaced by, or "behaviour gone" |
| --- | --- |
| 7.1 "shows the creature, species, state label and mutant id" | `Specimen.plate.test.tsx`: `23.1 … the plate holds the creature at specimenPlate, the caption reads "<Species> · <state label>", and the mutant id is the whole text of the breadcrumb's last item` (the id moves from a bare `screen.getByText("m1")` match anywhere on the page to the one element Requirement 22, criterion 4 names) |
| 7.2 "shows the original and mutated lines with the file path and 1-based line" | `Specimen.change-box.test.tsx`: `24.5 … a one-line change shows the removed and added lines with the file and the 1-based start line in .specimen__where` |
| 7.3 "shows the criterion id and its full text for a Spec_Mutant" | `specimen/autopsy-promise.test.ts`: `23.6 … the promise line carries the id and the Criterion_Text is the blockquote's whole text` |
| 7.4 "shows the witness input, the expected value and the value of the mutant" | `specimen/autopsy-proof.test.ts`: `25.2 … the table shows one row per key, and the confirmation sentence is shown` |
| 7.4 "renders an error class, a timeout and a missing outcome distinctly" | `Specimen.outcomes.test.tsx`: `25.4 … the three outcome kinds render their own distinct text` |
| 7.5 "lists the killing tests and the kill class of a killed mutant" | `Specimen.caught-by.test.tsx`: `26.5, 26.7 … the killing tests are grouped by file and the kill-class sentence is shown` |
| 7.5 "lists at most 50 of 51 killing tests" | `Specimen.caught-by.test.tsx`: `26.6 … at most 50 names are shown and the remainder is reported` |
| 7.6 "lists the tests that ran the code without failing for a survivor" | `Specimen.covered-by.test.tsx`: `26.9 … the covered tests are listed for a survivor` |
| 7.6 "lists at most 50 covering tests" | `Specimen.covered-by.test.tsx`: `26.9, 26.11 … at most 50 covering tests are shown` |
| 7.7 "says that no test runs the code of an in-the-dark mutant" | `Specimen.plate.test.tsx`: `22.6 … the State sentence for an in-the-dark bug reads "No test runs this code."` (the old free-floating paragraph is replaced by the headline's own State sentence; the exact phrase was already this one, so no wording changes) |
| 7.10 "shows the id and a link to the Verdict screen for an unknown id, with no creature" | `Specimen.not-found.test.tsx`: `22.7 … an unknown id shows "Bug not found.", the named paragraph, the link, and no creature, no breadcrumb, no plate, no section` |
| 7.11 "shows the replacement, path, line and a notice when the report has no source" | `Specimen.no-source.test.tsx`: `24.8 … no source gives the label, the notice, and the replacement when the report holds one` |
| 7.12 "omits the criterion section when the verdict lacks the criterion" | `Specimen.sections.test.tsx`: `23.6 … the promise section is absent without a coverage entry, and the bug section stays` |
| 7.12 "omits the criterion section when the criterion has no text" | `Specimen.sections.test.tsx`: `23.6 … the promise section is absent without criterion text` |
| 7.12 "shows the witness without the mutant's value when mutatedOutcome is absent" | `specimen/autopsy-proof.test.ts`: `25.5 … a witness that never ran against the bug omits "Bug gives" and the table` |

### Test map of `test/screens/Specimen.design.test.tsx` (11 tests)

| Test | Replaced by, or "behaviour gone" |
| --- | --- |
| 13.15 "the breadcrumb of a Spec_Mutant has the requirement part" | `Specimen.breadcrumb.test.tsx`: `22.3 … a planted bug's breadcrumb carries "Requirement <n>, <title>"` (text changes from `"requirement 2.1"` to the new `"Requirement <n>, <title>"` form the request's part 2 asks for; **behaviour changed**, not merely moved — see conflict 1 below) |
| 13.15 "the breadcrumb of a mechanical mutant has no requirement part" | `Specimen.breadcrumb.test.tsx`: `22.3 … an other bug's breadcrumb has no requirement item` |
| 13.15 "the plate holds the creature and a caption with the Species and the state" | `Specimen.plate.test.tsx`: `23.2 … the caption reads "<Species> · <state label>"` |
| 13.15 "the promise is a blockquote with the Criterion text" | `specimen/autopsy-promise.test.ts` / `criterion-text.test.tsx` (sealed, unedited: it already opens the Specimen with `.specimen__promise` and reads its whole text; still passes because the class and its whole-text contract do not change) — new behaviour test in `specimen/autopsy-promise.test.ts`: `23.6 …` |
| 13.15 "the change is one block with a - line and a + line" | `Specimen.change-box.test.tsx`: `24.5 … the removed row carries the "-" sign and the added row the "+" sign` (the `.specimen__mark` element is gone; the sign now lives in `data-sign` and a text column, matching 24.1-24.4's own column layout — **behaviour changed**, see conflict 2) |
| 13.15 "the witness is three cards: input, the spec demands, the mutant gives" | `specimen/autopsy-proof.test.ts`: `25.1, 25.2 …` (three cards become the shared input block plus a table/two-line form, matching the Landing's own witness presentation — **behaviour changed**, see conflict 3) |
| 13.15 "a missing witness omits only the witness section" | `Specimen.sections.test.tsx`: `25.1 … the proof section is absent without a witness, the other sections stay` |
| 13.15 "a missing Criterion text omits only the promise section" | `Specimen.sections.test.tsx`: `23.6 … the promise section is absent without criterion text, the other sections stay` |
| 13.6 "the h1 is 'The Oathbreaker' for the Spec_Mutant fixture" | behaviour gone: the `<h1>` is no longer the Species name. It is now the State sentence of Requirement 22 ("Promise 2.1 was broken. No test failed." for the fixture's `m6`). Replaced by `specimen/autopsy-headline.test.ts`: `22.1, 22.5 …` |
| 13.6 "the h1 is 'Specimen not found' for an unknown id" | behaviour gone (text changes to "Bug not found."): replaced by `Specimen.not-found.test.tsx`: `22.7 …` |
| 13.18 "the creature is drawn at the plate size" | `test/ui/creature-sizes-table.test.ts` (sealed, unedited: its own `m6` render and width/height check already cover this unconditionally) — no new test needed; the behaviour is unchanged |

## Audit against committed tests

Each edit was run against the committed tests of every file it touches, following the pattern of the Verdict group's own audit.

1. **`Specimen.test.tsx` 7.1's `screen.getByText("m1")`.** This sealed test is retired (see the test map), so it imposes no constraint on the new screen; its replacement (`Specimen.plate.test.tsx`) reads the id from the one element the new Requirement 22, criterion 4 names, not from an unscoped text match. No conflict with a surviving sealed test: no other sealed file calls `screen.getByText` on a bare mutant id string outside the two retired files.
2. **`criterion-text.test.tsx` (sealed, two describe blocks, four tests).** The `SealGrid` block is untouched by this group. The "Specimen promise" block opens the screen with `openSpecimen(text)` and reads `.specimen__promise`'s whole text and its `code` children. `buildPromiseView`/`ThePromise.tsx` keep rendering the Criterion_Text through the same `<CriterionText text={criterionText} />` inside a `<blockquote className="specimen__promise">`, so both tests ("15.6 … backticks", "15.8 … `<b>`") pass unchanged. No conflict.
3. **`test/ui/creature-sizes-table.test.ts` (sealed).** Its `screens` list renders `<Specimen mutantId="m6" />` directly (not through routing) and checks every `svg` against `PLACE_CONTAINERS`. The new `AutopsyPlate` keeps the creature inside `.specimen__plate` at `specimenPlate`; no other `<svg>` is added anywhere in the Autopsy (decision 9, "The plate, the Same-line stray rows and the Seal" section above). No conflict.
4. **`test/bestiary/creature.glyph-size-floor.test.ts` line 43 (sealed).** It calls `creature(…, CREATURE_SIZES.specimenPlate)` directly, never through the screen. Unaffected.
5. **`test/screens/specimen/eye-tracking.test.tsx` (sealed).** It renders `<Specimen mutantId="m1" />` and reads `[data-kind="eye"]` elements and `window.addEventListener`/`removeEventListener` calls. The rewritten `Specimen.tsx` keeps the same `creatureBox` ref, the same `useEffect`/`trackEyes(box, reduced)` call and the same conditional `hasCreature` re-attach logic (decision/"screen assembly" section); `use-eye-tracking.ts` is not edited. No conflict.
6. **`test/styles/specimen-section-shrink.test.ts` (sealed).** Reads the unscoped `.specimen__section` rule for `min-width: 0`. That rule is not touched (decision 7). No conflict.
7. **`App.test.tsx` 11.4 "a mutant route with a Run shows the Specimen" (sealed).** Reads `heading() === "specimen"` (the `data-screen` attribute, unchanged) and `screen.getByText("m1")`. The fixture's `m1` is a mechanical mutant (`EqualityOperator`, no `requirement`), so its breadcrumb's last item holds the text `"m1"` — the one element named by criterion 22.4 — and `screen.getByText("m1")` still matches it (the text is still present, now scoped to one element rather than appearing loosely; `getByText` matches an element's own text node regardless of which element it is, as long as exactly one element has that text, which holds here because the breadcrumb id and the headline's "Line n of file was changed." sentence do not repeat the bare string `"m1"` elsewhere). No conflict.
8. **`test/app/run-context.test.tsx` line 62 (sealed).** Reads a parsed route object `{ kind: "specimen", mutantId: "m1" }` from `parseHashRoute`, never from the screen's own output. Unaffected.
9. **`test/router/routes.test.ts` (sealed).** Tests `parseHashRoute` only. Unaffected.
10. **`e2e/bar-layout.e2e.ts`, `e2e/overflow.e2e.ts`, `e2e/reduced-motion.e2e.ts`, `e2e/console-and-network.e2e.ts`, `e2e/screenshots.e2e.ts` (all committed).** Each visits `#/mutant/${NAMED_MUTANT_ID}` (or every route in `buildRouteList`) and asserts only `h1.page__title` is visible and, for a `#/mutant/` route, that `.specimen__section` exists (`screenshots.e2e.ts`, `reduced-motion.e2e.ts`, `console-and-network.e2e.ts`, `overflow.e2e.ts`) or that the bar's mark/links/rule sit as `bar-layout.e2e.ts` expects (unaffected, since the Autopsy draws the same bar through `ScreenFrame`, unedited). The rewritten screen keeps `.specimen__section` as the class of every section (decision/"screen assembly"), and at least one section is always drawn for the named mutant (`oath-7.4-negative-discount-allowed`, a planted bug with a witness, a promise, killing tests in `after` and strays on its line, so every section renders in at least one of the two demo runs these e2e files exercise through `#/demo/before`). No conflict.
11. **`e2e/verdict-pages.e2e.ts` line 68, 87 (sealed, Verdict-only).** Reads `.specimen__plate` inside the Verdict's Card (`${PAGE} .specimen__plate` where `PAGE` is the Verdict's scope), not inside the Autopsy screen. The unscoped `.specimen__plate` box model this document keeps (decision 7) is exactly what the Verdict's own scoped override (`verdict.css`'s `.page[data-screen="verdict"] .specimen__plate`) still overrides; this group changes neither rule. No conflict.
12. **`e2e/verdict-card-layout.e2e.ts` line 156 (sealed, Verdict-only).** Same reasoning: reads `${CARD} .specimen__plate`, the Verdict's own card, unaffected by this group.
13. **`e2e/verdict-polish-layout.e2e.ts` lines 262 to 285 (sealed).** This test follows a stray link from the Verdict's Strays block and then reads `.specimen__where`, `.specimen__where code` and `.specimen__where span` on the resulting Autopsy page, expecting the file text in the `code` child and the line number in a `span` child. The rewritten `ChangeBox`'s label keeps this exact two-child shape: `<p className="specimen__where"><code>{file}</code> · line <span>{startLine}</span></p>`, matching `.specimen__where code` and `.specimen__where span` precisely (the request's part 7 gives this same label format: `<file> · line <n>`). No conflict; this was the one sealed test that most tightly constrains the Change box's label markup, and the design was written to satisfy it directly rather than adjust it.
14. **`test/screens/criterion-text.test.tsx` and `test/ui/creature-sizes-table.test.ts` together pin `.specimen__plate`'s and `.specimen__promise`'s class names and inner shapes** exactly as decision 7 and the "screen assembly" section describe; no rule or component touches either class's existing contract.
15. **`cross-cutting.test.tsx` 10.6 (Tab reachability), 10.5 (creature-link shape and label), 10.10 (20-word sentences), 10.4 (no font-size under 14px), 10.11 (one `h1` per screen), 10.9 (no `<img>`/emoji), 11.9 (no storage).** All run `eachScreen` over the five screens including `#/mutant/m1`. The rewritten screen: keeps exactly one `<h1>`; adds no `.creature-link` (the Autopsy plate uses `Creature` directly, as today, not `CreatureLink`; the Same-line stray row's "Open the autopsy" is a plain `<a>`, not a `.creature-link`, so 10.5's "every creature link... carries a shape and a text label" rule, which only scans `.creature-link` elements, is not newly exercised there — matching the Verdict's own stray links in group 3, which are likewise plain `<a>` elements per that group's conflict 7); every new sentence (the headline, the State sentence, the Claim/Bug/Others sentences, the caught-by sentence, the kill-class sentence, the hidden-count notice) is one short clause of well under 20 words with no exclamation mark; every new class declares no inline font-size under 14px (all sizes in `specimen.css` are 14px, 18px, or `clamp(26px, 2.5vw, 32px)`/`clamp(36px, 4.2vw, 54px)`, whose smallest bound is 26px and 36px); no `<img>` or emoji is introduced; every link and the breadcrumb's `<a>` remain Tab-reachable through the native `tabIndex` of `<a>`/`<li>` text (no new non-interactive element claims a `tabindex`); no storage or cookie write is added. No conflict.
16. **`class-rules.test.ts` (sealed).** Every new class used in a `className` (`specimen__caption`, `specimen__seal-line`, `specimen__seal-text`, `specimen__failed-count`, `specimen__change-box`, `specimen__change-row`, `specimen__where` (existing), `specimen__same-line-sentence`, `specimen__same-line-state`, `specimen__proof-columns`, `specimen__proof-opening`, `specimen__claim-intro`, `specimen__test-box`, `specimen__test-file`, `specimen__test-name`, `specimen__claim-sentence`, `specimen__claim-ids`, `specimen__claim-note`, `specimen__caught-sentence`, `specimen__kill-class-note`, `specimen__no-names`, `specimen__hidden-note`, `specimen__layout`, `specimen__plate-column`) gets a rule in `specimen.css` in the same commit that introduces the class, following this test's "every class name in a className has a selector" rule. No conflict, by construction.
17. **`no-inline-style.test.ts` (sealed).** No new `.tsx` under `src` writes a `style` attribute; every size and colour in the design comes from a class rule in `specimen.css`. No conflict.
18. **`frame-rules.test.ts`, `shrink-and-scroll.test.ts` (sealed, general, not scoped to one screen's classes).** New rules that declare `flex`/`flex-basis`/`grid-column` under `.page[data-screen="specimen"]` (the two-column layout, the proof columns) also declare `min-width: 0` or a non-`visible` overflow in the same selector, following the same discipline group 3's rules used (`.specimen__layout`, `.specimen__proof-columns > *` all get `min-width: 0`). The new `white-space: pre`/`pre-wrap` rule on the Change box's text column declares `overflow-wrap: anywhere`, satisfying `shrink-and-scroll.test.ts`'s pre/pre-wrap check. No font size under 14px is introduced (`frame-rules.test.ts` 10.4). No creature container exceeds 320px (`frame-rules.test.ts` 13.18; the plate stays 320px, the Same-line stray row has no creature at all). No conflict.
19. **`verdict-retired-classes.test.ts` (sealed, Verdict-only).** Scans for the retired Verdict panel/strip/legend/run-bar classes. This group adds no class matching that pattern. No conflict.
20. **`tokens.test.ts`, `tokens.design.test.ts`, `no-raw-colour.test.ts`, `amber-only-lock-log.test.ts`, `hunt-blocked-colour.test.ts`, `plain-nowrap.test.ts` (all sealed, general).** No new raw colour, no new `--amber` use, no change to the Hunt or the Plain_View. No conflict.
21. **`prose-font-scope.test.ts` (sealed).** Its own assertions (`PLEX`, `MONO`, `DISPLAY`, the Verdict-only `VERDICT_PROSE`/`VERDICT_DISPLAY`/`VERDICT_DATA` lists, and the generic "every rule scoped under `.page[data-screen="..."]`" check) read the full set of style sheets. Every new rule this group adds matches that generic check (`^\.page\[data-screen="[a-z-]+"\] \S`, which `specimen` satisfies as well as `verdict` and `landing`), weights 400/600 only, no `font` shorthand, no raw colour, and font sizes at or above 14px (`specimen.css`'s smallest prose size is 14px for the Change box's own data-font text, and 16/18px for the prose table's classes). The sealed file's own `VERDICT_PROSE`/`VERDICT_DISPLAY`/`VERDICT_DATA` constants name only Verdict classes, so no Autopsy class is checked against them and none is newly excluded; its one assertion that scans *all* `prose` rules for the generic scope pattern is satisfied because every new rule's selector starts with `.page[data-screen="specimen"] `. No conflict: the Autopsy needs no edit to this file and no replacement of it, unlike the Verdict group, which had to retire and rewrite it because the Verdict was its *second* screen to use the prose token and the sealed file's first assertion enumerated the Landing's selector literally. Here, the generic assertion already covers a third screen without modification. The Autopsy's own table is checked by the new `prose-font-scope-specimen.test.ts` instead of by editing the sealed file, so nothing sealed is touched.
22. **`screenshots.e2e.ts`, `reduced-motion.e2e.ts`, `console-and-network.e2e.ts`, `overflow.e2e.ts` second pass.** Re-examined for the *reduced-motion* assertion specifically: these files toggle `prefers-reduced-motion` and expect the same elements visible. `specimen.css` declares no `transition` or `animation` anywhere (decision 10), so the global reduced-motion rule in `motion.css` (unedited) continues to zero out only what little exists (the creature's own erase animation, unaffected by this group). No conflict.

The points of the polish (Requirements 22.7, 22.11, 22.12, 23.7 to 23.10, 24.12, 24.13, 25.7, 25.8 and 27.15) continue the numbering:

23. **`autopsy-layout.e2e.ts` 27.2 and 27.9 read `.specimen__creature` as 380 by 380 with the creature 320.** A design that made `.specimen__creature` the inner frame (370 wide) would fail them. *Correction:* `.specimen__creature` is the outer frame, and the inner frame is a new child, `.specimen__creature-inner`.
24. **`Specimen.plate.test.tsx` 23.2 and 23.7.** 23.2 finds one element whose own text is the whole caption, and 23.7 requires `childElementCount` 0 on `.specimen__caption`, `.specimen__seal-text` and `.specimen__failed-count`. The mockup's split caption (Species in bone, state word in ember) is blocked by both. *Correction:* the whole caption is ember and bold for a survivor, chosen by `data-state`, and the two assertions are named for the owner. They are not edited.
25. **`Specimen.change-box.test.tsx` 24.3 and `verdict-polish-layout.e2e.ts` (the reads of `.specimen__where`, `.specimen__where code`, `.specimen__where span`); `autopsy-layout.e2e.ts` 27.4.** The label keeps its tag, class and children and moves inside the box as its first child. 27.4 reads the border, background and `overflow-x` of `.specimen__change-box`, so that class becomes the container of the label and the rows.
26. **`Specimen.proof.test.tsx` 25.1 and `autopsy-layout.e2e.ts` 27.5.** 25.1 reads the order (input, table, note) by `querySelector`, and moving the note into `.specimen__proof-columns` keeps it. 27.5 reads `> :first-child` and `> :nth-child(2)`, and the note is the third child. The Landing tests `witness-dom.test.tsx` and `landing-witness-layout.e2e.ts` are not touched, because `WitnessTable.tsx` and `WitnessBlock` do not change.
27. **`specimen-retired-classes.test.ts` 28.4** requires rules for `.specimen__plate`, `.specimen__plate figcaption`, `.specimen__promise` and `.specimen__where`. The unscoped rules stay, and the Autopsy overrides are scoped under `.page[data-screen="specimen"]`.
28. **`prose-font-scope.test.ts`, `prose-font-scope-specimen.test.ts` and `autopsy-prose-font.e2e.ts`.** The new classes `specimen__creature-inner` and `specimen__change-rows` carry no prose text, so they are not added to the table "Prose classes of the Autopsy". The rules added for `.verdict__run-line` and `.verdict__spec-name` are in the data font, as in the Verdict.
29. **`autopsy-pages.e2e.ts` (the not-counted bug has no frame box).** The inner frame is absent with the creature, and `.specimen__creature:empty` stays `display: none`.
30. **`autopsy-pages.e2e.ts` holds no browser test of an unknown id.** The line of task 26.2 that lists one is addressed in the task notes, not here.
31. **The heights of Requirement 27 (criteria 7, 8 and 10) stay met.** The plate stays 380 high, the code box adds one label row of 14px text, and the Same-line rows add 24px of padding each. The task measures them with the committed `autopsy-pages.e2e.ts` and `autopsy-layout.e2e.ts`.

## Points completed where the request was silent

- **The breadcrumb's requirement-title item changes its text from `"requirement 2.1"` (today's lower-case, bare criterion id) to `"Requirement <n>, <title>"`.** The request's part 2 gives this new form directly ("`Requirement <n>, <title>` for a planted bug when the Run holds the title"), and Requirement 22, criterion 3 confirms it. This is a deliberate behaviour change the two retired Specimen tests fixed under the old wording; it is named in the retirement table (conflict-equivalent 1) rather than silently reconciled, because `no-fake-tests.md` forbids weakening a sealed assertion to make an old test pass — the correct action, taken here, is to retire the test and write its replacement against the new, required text.
- **The old three-card witness layout (`"input"`, `"The spec demands"`, `"The mutant gives"`) is replaced by the shared Landing-style input-block-plus-table.** The request's part 8 asks for "the input and the table of the Landing (the same components...)", so this is not left open; the design reuses `witnessCall`/`witnessView` and extracts `WitnessTable`/`WitnessInput` rather than inventing new markup, which is the most direct reading of "the same components."
- **The exact class names of every new element** (`specimen__caption`, `specimen__change-row`, `specimen__test-box`, and the rest) are the design's own choice, following the existing `specimen__<noun>` convention; the request does not name them, and no sealed test constrains any name this document introduces (the audit above checks this explicitly for each sealed file).
- **Where `buildCaughtBy` groups a killing-test id with no `::`** (criterion 26.6's "A killing test whose id holds no `::` SHALL be in a group whose text is `<file> · K of its M tests`" is ambiguous about what "file" means for such an id): this design reads the *whole id* as both the group key and the group's "file" text, so the group's heading becomes `` `${id} · K of its M tests` `` with `M` equal to the count of baseline tests whose id also has no `::` and equals that same id (effectively a group of one, matching the criterion's literal wording that such an id "SHALL be in a group" without further splitting). This affects no committed test and no demo-run data (every baseline test id in both demo runs' fixtures contains `::`), so it is recorded here as a completed ambiguity rather than raised as an open question.
- **`specimen.css`'s import position** (after `verdict.css`, before `motion.css`) is the design's own choice, following the precedent `verdict.css` set relative to `bar.css` and `screens.css`; no criterion fixes an import order, and no test reads `main.tsx`'s import list.

## Pull-request grouping: Group 4

One pull request. Order of the work: the two-file deletion (Requirement 29, criterion 1, its own commit, deletions only); the pure functions, one task per section (headline and breadcrumb; plate and promise; Change box and Same-line strays; proof; claim tests; caught-by and covered-by); the screen assembly (`specimen-view.ts` rewrite, `Specimen.tsx` rewrite, `Breadcrumb.tsx`, `AutopsyPlate.tsx`); the shared `WitnessTable`/`WitnessInput` extraction (its own task, touching `WitnessBlock.tsx` only to call the extracted components, with a diff that proves the Landing's own DOM is unchanged); the new style sheet `specimen.css` and the removal of the superseded rules from `screens.css`/`layout.css`, in the same commit as the components that need them, split by section as the Verdict group split its own composition commits; the prose rules and `prose-font-scope-specimen.test.ts`; the browser tests of Requirement 27's numbers; a checkpoint with no commit. A task that needs more than six source files is split, following the convention of groups 1 to 3. Files outside `apps/viewer`, `.kiro/specs/bestiary-story` and `.kiro/steering/bestiary.md` are not changed, and no task in this group touches `bestiary.md`.

# Group 5 and 6: the History and the Plain view (Requirements 30 to 36)

This part of the design covers the fourth message of the spec. Groups 1 to 4 above do not change. Behaviour, exact texts and limits are in `requirements.md` (Requirements 30 to 36). This part records decisions, interfaces, the retirement map and the audit against committed tests, following the pattern the Verdict and Autopsy parts above set.

## Group 5 and 6 overview

Decisions:

1. **Functional core, imperative shell** (ADR 0005). Every text, grouping, ordering and limit the History and the Plain view show is a pure function in a new `.ts` file with no `react` import. `Hunt.tsx` and `PlainView.tsx` call them and draw.
2. **`TimelineEntry` and `buildTimeline` gain no field** (Requirement 35, criterion 4; also stated by the owner's message). The two groups read the `HistoryRecord` list directly from `run.history` for the fields `buildTimeline` does not carry (`coverageCounts`, `coverageByCriterion`, `statusCounts`), pairing each `HistoryRecord` with the `TimelineEntry` at the same position (both are built from `run.history` by index; a new pure function `orderRecords` gives the same order as `buildTimeline` without duplicating its sort, by sorting the same way and returning the *records*, not `TimelineEntry` values, then the row builder zips `buildTimeline(history)` and `orderRecords(history)` positionally). This keeps the sealed `buildTimeline`/`TimelineEntry` contract untouched while giving the new row builder everything Requirement 31 needs.
3. **`#/history` is a second address of the Hunt route**, decoded in `parseHashRoute` by adding one `case` that returns the same `{ kind: "hunt" }` object literal shape the `"#/hunt"` case returns. `routes.test.ts` is not edited (Requirement 35, criterion 3); a new file tests the new hash.
4. **The old `<h1>` ("The hunt") and the old label text "survivors after this run: N" leave.** They are replaced by the new headline function and the new Result line. The Result line keeps the class `hunt__survivors` and no `hunt__result` class is drawn (criteria 31.5 and 35.7; sealed `Hunt.test.tsx` 8.2). `screenTitle`'s `hunt` case, its signature and `Hunt.title.test.ts` are untouched and unused by `Hunt.tsx` (criterion 30.4), matching how the Verdict and the Autopsy already stopped calling their own retired `screenTitle` cases.
5. **`Hunt` keeps its existing props shape `{ lockLog }`.** `App` passes no `lockLog`, unchanged (criterion 31.10, Requirement 35 criterion 1). The merge of runs and blocked attempts by time (`mergeItems`, already in `Hunt.tsx`) is unchanged; this group only changes what a run `<li>` renders inside, not how runs and blocked attempts interleave.
6. **No run line on the History.** `Hunt` passes no `intro` to `ScreenFrame` (criterion 30.9): the screen's only sources are the History_File and the Mutation_Report, never a Verdict_File, so there is no run line to build. This differs from the Autopsy, which reuses the Verdict's `runLineParts`/`RunLine`.
7. **The Plain view draws no run line and passes no `intro` to `ScreenFrame`** (Requirement 33, criterion 3), because the sealed `plain-numbers.e2e.ts` forbids the time, the test count and the commit that a run line holds.
8. **Every rule of the History is scoped under `.page[data-screen="hunt"]` in a new `hunt.css`; every rule of the Plain view under `.page[data-screen="plain"]` in a new `plain.css`.** The two exceptions are the unscoped rules Requirement 35, criterion 8 and Requirement 19 already name as shared and sealed-test-guarded: `.hunt__blocked` (with `var(--amber)`, read by `hunt-blocked-colour.test.ts` and `amber-only-lock-log.test.ts`) and `.table-scroll`/`.table-scroll td`/`.table-scroll th button:hover` (read by `layout.test.ts`, `plain-nowrap.test.ts`, `shrink-and-scroll.test.ts`, `amber-only-lock-log.test.ts` 9.7). Both stay exactly where they are, in `screens.css` and `layout.css`.
9. **The Seals of the History are drawn by the existing `SealDrawing`** (`seal__drawing`, 64 by 64, scaled down by CSS to 18px, Requirement 32 criterion 5), exactly as the Verdict's promise rows already do. No new Seal component.
10. **The killed-list creature is drawn by the existing `CreatureLink` at the place `huntEntry`** (48px), unchanged from today's `Hunt.tsx` (`Killed` component). Only the surrounding sentence, the grouping into a `details` for long lists, and the ordering of the ids in every list, folded or not, are new.
11. **No new `svg` anywhere in either screen.** The Plain view already draws none (`PlainView.test.tsx` 9.7, kept sealed); the History adds only Seals (already an `svg` place) and creature links (already an `svg` place). No mark, cross or chevron is needed by Requirements 30 to 34, unlike the Verdict's claim marks or the Autopsy's claim crosses.
12. **The History and the Plain view set their prose in IBM Plex Sans**, the same token and weights as the Landing, the Verdict and the Autopsy (Requirement 8, criterion 2, extended by Requirement 35, criterion 10). Each prose element has its own class, listed once per screen in "Prose classes of the History" and "Prose classes of the Plain view" below. No new font file and no new weight.
13. No dependency, no token, no inline style, no animation or transition is added.

```mermaid
flowchart TB
    subgraph Shell5["History shell (.tsx)"]
        Hunt --> ScreenFrame
        Hunt --> HistoryHeadline & HistoryIntro & Legend & Timeline & BlockedRow & HistoryFoot
        Timeline --> HistoryRow
        HistoryRow --> SealStrip & CoverageLine & ResultLine & NewlyCaught & NewlyGuarded & KilledList
        KilledList --> CreatureLink
        SealStrip --> SealDrawing
    end
    subgraph Core5["History core (.ts, no react)"]
        historyHeadline
        orderRecords
        buildSealStrip
        buildCoverageLine
        buildResultLine
        buildNewlyCaught
        buildNewlyGuarded
        orderKilledList
        buildLegend
    end
    buildHistoryView --> historyHeadline & orderRecords & buildSealStrip
    buildHistoryView --> buildCoverageLine & buildResultLine & buildNewlyCaught & buildNewlyGuarded
    buildHistoryView --> orderKilledList & buildLegend

    subgraph Shell6["Plain view shell (.tsx)"]
        PlainView --> ScreenFrame2["ScreenFrame"]
        PlainView --> Counts & PlainTable
        PlainTable --> HeaderRow & BodyRow
        BodyRow --> StateCell
    end
    subgraph Core6["Plain view core (.ts, no react)"]
        caughtByText
        kindOfChangeText
        initialSortState
    end
    buildRows --> caughtByText & kindOfChangeText
```

## The History (Requirement 30, 31)

### File map

```text
src/screens/hunt/
  history-headline.ts    historyHeadline (30.3)
  history-rows.ts        orderRecords, buildSealStrip, buildCoverageLine, buildResultLine (31.1, 31.3 to 31.5)
  newly-caught.ts         buildNewlyCaughtSentence, buildNewlyGuardedSentence (31.6, 31.7)
  killed-order.ts         orderKilledList (31.9)
  legend.ts               buildHistoryLegend (30.7)
  history-view.ts         buildHistoryView: assembles the above into one view per screen render
src/screens/
  Hunt.tsx                rewritten: headline, legend, one HistoryRow per Record, blocked rows, foot
src/router/
  routes.ts               one added case, "#/history" -> { kind: "hunt" }
src/styles/
  hunt.css                new; every rule scoped `.page[data-screen="hunt"]`
```

### Pure functions

```ts
// src/screens/hunt/history-headline.ts (pure, no react import)
import type { HistoryRecord } from "trick-or-test/report";

/** The History's single <h1> text (30.3). First matching case wins. Never throws. */
export function historyHeadline(records: readonly HistoryRecord[]): string {
  if (records.length === 0) return "No history was loaded.";
  const ordered = orderRecords(records);
  const first = ordered[0];
  const last = ordered[ordered.length - 1];
  const n = ordered.length;
  if (n >= 2 && first?.coverageCounts !== undefined && last?.coverageCounts !== undefined) {
    return `${n} runs. Promises guarded ${first.coverageCounts.guarded} → ${last.coverageCounts.guarded}.`;
  }
  if (n === 1 && first?.coverageCounts !== undefined) {
    const a = first.coverageCounts.guarded;
    return a === 1 ? "1 run. 1 promise guarded." : `1 run. ${a} promises guarded.`;
  }
  return n === 1 ? "1 run." : `${n} runs.`;
}
```

```ts
// src/screens/hunt/history-rows.ts (pure, no react import)
import type { CriterionId, CoverageStatus, HistoryRecord } from "trick-or-test/report";

/**
 * Records in the same order buildTimeline gives TimelineEntry values (by `time` ascending,
 * ties by the time text, then by file order). Returns records, not TimelineEntry, so a row
 * builder can read coverageCounts/coverageByCriterion/statusCounts that buildTimeline omits.
 * Mirrors buildTimeline's own sort exactly (same comparator), so the two stay in lock-step
 * when zipped by index. Pure; does not mutate `history`.
 */
export function orderRecords(history: readonly HistoryRecord[]): HistoryRecord[] { /* … */ }

export type SealGroup = { requirement: string; statuses: CoverageStatus[] };
/** Groups a Record's coverageByCriterion by requirement number, in first-appearance order (31.3). */
export function buildSealStrip(
  entries: readonly { criterion: CriterionId; status: CoverageStatus }[] | undefined,
): SealGroup[] { /* … */ }

export type CoverageLineView = {
  parts: { word: string; count: number; emphasis: boolean }[];
  unguardedIds: string[];
  unguardedMore: number;
};
/** The Coverage line's parts and the (capped) unguarded ids (31.4). undefined when all four counts are 0. */
export function buildCoverageLine(
  counts: Record<CoverageStatus, number> | undefined,
  byCriterion: readonly { criterion: CriterionId; status: CoverageStatus }[] | undefined,
): CoverageLineView | undefined { /* … */ }

export type ResultLineView = { caught: number; gotThrough: number };
/** C = Killed + Timeout, G = Survived (31.5). Never reads Ghost/InvalidWitness/CompileError/NotApplicable. */
export function buildResultLine(
  statusCounts: Record<string, number> | undefined,
): ResultLineView | undefined { /* … */ }
```

```ts
// src/screens/hunt/newly-caught.ts (pure, no react import)
/** Run 1's sentence, or undefined when M is 0 (31.6). */
export function firstRunSentence(newlyKilledCount: number): string | undefined { /* … */ }

/** Run N (N >= 2)'s sentence: "Since run P: M bugs newly caught." etc (31.7). */
export function sinceRunSentence(runNumber: number, newlyKilledCount: number): string { /* … */ }

/**
 * The Newly guarded sentence (31.7): the ids unguarded in the previous Record and guarded in
 * this one, in this Record's coverageByCriterion order, at most five named, "and R more" past
 * that. Returns undefined when no id qualifies or either Record lacks coverageByCriterion.
 */
export function newlyGuardedSentence(
  previous: readonly { criterion: string; status: string }[] | undefined,
  current: readonly { criterion: string; status: string }[] | undefined,
): string | undefined { /* … */ }
```

```ts
// src/screens/hunt/killed-order.ts (pure, no react import)
import type { RunModel } from "../../loader/run-model.js";

/**
 * Reorders a Newly caught list (31.9), for EVERY list, a Long list or not: planted bugs first (by
 * their Criterion's position in the open Run's coverage list), then strays (by Species order,
 * Unclassified last), then ids the Run does not hold. Ids of the same group keep their
 * `newlyKilledIds` order. A permutation of the input; never drops or adds an id.
 */
export function orderKilledList(ids: readonly string[], run: RunModel): string[] { /* … */ }
```

```ts
// src/screens/hunt/legend.ts (pure, no react import)
import type { CoverageStatus, HistoryRecord } from "trick-or-test/report";

export type HistoryLegendEntry = { status: CoverageStatus; word: string };
export type HistoryLegend = { entries: HistoryLegendEntry[]; groupedText: string };
/**
 * The legend of 30.7: one entry per status present in any Record's coverageByCriterion, in the
 * fixed order guarded/unguarded/skipped/unattacked, plus "grouped by requirement, F to L" (or
 * "grouped by requirement" when F equals L), read from the newest Ordered Record that holds a
 * non-empty coverageByCriterion. undefined when no Record holds coverageByCriterion.
 */
export function buildHistoryLegend(records: readonly HistoryRecord[]): HistoryLegend | undefined { /* … */ }
```

`buildHistoryView` composes all of the above for one render, pairing `buildTimeline(history)` (the sealed shape `Hunt.tsx` already draws from) with `orderRecords(history)` positionally, so a `HistoryRow` has both the sealed `TimelineEntry` (time, commit, newly killed ids, survivors — unused here except where it duplicates a Requirement 31 value) and the richer `HistoryRecord` the new criteria need.

### Components

`Hunt.tsx` is rewritten. Its `Killed`, `mergeItems` and the blocked-row branch of the render function are **unchanged** (decisions 5 and 10); only the run `<li>`'s content changes:

```tsx
// src/screens/Hunt.tsx (sketch; full props/typing in the task)
function HistoryRow({ record, timelineEntry, runNumber, previous, run }: {
  record: HistoryRecord;
  timelineEntry: TimelineEntry;      // from buildTimeline, unchanged shape
  runNumber: number;
  previous: HistoryRecord | undefined;
  run: RunModel;
}) {
  const strip = buildSealStrip(record.coverageByCriterion);
  const coverage = buildCoverageLine(record.coverageCounts, record.coverageByCriterion);
  const result = buildResultLine(record.statusCounts);
  const newlyCaughtSentence =
    runNumber === 1
      ? firstRunSentence(record.newlyKilledIds.length)
      : sinceRunSentence(runNumber - 1, record.newlyKilledIds.length);
  const newlyGuarded =
    runNumber === 1 ? undefined : newlyGuardedSentence(previous?.coverageByCriterion, record.coverageByCriterion);
  const killedIds = orderKilledList(record.newlyKilledIds, run); // every list, folded or not (31.9)
  const isLong = record.newlyKilledIds.length > 12;
  // … renders <li className="hunt__entry">: Run column (unchanged time/commit markup), then
  // the Seal strip (aria-hidden, grouped), the Coverage line, the Result line, the sentences,
  // and the Newly caught list, inside a <details> only when isLong.
}
```

- **Run column** keeps the existing three `<p>`s (`"Run N"`, `<time className="hunt__time">`, `<code className="hunt__commit">`), now reading `runNumber` instead of nothing, and the commit text is cut to 7 characters with the full value as `title` (new: today's `Hunt.tsx` shows the whole commit as text with no `title`; this group changes that one line to `commit.slice(0, 7)` plus `title={commit}`, per criterion 31.2 — this is a deliberate, requirement-driven behaviour change from today's `Hunt.test.tsx`/`Hunt.design.test.tsx` assertions, both of which are retired or rewritten, see the retirement map below).
- **Seal strip** is `<div className="hunt__seals" aria-hidden="true">`, one `<div className="hunt__seal-group">` per `SealGroup`, each holding the group's Seals (`SealDrawing`) and a `<p className="hunt__seal-number">{group.requirement}</p>` under them. `aria-hidden` because the Coverage line states the same counts as text (criterion 31.3).
- **Coverage line** is `<p className="hunt__coverage">`, built from `coverage.parts` with the "N unguarded" part wrapped in `<span className="hunt__unguarded">` (ember, bold) continuing with the capped id list and, when `coverage.unguardedMore > 0`, `" and R more"`.
- **Result line** is `<p className="hunt__survivors">`, reading C in bold, then `" caught · "`, then `<span className="hunt__through"><span className="hunt__survivors-count">G</span> got through</span>`, then `" · planted bugs and strays"` (criterion 31.5). The class `hunt__survivors` stays on the paragraph and `hunt__survivors-count` stays on the span that holds `G` alone, so the sealed `Hunt.test.tsx` 8.2 and 8.3 and `hunt.order.property.test.ts` read the same elements as today; only the text inside the paragraph changes. No `hunt__result` class exists (see conflict 2).
- **Newly caught sentence / Newly guarded sentence** are each their own `<p>`, in that order, following the Result line.
- **Newly caught list** is `<ul className="hunt__killed" aria-label="Newly caught">`, each `<li>` holding `Killed` (unchanged), in the order `orderKilledList` returns for every list (31.9). For a Long list (`record.newlyKilledIds.length > 12`), the whole thing is wrapped in `<details><summary>{newlyCaughtSentence}</summary><ul>…</ul></details>`, closed by default, and the paragraph that would otherwise hold the sentence is **not** drawn separately (the `summary` is the sentence, per criterion 31.9).
- **Blocked row** keeps its existing markup (`li.hunt__blocked`, `<time>`, `<strong>blocked</strong>`, `<code>`), unedited (decision 5; Requirement 35, criterion 1).
- **Foot** is `<footer className="hunt__foot"><p>A guarded promise means its planted bug was caught. It does not prove the promise.</p></footer>`, drawn only when at least one Record holds `coverageCounts` (criterion 30.8).
- **Legend** sits above the timeline, its own `<p className="hunt__legend">` holding the Seal/word pairs (each `<span className="hunt__legend-entry">`, a `SealDrawing` at 18px hidden from assistive technology, then the word) and then the "grouped by requirement, F to L" text.
- **`#/history`**: `routes.ts` gains one `case "#/history": return { kind: "hunt" };` beside the existing `case "#/hunt":`.

## The Plain view (Requirement 33, 34)

### File map

```text
src/plain-view/
  caught-by.ts       caughtByText (33.6, 33.13)
  kind-of-change.ts  kindOfChangeText (33.6, 33.13)
  sort-state.ts      initialSortState / INITIAL_SORT (33.8)
src/screens/
  PlainView.tsx      rewritten: lead paragraph, new headers, new cells, initial sort
src/styles/
  plain.css          new; every rule scoped `.page[data-screen="plain"]`
```

`columns.ts`, `state-cell.ts` and `sort.ts` are **not changed** (Requirement 33, criterion 5; Requirement 35, criterion 4), confirmed by reading all three: `sort.ts`'s `sortRows` already takes a `ColumnId` and a `SortDirection` and ties by `byId` (mutant id ascending) then input index, generically over whatever `compare` the matching `Column` in `COLUMNS` supplies; `COLUMNS` already has `species`, `state`, `file` and `killClass` comparators that `buildRows`' `stateLabel`/`species`/`file`/`killClass` values already drive. No new column id, no new comparator, and no new sort function are needed: the two new *visible* texts ("Kind of change", "Caught by") are rendered from the existing `species`/`killClass` cell values through two new pure text functions that `PlainView.tsx` calls at render time, while the column that is actually sorted stays `species`/`killClass` exactly as `COLUMNS` defines it today. This satisfies "the sort key of Kind of change SHALL be the name of the Species" and "that of Caught by the class as the Verdict_File holds it" (criterion 33.7) without touching `columns.ts`.

```ts
// src/plain-view/kind-of-change.ts (pure, no react import)
import type { Species } from "trick-or-test/report";
import { computeSpeciesLegend } from "../bestiary/counts.js";
import type { RunModel } from "../loader/run-model.js";

/**
 * The Kind of change text for any Species (33.6, 33.13), including one absent from the Run.
 * Equal to computeSpeciesLegend's mutationType for a Species present in the Run; for an absent
 * Species it still returns the same fixed text, read from the same LEGEND_TEXT table
 * computeSpeciesLegend already keys off (no new table: LEGEND_TEXT is exported for this reuse).
 */
export function kindOfChangeText(species: Species): string { /* … */ }
```

```ts
// src/plain-view/caught-by.ts (pure, no react import)
import type { KillClass } from "trick-or-test/report";

/** "Caught by" visible text (33.6, 33.13): non-empty for the three named classes, "" otherwise. */
export function caughtByText(killClass: KillClass | undefined): string {
  switch (killClass) {
    case "both": return "both kinds of test";
    case "properties-only": return "property tests only";
    case "examples-only": return "example tests only";
    default: return "";
  }
}
```

```ts
// src/plain-view/sort-state.ts (pure, no react import)
import type { ColumnId } from "./columns.js";
import type { SortDirection } from "./sort.js";

/** The sort the Plain_Table opens with (33.8): Result, descending. */
export const INITIAL_SORT: { column: ColumnId; direction: SortDirection } = {
  column: "state",
  direction: "descending",
};
```

### Components

`PlainView.tsx` changes:

- `VIEW_COLUMNS` labels become the product words: `"Bug"`, `"Kind of change"`, `"Result"`, `"Status"`, `"Promise"`, `"File and line"`, `"Caught by"` (criterion 33.5). The underlying `ColumnId`s stay `id`, `species`, `state`, `status`, `requirement`, `file`, `killClass`, unchanged, so `columns.ts` needs no edit.
- The initial `useState` for `sort` becomes `useState(() => INITIAL_SORT)` instead of `undefined` (criterion 33.8). `aria-sort` and the direction word therefore show on first render, on the `state` (Result) header, without a click.
- A lead paragraph is added before the counts: `<p className="plain__lead">The same run as one table: every planted bug and every stray, one per row. Select a column header to sort.</p>` (criterion 33.2).
- Two new cells: the "Kind of change" `<td>` reads `kindOfChangeText(r.species)` instead of `r.species` directly; the "Caught by" `<td>` reads `caughtByText(r.killClass)` instead of `r.killClass ?? ""`. The "Bug" cell wraps the id in a link: `<td><a href={mutantHash(r.mutantId)}>{r.mutantId}</a></td>` (criterion 33.6), importing `mutantHash` from `../bestiary/mutant-hash.js` — the same function `StraysBlock.tsx` already uses, with no new helper.
- The empty-run row keeps its existing text and `colSpan` (criterion 33.10, unchanged).

## Composition: `hunt.css` and `plain.css`

### `hunt.css` (Requirement 32)

New file, scoped entirely under `.page[data-screen="hunt"]`. It holds:

- **Head** (32.1): no new rule needed beyond what `bar.css` and the shared `.page__header`/`.page__title` rules already give every one of the four non-Landing screens; the History draws no `intro`, so the header grid's `lede` row area is simply empty, which the shared grid already tolerates (the Autopsy's own header has the same empty-lede case when its run line is absent, criterion 22.9).
- `.page[data-screen="hunt"] .page__main > p:first-of-type` (the paragraph of 30.6): 18px, line height 1.5, bone-dim, 10px under the `<h1>`.
- `.hunt__legend`: data font, 14px, bone-dim, flex row wrapping, 8px gap between a Seal and its word (`.hunt__legend-entry { display: inline-flex; align-items: center; gap: 8px }`), 24px between entries (`.hunt__legend { gap: 24px }`), with `.hunt__legend-grouped` (the "grouped by requirement…" span) in mist.
- `.hunt__foot p`: 16px, bone-dim, 32px above (`margin-top: 32px`) the last row. Today's unscoped `.hunt__survivors` colour rule leaves `screens.css` and is restated scoped in the `.hunt__coverage, .hunt__survivors` rule below (see "what leaves" below).
- `.hunt__timeline` keeps its existing rule (`screens.css`, unscoped, read by no sealed test by class contents beyond the `ol` tag itself) **or** is restated here scoped, per decision 8's model: since no sealed test pins the unscoped `.hunt__timeline` rule's declarations (only `Hunt.test.tsx`/`Hunt.design.test.tsx`/`hunt.order.property.test.ts` read the `<ol class="hunt__timeline">` element and its children, never a CSS declaration on that selector), the design restates its box model (`margin, padding, border-left, list-style`) inside `hunt.css` under the scoped selector and **removes** the old unscoped rule from `screens.css`, because the rule is now owned by one screen with its own style sheet, matching how `verdict.css`/`specimen.css` took over screen-specific rules that used to live unscoped. The two-column row layout (216px Run column, the rest for Detail, 32px gap, 20px padding, rule above) replaces today's `.hunt__entry`'s single-column panel box (32.3).
- `.hunt__run-column` (216px, data font 14px): `"Run N"` bold, `.hunt__time` bone-dim (breaks at any character via `overflow-wrap: anywhere`, already the behaviour `layout.css`'s `.specimen__where, .page pre` rule models and this rule repeats locally), `.hunt__commit` mist.
- `.hunt__seals`: flex row wrapping, `.hunt__seal-group` holding Seals 18px apart by 3px, groups 14px apart, the requirement number under each group in mist 14px (32.5). No group splits: each `.hunt__seal-group` is one flex item that does not itself wrap internally (`flex-wrap: nowrap` on the Seals row inside a group), so the browser's line-wrap only ever breaks between groups.
- `.hunt__coverage`, `.hunt__survivors`: data font, 14px, bone-dim, 10px between the Detail column's parts (`.hunt__detail { display: flex; flex-direction: column; gap: 10px }`); `.hunt__unguarded` ember and bold; `.hunt__through` ember and bold when G is not 0 and bone when G is 0 (31.5, 32.6).
- `.hunt__newly-caught`, `.hunt__newly-guarded` (the two sentences): 16px (32.6).
- `.hunt__killed`: unchanged flex-wrap row (kept from `screens.css`, since `creature-sizes-table.test.ts` reads `.hunt__entry .creature svg` by the `huntEntry` place, not `.hunt__killed` itself, so moving the list's own gap/wrap rule into `hunt.css` is safe); `.hunt__killed a` targets at least 44px high (32.7).
- `details > summary` inside `.hunt__entry`: at least 44px, data font 14px, underlined (32.7).
- `font-variant-ligatures: none` on `.page[data-screen="hunt"]` exactly once.
- No `gradient`, `box-shadow`, `text-shadow`, `filter` or `url(` anywhere in the file.

**What leaves `screens.css`/`layout.css` for the History**, because no class any longer uses the old rule once the new body replaces it: `.hunt__timeline` (restated scoped, as above), `.hunt__entry` (its single-column panel box: the new two-column row layout replaces it), `.hunt__entry > p, .hunt__blocked` margin reset (restated, scoped, for `.hunt__entry`'s own children only — `.hunt__blocked`'s own margin reset stays unscoped alongside the rest of its sealed rule, see below), `.hunt__time, .hunt__commit` font rule (restated scoped, with the new 216px column context), `.hunt__survivors-count` colour/font rule (kept, see below), `.hunt__survivors` colour rule (restated scoped in `hunt.css`; the class stays in the markup on the Result line, so it is not a retired class and `hunt-retired-classes.test.ts` does not list it).

**What must stay unscoped**, because a sealed test reads it outside the History's own scope: `.hunt__blocked` in full, including its `border`, `color: var(--amber)` and `font-*` declarations (`hunt-blocked-colour.test.ts`, `amber-only-lock-log.test.ts` 9.1's "`var(--amber)` only in a selector starting with `.hunt__blocked`" check — a rule scoped `.page[data-screen="hunt"] .hunt__blocked` still *starts with* `.hunt__blocked` only if the selector's own text starts with that string, which a prefixed scope selector does not; the design therefore keeps the exact selector text `.hunt__blocked` with no scope prefix, as it is today, to satisfy that regex-shaped check literally). **`.hunt__survivors-count`** keeps its unscoped rule and its class name on the `<span>` holding `G` alone (decision above; `hunt.order.property.test.ts` and `Hunt.test.tsx` 8.3/8.12 read `.hunt__survivors-count` against `statusCounts.Survived` directly, and that invariant does not change, only the sentence around the span).

### `plain.css` (Requirement 34)

New file, scoped entirely under `.page[data-screen="plain"]`. It holds:

- **Head**: the Plain view's own page padding, restated from Requirement 18, criterion 1's numbers (16/24/48px side padding at the three breakpoints, 56/96px bottom padding), exactly as `specimen.css` already restates them for the Autopsy and for the same reason (`verdict.css`'s page-padding rule is scoped to `[data-screen="verdict"]` only).
- `.plain__lead`: 18px, line height 1.5, bone-dim (34.2).
- `.state-counts` restated scoped (today's rule in `screens.css` is unscoped and used only by the Plain view; it is moved, not duplicated, since no other screen uses `.state-counts`): flex row, numbers 26px bold data font, labels 14px data font (34.3).
- `.table-scroll table`, `.table-scroll th`, `.table-scroll td` stay **unscoped** in `screens.css` (decision 8; read by `plain-nowrap.test.ts`, `shrink-and-scroll.test.ts`, `layout.test.ts`, `amber-only-lock-log.test.ts` 9.7). `plain.css` adds scoped, additive rules only: `.page[data-screen="plain"] .table-scroll th button` bold and underlined (today's unscoped rule already sets colour and uppercase tracking; this group's new scoped rule adds `font-weight: 700` and `text-decoration: underline` without removing the unscoped declarations, since CSS rules compose and the scoped selector has higher specificity for any property both declare); `.page[data-screen="plain"] td:nth-child(4), td:nth-child(5), td:nth-child(6)` (`Status`, `Promise`, `File and line`) `white-space: nowrap` (restating, not overriding, the unscoped `.table-scroll td` rule that already sets this for every cell — kept for clarity per column, with no behaviour change); `th { min-width: ... }` is not fixed by a literal width (criterion 34.5's "no column narrower than its header" is met by the table's natural layout, not by a CSS minimum, since `table-layout` stays `auto`, unedited).
- `.table-scroll td:nth-child(2), td:nth-child(3), td:nth-child(7)` (`Kind of change`, `Result`, `Caught by`) `white-space: normal` (criterion 34.5, "MAY wrap" — the unscoped rule's blanket `nowrap` is overridden here, scoped, for exactly these three columns).
- `td:nth-child(3)[data-state]` or an equivalent attribute selector for the Result colour rule (34.6): ember and bold when the row's state is survived or in-the-dark, bone at 400 otherwise. The cell gains a `data-state` attribute (`"survivor" | "in-the-dark" | other`) so the rule can select on it without adding a class that would need its own `class-rules.test.ts` entry beyond this one.
- **Headers (34.12)**: scoped rules under `.page[data-screen="plain"] .table-scroll th button` set `text-transform: none`, `letter-spacing: normal`, `color: var(--bone)`, `text-decoration: underline`, `font-family: var(--font-data)` and `font-size: 14px`. They override the unscoped uppercase and 0.14em rules of `screens.css` by specificity, and `screens.css` is not edited, because sealed tests read it. The unscoped `th[aria-sort] button` verdigris colour is already overridden by the existing scoped rule `.page[data-screen="plain"] .table-scroll th[aria-sort] button`. The markup stays as it is: the direction word is the existing `<span> {direction}</span>` inside the button, so the button text still reads "Result descending" for the committed tests. Three scoped declarations on that span (`.page[data-screen="plain"] .table-scroll th button span`): `color: var(--mist)`; `display: inline-block` with `text-decoration: none`, because the underline of the button propagates to an inline child and `text-decoration: none` on the child cannot remove it, while an inline-block child starts its own decoration context; and `margin-inline-start: 1ch` (one character of the data font). The margin is needed because the button is `inline-flex`, so the span is a flex item and the leading space inside it is collapsed. That collapse is why the page today reads "RESULTDESCENDING".
- **Kind of change (34.13)**: the cell has no class, and this task changes `plain.css` only, so no class is added. The rule selects `.page[data-screen="plain"] .table-scroll td:nth-child(2)` and sets `font-family: var(--font-prose)`, `font-size: 16px` and `font-weight: 400`. The headers and the other cells keep the data font. The column is at least 280px wide at 1280px by `min-width: 280px` on `td:nth-child(2)` and on `th:nth-child(2)`, declared only inside `@media (min-width: 1024px)`. The narrow rules therefore declare no `width` or `min-width` above 360px (`layout.test.ts` 11.2). The Bug column is not touched and keeps its id whole (34.5).
- **Counts (34.14)**: `.page[data-screen="plain"] .state-counts` gets `border-top: 1px solid var(--rule)`, `border-bottom: 1px solid var(--rule)` and `padding: 20px 0`. For the ember number, the markup check of `PlainView.tsx` (lines 88 to 100) found: the row is `dl.state-counts > div > dt + dd`; the `div` has only a `key`; the `dd` has only `data-testid="count-<state>"`, so the survived one is `count-survivor`. CSS cannot test the value of an element's text, and neither `:not()` nor an attribute selector can tell "0" from "5" when the number is not in an attribute. `plain.css` alone can therefore style the survived number (`dd[data-testid="count-survivor"]`) as ember and weight 700 always, but it cannot leave the 0 case bone. Meeting 34.14 needs a markup change in `PlainView.tsx`: the `dd` of the survived count must carry a marker only when its value is not 0, for example `data-nonzero="true"`, which the rule then selects. The task is meant to change `plain.css` only, so **task 36.4 stops at this point and reports the need for the one-attribute change in `PlainView.tsx`**. It does not make the change on its own, and it does not ship the always-ember rule, which would break 34.14 for a run with 0 survivors. The sealed `PlainView.design.test.tsx` and `plain-numbers.e2e.ts` read the text and the `data-testid` of the `dd`, not its other attributes, so the added attribute does not touch them. This is to be confirmed when the owner approves the change.
- **Not met in this group (34.13, 34.14, 34.15)**: the sealed `prose-font-scope-plain.test.ts` keeps the data font in the cells of Kind of change, and the number of survived would need an attribute in `PlainView.tsx`, which task 36.4 did not change.
- **Page height (34.15)**: no rule is added. The polish adds only borders, 20px padding and a 280px column, and the browser test reads `scrollHeight` of the document at 1280 by 800px for both demo runs.
- `font-variant-ligatures: none` on `.page[data-screen="plain"]` exactly once.
- No `gradient`, `box-shadow`, `text-shadow`, `filter` or `url(` anywhere in the file.

**What leaves `screens.css` for the Plain view**: `.state-counts` and its three descendant rules (moved into `plain.css`, scoped — not removed, relocated, since no other screen uses the class).

**What must stay unscoped**: `.table-scroll table`, `.table-scroll th`, `.table-scroll td`, `.table-scroll th button`, `.table-scroll th button:hover`, `.table-scroll th[aria-sort] button` — all read by sealed style tests that scan the whole style-sheet set for these exact selectors, none of which is scoped to one `data-screen` today.

## Prose classes of the History

Every class below gets `font-family: var(--font-prose)` in a rule scoped under `.page[data-screen="hunt"]`, at weight 400 (Requirement 35, criterion 10). `font-variant-ligatures: none` is declared exactly once, on `.page[data-screen="hunt"]` (see `hunt.css` above).

| Class | Element | Weight |
| --- | --- | --- |
| `.page__main > p:first-of-type` | "One row per run, oldest first. Each row shows…" | 400 |
| `hunt__newly-caught` | "M caught in this first run." / "Since run P: M bugs newly caught." | 400 |
| `hunt__newly-guarded` | "Promise X newly guarded." and its plural forms | 400 |
| `hunt__foot-note` | "A guarded promise means its planted bug was caught. It does not prove the promise." | 400 |

Classes kept in the data font (code, ids, labels, counts): `hunt__run-column` and its children (`"Run N"`, `.hunt__time`, `.hunt__commit`), `.hunt__legend` and `.hunt__legend-entry`, `.hunt__coverage`, `.hunt__survivors`, `.hunt__unguarded`, `.hunt__through`, `.hunt__seal-group` and its requirement-number caption, the `summary` of a Long list (it is the Newly caught sentence, which is itself read from the Run's numbers, so it stays data font like the Verdict's own `summary` elements do for `promise-group`). No class is kept in the display font: the History has no heading other than its `<h1>` (`.page__title`, already display font by the shared bar rule) and no sub-heading of its own.

`prose-font-scope.test.ts`'s generic "every rule scoped under `.page[data-screen="..."]`" assertion already covers a fourth and fifth screen without modification, exactly as it already covered the Autopsy as a third screen (see the Autopsy's conflict 21 above): no new assertion is needed in the sealed file, and the design needs no new `prose-font-scope-hunt.test.ts` beyond the one check Requirement 35, criterion 10 asks for (listed in the Testing strategy table below as a new, separate file, matching the Autopsy's own `prose-font-scope-specimen.test.ts` precedent, since that file's own existence — not an edit to the sealed one — is what the Autopsy group used to check its *own* table without touching the sealed generic checks).

## Prose classes of the Plain view

Every class below gets `font-family: var(--font-prose)` in a rule scoped under `.page[data-screen="plain"]`, at weight 400. `font-variant-ligatures: none` is declared exactly once, on `.page[data-screen="plain"]`.

| Class | Element | Weight |
| --- | --- | --- |
| `plain__lead` | "The same run as one table… Select a column header to sort." | 400 |
| `.table-scroll td:nth-child(2)` (a selector, the cell has no class) | the Kind of change text of a row, 16px | 400 |

The Kind of change cells are prose by 34.13, which takes precedence over the sentence of 35.10 that the table keeps the data font, for this one column only. The other cells, the table headers and the counts stay in the data font.

**Conflict with a sealed test.** This contradicts the second test of the committed `test/styles/prose-font-scope-plain.test.ts`, "35.10 the counts, the table headers and the cells keep var(--font-data)". That test ends by expecting the prose selectors of `plain.css` to equal exactly `[.page[data-screen="plain"] .plain__lead]`. A rule on `td:nth-child(2)` with `var(--font-prose)` adds a second prose selector, so the test would fail. The file is sealed. Task 36.4 does not edit it, and does not move the rule to another style sheet to avoid it. If the task cannot meet 34.13 another way, it stops and names `test/styles/prose-font-scope-plain.test.ts`.

## Correctness Properties of Group 5 and 6

*A property is a characteristic or behavior that should hold true across all valid executions of a system, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

These properties continue the numbering of the Landing, Verdict and Autopsy properties (1 to 29). Properties 30 to 37 and 40 are the History's. Properties 38 and 39 are the Plain view's.

### Property 30: The History headline follows the first matching case

For any list of History_Records, `historyHeadline` returns "No history was loaded." if and only if the list is empty; otherwise, when it has at least 2 records and the first and the last Ordered Record both hold `coverageCounts`, it reports their `guarded` counts as "A → B"; otherwise, when it has exactly 1 record with `coverageCounts`, it reports that record's `guarded` count in the singular form for 1 and the plural form otherwise; otherwise it reports only the count, singular for 1 record.

**Validates: Requirements 30.3, 30.10**

### Property 31: The paragraph and the timeline are drawn together

For any Run, and for no Run at all (which counts as a Run with no Record), the paragraph "no history was loaded" and the `<h1>` "No history was loaded." are drawn if and only if there is no History_Record, and in that same case no `ol`, no `li`, no legend and no foot are drawn.

**Validates: Requirements 30.3, 30.5, 30.6**

### Property 32: The legend lists only the statuses present, in a fixed order

For any list of History_Records, `buildHistoryLegend`'s entries name exactly the coverage statuses that appear in at least one Record's `coverageByCriterion`, in the order guarded, unguarded, skipped, unattacked, and its "grouped by requirement" text names the first and the last requirement number of the newest Ordered Record that holds a non-empty `coverageByCriterion`.

**Validates: Requirements 30.7**

### Property 33: The Seal groups partition the coverage entries

For any `coverageByCriterion` list, `buildSealStrip` returns groups whose entries number exactly the input length, hold each entry once, keep the input order inside a group, and order groups by first appearance of their requirement number.

**Validates: Requirements 31.3, 31.12**

### Property 34: The Coverage line's unguarded ids are capped and consistent

For any `coverageCounts` and `coverageByCriterion`, the ids `buildCoverageLine` shows for "unguarded" are a prefix, in list order, of the ids whose status is `unguarded`, their count is the smaller of 5 and that number, and the sentence names "and R more" if and only if R, the remainder, is greater than 0.

**Validates: Requirements 31.4, 31.12**

### Property 35: The Result line reads only Killed, Timeout and Survived

For any `statusCounts`, `buildResultLine`'s `caught` equals `Killed` plus `Timeout` and its `gotThrough` equals `Survived`, and the values of `Ghost`, `InvalidWitness`, `CompileError` and `NotApplicable` never change the result.

**Validates: Requirements 31.5**

### Property 36: The Newly caught and Newly guarded sentences follow the run position and the counts

For any run number and newly-killed count, `firstRunSentence` is defined if and only if the run number is 1 and the count is at least 1, and `sinceRunSentence` reads "no bug newly caught" for 0, the singular for 1 and the plural otherwise; for any two coverage lists, `newlyGuardedSentence` names exactly the ids unguarded in the first and guarded in the second, in the second list's order, at most five named with "and R more" past that, and is undefined when no id qualifies.

**Validates: Requirements 31.6, 31.7, 31.12**

### Property 37: The killed-list reordering is a stable three-bucket partition

For any list of ids, of any length, and any Run_Model, `orderKilledList` returns a permutation of its input that places every planted-bug id before every stray id before every id absent from the Run, keeps the planted-bug ids in their Criterion's coverage-list order, the stray ids in Species-table order, and, within each bucket, the relative order of the input.

**Validates: Requirements 31.9, 31.12**

### Property 38: The Plain_Table holds one row per Mutant, and Kind of change and Caught by are total

For any Run_Model, the Plain_Table's row count equals the number of Mutants, including ghosts and not-counted ones; for any Species, `kindOfChangeText` returns a non-empty string; for any kill class, `caughtByText` returns a non-empty string if and only if the class is `both`, `properties-only` or `examples-only`.

**Validates: Requirements 33.6, 33.13, 33.14**

### Property 39: Sorting the Plain_Table preserves its rows and follows the stated key

For any rows and any column, `sortRows` (unedited) returns the same rows as a multiset, ordered by that column's existing comparator, with ties broken by Mutant id ascending in both directions and then by input order — and this holds in particular for the `species`, `state`, `file` and `killClass` columns that back the new visible headers "Kind of change", "Result", "File and line" and "Caught by".

**Validates: Requirements 33.7, 33.13**

### Property 40: The ordered records agree with the timeline

For any list of History_Records, the time and the commit of each record of `orderRecords(history)` equal, in order, the time and the commit of the entry at the same position of `buildTimeline(history)`, and the two results have the same length.

**Validates: Requirements 31.1**

## Error handling (Groups 5 and 6)

| Condition | Handling |
| --- | --- |
| No Run (History), on `#/hunt` or `#/history` | No Run counts as no Records (30.3, 30.5): `historyHeadline([])` gives the `<h1>` "No history was loaded.", then the paragraph "no history was loaded", and no `ol`, `li`, legend or foot |
| Run with no `history` (History) | `<h1>` "No history was loaded.", the lower-case paragraph, no `ol`/legend/foot (30.5, 30.6) |
| Run with an explicit empty `history` list (History) | same as above (unchanged behaviour, `Hunt.test.tsx` 8.10 kept sealed) |
| A Record with no `coverageByCriterion` (History row) | no Seal strip, no "Each row shows the seals…" clause in the lead paragraph, no "N unguarded: …" ids in the Coverage line for that row |
| A Record with no `coverageCounts` (History row) | no Coverage line for that row; the foot is drawn only when at least one Record (any) holds `coverageCounts` |
| A Record with no `statusCounts` key the Result line reads | `buildResultLine` returns `undefined`; no Result line for that row (does not throw) |
| An id in `newlyKilledIds` absent from the Run (History) | `Killed` already renders it as `<code>{id}</code>` (unchanged); `orderKilledList`'s third bucket places it after every known id |
| No Lock_Log (History) | no Blocked row, no text that mentions a block (unchanged, Requirement 35 criterion 1) |
| No Run (Plain view) | "no run is loaded", no table (unchanged, 33.10) |
| Run with no Mutants (Plain view) | the seven headers stay, one row spanning all seven columns reads "this run has no bugs" (unchanged, 33.10) |

## Testing strategy (Groups 5 and 6)

Example tests are `*.test.ts(x)` and property tests `*.property.test.ts`, with the fixed seed of `test/setup.ts`. A property test is never in the same file as an example test. Every test name starts with the criterion id. Each property test carries `// Property <n>: <title>. Validates: Requirements <ids>`.

| File (all new) | Guards |
| --- | --- |
| `hunt/history-headline.test.ts`, `history-headline.property.test.ts` (P30) | 30.3, 30.10 |
| `hunt/history-view.test.ts`, `history-view.property.test.ts` (P31) | 30.5, 30.6, 30.9 |
| `hunt/legend.test.ts`, `legend.property.test.ts` (P32) | 30.7 |
| `hunt/history-rows.test.ts`, `history-rows.property.test.ts` (P33, P34, P35, P40) | 31.1 to 31.5, 31.12 |
| `hunt/newly-caught.test.ts`, `newly-caught.property.test.ts` (P36) | 31.6, 31.7, 31.12 |
| `hunt/killed-order.test.ts`, `killed-order.property.test.ts` (P37) | 31.9, 31.12: the order holds for a list of any length |
| `screens/Hunt.history-route.test.tsx` (new) | 30.1: `#/history` shows the History_Screen exactly as `#/hunt` does |
| `router/history-route.test.ts` (new) | 30.1: `parseHashRoute("#/history")` equals `parseHashRoute("#/hunt")` |
| `screens/Hunt.blocked-run-numbers.test.tsx` (new) | 31.10: blocked rows are not counted in "Run N" (new assertion on top of the unchanged `mergeItems`) |
| `screens/Hunt.long-list.test.tsx` (new) | 31.9: a Long list is inside a closed `details` whose `summary` is the sentence, and a list that is not a Long list has no `details`; both draw their ids in the order of 31.9 |
| `screens/history-plain-words.test.tsx` (new) | 35.11: the forbidden-words check over the visible text of both screens; the whole "Kind of change" column of the Plain view is left out of the text checked |
| `screens/Hunt.creature-size.test.tsx` (new) | 31.8: every killed creature is drawn at the Hunt size (behaviour kept from the retired `Hunt.design.test.tsx` 13.18, new file) |
| `plain-view/caught-by.test.ts` | 33.6, 33.13 |
| `plain-view/kind-of-change.test.ts` | 33.6, 33.13 |
| `plain-view/sort-state.test.ts` | 33.8 |
| `plain-view/rows.property.test.ts` (P38) | 33.6, 33.13, 33.14 |
| `plain-view/sort-columns.property.test.ts` (P39) | 33.7, 33.13 |
| `screens/PlainView.headers.test.tsx` (new) | 33.5: the seven visible headers and their order |
| `screens/PlainView.lead.test.tsx` (new) | 33.2: the lead paragraph's two sentences |
| `screens/PlainView.bug-link.test.tsx` (new) | 33.6: the "Bug" cell is a link to `#/mutant/<id>` whose whole text is the id |
| `screens/PlainView.initial-sort.test.tsx` (new) | 33.8: the table opens sorted by Result, descending, with `aria-sort` set and no other header carrying it |
| `test/styles/hunt-retired-classes.test.ts` (new, in the manner of `verdict-retired-classes.test.ts`) | 35.9: no rule of `screens.css` or `layout.css` has a selector that names `hunt__entry`, `hunt__time` or `hunt__commit` (and `hunt__timeline`, if the open choice below moves it); `.hunt__blocked`, `.hunt__survivors-count` and `.hunt__killed` are still there; `.hunt__survivors` is not listed, because the Result line keeps it (31.5, 35.7); every class a source uses under the History has a rule |
| `test/styles/prose-font-scope-hunt.test.ts` (new) | the History's own "Prose classes" table and its single `font-variant-ligatures` rule |
| `test/styles/prose-font-scope-plain.test.ts` (new) | the Plain view's own "Prose classes" table and its single `font-variant-ligatures` rule |
| `apps/viewer/e2e/history-layout.e2e.ts` (new) | Requirement 32's numbers, both demo runs, at 375/768/1280 |
| `apps/viewer/e2e/plain-view-layout.e2e.ts` (new) | Requirement 34's numbers, both demo runs, at 375/768/1280 |
| `apps/viewer/e2e/plain-polish-layout.e2e.ts` (new) | Criteria 34.12 to 34.15, both demo runs, at 1280px |
| `test/screens/Hunt.test.tsx`, `Hunt.blocked.test.tsx`, `hunt-blocked-colour.test.ts`, `PlainView.design.test.tsx`, `PlainView.title.test.ts`, `PlainView.killed-details.test.tsx`, `columns.test.ts`, `sort.test.ts`, `sort.permutation.property.test.ts`, `state-cell.test.ts`, `routes.test.ts`, `creature-sizes-table.test.ts` | **stay sealed**, unedited (see audit below) |

## Retirement map

`Hunt.design.test.tsx` deletes with the owner's approval; its 6 tests map as follows.

| Test | Replaced by, or "gone" |
| --- | --- |
| "13.6 the h1 is 'The hunt'" | gone (the `<h1>` is now the new `historyHeadline`, not a fixed string); replaced in substance by `hunt/history-headline.test.ts`: `30.3 … the headline reads "N runs. Promises guarded A → B." for the demo's two-run history` |
| "13.17 each entry shows time, commit and survivor label" | `hunt/history-rows.test.ts`: `31.2 … the Run column shows "Run N", the time and the 7-character commit with its full value as title` (the survivor-label assertion is gone in its old form — "survivors after this run: N" no longer exists — and is replaced by `31.5 … the Result line reads "C caught · G got through · planted bugs and strays"`) |
| "13.17 the killed creatures sit in one list inside the entry" | `screens/Hunt.history-route.test.tsx` / unchanged `Hunt.test.tsx` 8.2 (sealed, kept): the list shape (`ul.hunt__killed`, one `a.creature-link` per id) does not change, so the sealed test's own assertion on it keeps passing; no new test is needed for the list's existence alone, only for its new closed-`details` wrapping past 12 ids (`screens/Hunt.long-list.test.tsx`: `31.9 …`) |
| "13.18 every killed creature is drawn at the Hunt size" | `screens/Hunt.creature-size.test.tsx`: `31.8 … every svg inside .hunt__killed .creature is 48 by 48` (behaviour unchanged, new file since the old one is retired whole) |
| "13.17 a blocked attempt carries the label 'blocked' in amber" | gone from this file; already covered, unedited, by the sealed `Hunt.blocked.test.tsx` 8.6 and `hunt-blocked-colour.test.ts` 8.6, neither of which this group touches |
| "8.9 the screen has no animation or transition inline" | gone from this file; already covered, unedited, by the sealed `Hunt.test.tsx` 8.9 |

`PlainView.test.tsx` deletes with the owner's approval; its 11 tests map as follows.

| Test | Replaced by, or "gone" |
| --- | --- |
| "9.2 shows one row per Mutant and seven columns" | `screens/PlainView.headers.test.tsx`: `33.5 … the seven visible headers read Bug, Kind of change, Result, Status, Promise, File and line, Caught by, in order` (row-count assertion carried into `plain-view/rows.property.test.ts`: `33.6 …`) |
| "9.3 a header click sorts ascending and shows the text" | gone in its old form (today's test clicks "Mutant", the old header label; the new header is "Bug" over the same `id` column) — behaviour kept, retested as `screens/PlainView.sort-mouse.test.tsx` (new, Requirement 36 criterion 4's "sorting with the mouse"): `33.7 … clicking "Bug" sorts ascending and shows the word` |
| "9.4 a second click on the same header sorts descending and shows the text" | `screens/PlainView.sort-mouse.test.tsx`: `33.7 … a second click on "Bug" sorts descending` |
| "9.10 sets aria-sort on the sorted header only" | `screens/PlainView.initial-sort.test.tsx` covers the opening state; a new `screens/PlainView.aria-sort.test.tsx` (Requirement 36 criterion 4's "aria-sort") covers the click-driven case: `33.8 … aria-sort moves to the clicked header and leaves every other header without it` |
| "9.9 headers are buttons that Enter and Space operate" | `screens/PlainView.sort-keyboard.test.tsx` (new, Requirement 36 criterion 4's "sorting with the keyboard"): `33.9 …` |
| "9.6 keeps a row with the state label not counted" | `screens/PlainView.not-counted-row.test.tsx` (new, Requirement 36 criterion 4's "the not-counted row"): `33.6 …` (behaviour unchanged: a `not-counted` Mutant still gets a row reading "not counted") |
| "9.7 renders no svg, no animation and no transition" | gone from this file; already covered, unedited, by the sealed `PlainView.design.test.tsx` 9.7, which stays sealed |
| "9.8 shows the state counts of the Verdict screen's Run" | gone from this file; already covered, unedited, by the sealed `PlainView.design.test.tsx`'s own counts are not duplicated there — re-examined: the counts themselves (`count-survivor` etc.) are drawn by the unchanged `COUNT_LABELS`/`computeStateCounts` path, so this behaviour needs no new test; the design adds none, since no criterion of Requirement 33 changes it |
| "9.8 the spec-mutant counts on the Verdict screen are a subset of the Plain view counts" | gone from this file, cross-screen assertion on the Verdict's `Headline`; unaffected by this group, no replacement needed here (the Verdict group's own tests already cover `Headline`) |
| "9.11 an empty Run shows the message and keeps the headers operable" | `screens/PlainView.empty-run.test.tsx` (new, Requirement 36 criterion 4's "the empty Run"): `33.10 …` |
| "9.1 every screen links to the Plain view" | `screens/PlainView.plain-view-link.test.tsx` (new, Requirement 36 criterion 4's "the link to the Plain view on every screen"): `13.12 …` (the underlying rule, Requirement 13 criterion 2/11, is unchanged; this is a re-assertion in a new file since the old one is retired whole) |

## Conflicts with committed tests and how the design meets them

Each edit was run against the committed tests of every file it touches, following the pattern the Verdict and Autopsy audits above set: whole sentences read with `getByText`, exact children lists, exact gaps, class names, font-size units, and exact sets of exported values, over the unit, component, style and browser tests of this spec and of the Viewer spec.

1. **`plain-numbers.e2e.ts` (sealed) forbids the time of day, the test count and any commit digit on the Plain view.** The Verdict's run line carries exactly those three things, so a run line on the Plain view would break that test: its first test asserts that the time string of the fixture is absent from the page, and its allow-list holds no test count and no commit. The owner decided that the test stays sealed and that the run line is dropped from the Plain view (Requirement 33, criterion 3; Requirement 35, criterion 13). The design therefore draws no run line there and passes no `intro` (decision 7). This conflict is resolved. If `plain-numbers.e2e.ts` fails after any change of this group, the task stops and names the test, and the test is not edited.
2. **`Hunt.test.tsx` 8.2 and 8.3 (sealed) read `.hunt__survivors` and `.hunt__survivors-count` against specific text and specific counts.** 8.2: `expect(second.querySelector(".hunt__survivors")?.textContent).toContain("1")`. 8.3: `expect(counts).toEqual(["2", "1", "1", "0"])` reading `.hunt__survivors-count` elements across all four rows. Both tests use `.toContain`/read the `.hunt__survivors-count` class alone, not the whole sentence of `.hunt__survivors`, so the design keeps `p.hunt__survivors` as the Result line (C, " caught · ", `span.hunt__through` holding `span.hunt__survivors-count` with G alone, " got through · planted bugs and strays"), with no `hunt__result` class. Its `.textContent` still contains the digit `"1"` (8.2 passes: `C` or `G` is 1 for that row in the fixture) and keeps `.hunt__survivors-count`'s own text exactly `statusCounts.Survived` for all four rows (8.3 passes unchanged, since the design keeps that one span's meaning and class identical). No conflict, confirmed by reading the fixture's `statusCounts.Survived` sequence `[2, 1, 1, 0]` against the design's `G` formula.
3. **`Hunt.design.test.tsx` and `PlainView.test.tsx`/`PlainView.design.test.tsx` 9.x, 13.x, 13.17, 13.18 (the two files this group retires).** No conflict by construction: they are deleted in their own commits (Requirement 36, criteria 1 and 2), and every behaviour of theirs that still holds is retested in a new file per the retirement map above.
4. **`columns.test.ts`, `sort.test.ts`, `sort.permutation.property.test.ts`, `state-cell.test.ts` (sealed, unedited per Requirement 33 criterion 5 and Requirement 35 criterion 4).** Read directly: `columns.test.ts` exercises `COLUMNS`, `buildRows` and `stateLabel` against the existing `ColumnId` set and label strings `"Mutant"`, `"Species"`, `"State"`, etc. — those are the *internal* `Column.label` values the file tests, not the *visible* header text `PlainView.tsx` now renders from `VIEW_COLUMNS` (a separate, screen-local array; `columns.ts`'s own exported `Column.label` field is never read by `PlainView.tsx` today, confirmed by reading the component, which builds its own `VIEW_COLUMNS` with its own `label` strings). Changing `VIEW_COLUMNS`'s labels in `PlainView.tsx` therefore touches no assertion in `columns.test.ts`. `sort.test.ts`/`sort.permutation.property.test.ts` call `sortRows` directly with `PlainRow[]` and `ColumnId`s; neither is changed, and no new `ColumnId` is introduced, so both stay green. `state-cell.test.ts` calls `stateCellView` directly; unaffected, since the design reads its return value exactly as `PlainView.tsx` does today (the "Result" cell's `<details>`/`<summary>` shape, `PlainView.killed-details.test.tsx`, is also unaffected for the same reason — that sealed file is not touched and is not listed for retirement). No conflict.
5. **`routes.test.ts` (sealed, unedited per Requirement 35 criterion 3).** Its own tests enumerate `#/hunt`, `#/plain`, `#/verdict`, `#/demo/*`, `#/`, unknown hashes and mutant ids; it holds no test for `#/history` today (confirmed by reading the file: no occurrence of the string `"history"` in it), so adding one `case` to `parseHashRoute` for `"#/history"` changes none of the file's existing assertions. The new case is tested in a new file (`router/history-route.test.ts`), per the design's own decision 3. No conflict.
6. **`creature-sizes-table.test.ts` (sealed).** Its `screens` array renders `<Hunt />` and `<PlainView />` directly (not through routing) and expects: for `hunt`, at least one `svg:not(.creature-link__shape)`, each matching a `PLACE_CONTAINERS` entry (`.hunt__entry` → `huntEntry`, 48px) or `.seal__drawing` (64px); for `plain view`, exactly zero such `svg`s. The History's new Seal strip adds `svg.seal__drawing` elements (64px, unconditionally sized by the existing `SealDrawing` component, which this group does not edit) inside `.hunt__seal-group`, which is **not** one of `PLACE_CONTAINERS`'s five selectors — but `expectedSize`'s `svg.classList.contains("seal__drawing")` branch is checked *before* the `PLACE_CONTAINERS` loop (confirmed by reading `creature-sizes-table.test.ts`'s `expectedSize` function: the `seal__drawing` check is the function's first `if`, returning `CREATURE_SIZES.sealDrawing` unconditionally, with no requirement that the Seal sit inside any particular container), so every new Seal in the strip is found and sized correctly with no change to the test or to `PLACE_CONTAINERS`. The Plain view still draws zero `svg` (Requirement 33, criterion 11, unchanged by this design). No conflict.
7. **`hunt.order.property.test.ts` (sealed, Property V9) and `Hunt.test.tsx` 8.1, 8.11 (sealed).** All three call `buildTimeline` directly or read the rendered `<li>` order against it; `buildTimeline`/`TimelineEntry` are unedited (decision 2), so the order every `HistoryRow` appears in — which this design drives by *zipping* `buildTimeline(history)` with `orderRecords(history)` positionally, where `orderRecords` uses the identical comparator — matches `buildTimeline`'s own order exactly. No conflict, provided `orderRecords`'s comparator is kept byte-identical to `buildTimeline`'s (stated as a requirement on the implementation, checked by Property 40 in `hunt/history-rows.property.test.ts`, which asserts that the time and the commit of the two orderings agree for the same input).
8. **`Hunt.blocked.test.tsx` 8.6, 8.7 (sealed) and `hunt-blocked-colour.test.ts` 8.6 (sealed).** Both read `.hunt__blocked` elements and the unscoped CSS rule on that selector; neither is touched (decision 5, and `hunt.css`'s decision to keep `.hunt__blocked` unscoped, see "What must stay unscoped" above). No conflict.
9. **`amber-only-lock-log.test.ts` 9.1 (sealed), the `"var(--amber)` appears only in rules whose selector starts with `.hunt__blocked`" check.** This is why the design keeps `.hunt__blocked`'s selector text unprefixed (see decision above); no new rule in `hunt.css` or `plain.css` uses `--amber` (Requirement 35, criterion 8's own explicit statement, "NO rule of hunt.css or plain.css SHALL use the amber colour token"), confirmed by this design's own content: no rule above reads `var(--amber)`. No conflict.
10. **`cross-cutting.test.tsx` 10.10 (sealed), joining text by the nearest block element.** Every new sentence in the design (the Coverage line's "and R more", the Result line, the two Newly-* sentences, the legend's "grouped by requirement, F to L", the Plain view's lead) is drawn as its own `<p>` (or, for the legend, one `<p>` whole), each well under 20 words, with no exclamation mark. The Seal strip's `aria-hidden="true"` wrapper holds no text node (only `svg`s and a numeric caption `<p>`), so it contributes no joined text beyond the numeric caption itself, which is a bare number, not a sentence. No conflict.
11. **`cross-cutting.test.tsx` 10.6 (Tab reachability) and 10.5 (creature-link shape/label).** The new `<a>` on the Plain view's "Bug" cell and the new `summary` of a Long list are both natively Tab-reachable (`<a href>` and `<summary>`, as the Verdict's own `summary` elements already are, confirmed sealed-test-passing today). No new `.creature-link` is added (the "Bug" link is a plain `<a>`, matching the Verdict's own stray links' precedent, conflict 7 of the Verdict audit above); `.hunt__killed`'s existing `CreatureLink` usage is unchanged. No conflict.
12. **`class-rules.test.ts` (sealed).** Every new class used in a `className` in this group (`hunt__legend`, `hunt__legend-entry`, `hunt__legend-grouped`, `hunt__run-column`, `hunt__seals`, `hunt__seal-group`, `hunt__seal-number`, `hunt__coverage`, `hunt__unguarded`, `hunt__through`, `hunt__newly-caught`, `hunt__newly-guarded`, `hunt__detail`, `hunt__foot`, `plain__lead`) gets a rule in `hunt.css`/`plain.css` in the same commit that introduces the class. No conflict, by construction.
13. **`no-inline-style.test.ts`, `frame-rules.test.ts`, `shrink-and-scroll.test.ts`, `tokens.test.ts`, `tokens.design.test.ts`, `no-raw-colour.test.ts` (all sealed, general).** No new `.tsx` under `src` writes a `style` attribute; every new rule that declares `flex`/`flex-basis` under the new scoped selectors (`.hunt__seals`, `.hunt__detail`) also declares `min-width: 0`, following the same discipline the Verdict and Autopsy groups used; no font size under 14px is introduced (the smallest new size is 14px, matching the data font sizes used throughout); no new raw colour, gradient, filter or shadow is added; no token changes. No conflict.
14. **`verdict-retired-classes.test.ts`, `specimen-retired-classes.test.ts` (sealed, scoped to their own screens' retired-class patterns).** This group adds no class matching either pattern and does not touch the Verdict's or the Autopsy's files. No conflict.
15. **`prose-font-scope.test.ts` (sealed).** As with the Autopsy's own conflict 21 above, its generic "every rule scoped under `.page[data-screen=\"...\"]`" assertion already accepts `hunt` and `plain` as valid screen ids inside that regex (`^\.page\[data-screen="[a-z-]+"\] \S`), and its Landing-only and Verdict-only constant lists (`PLEX`, `MONO`, `DISPLAY`, `VERDICT_PROSE`, etc.) name no class this group introduces, so no existing assertion in the sealed file is newly exercised or broken. No conflict; the two screens' own prose tables are checked by the two new files listed in the Testing strategy table.

## Texts the design completed

The owner's message and the requirements left these open. The design chose:

| Case | Text or rule chosen |
| --- | --- |
| History headline, `N = 0` | "No history was loaded." |
| History headline, `N ≥ 2`, both ends have `coverageCounts` | "N runs. Promises guarded A → B." |
| History headline, `N = 1` with `coverageCounts` | "1 run. 1 promise guarded." (singular) / "1 run. A promises guarded." |
| History headline, otherwise | "N runs." / "1 run." |
| Legend, no group splits | "grouped by requirement" alone when F equals L, otherwise "grouped by requirement, F to L" |
| History headline and paragraph with no Run | A missing Run counts as no Records: the `<h1>` "No history was loaded." and the paragraph "no history was loaded" (30.3, 30.5) |
| Newly caught order, every list | Planted bugs by Criterion order in the coverage list, then strays by Species, then ids the Run does not hold (31.9) |
| Coverage line order of parts | guarded, unguarded, set aside, no bug planted — only the parts whose count is not 0, separated by " · " |
| "N unguarded" continuation | a colon, one space, then up to five ids, then " and R more" when any remain |
| Result line | "C caught · G got through · planted bugs and strays", `G` in ember and bold when nonzero, bone when 0 (no sealed test pins the zero case's colour; chosen to match the Verdict's own "0 of got through stays bone" rule, Requirement 18 criterion 10, for consistency across screens) |
| Run 1's sentence | "N caught in this first run" ("0" is never shown this way: when M is 0, no sentence and no list are drawn, criterion 31.6) |
| Run N (N≥2)'s sentence | "Since run P: M bugs newly caught." / "Since run P: 1 bug newly caught." / "Since run P: no bug newly caught." |
| Newly guarded, 1 to 5 ids | "Promise X newly guarded." / "Promises X and Y newly guarded." / "Promises X, Y and Z newly guarded." (comma-separated, "and" before the last) |
| Newly guarded, more than 5 | first five, comma-separated, then " and R more newly guarded." |
| Long-list `details` | closed on load; `summary` is exactly the Newly caught sentence (no separate visible count) |
| Foot | "A guarded promise means its planted bug was caught. It does not prove the promise." — drawn only when at least one Record holds `coverageCounts` |
| Plain view lead | "The same run as one table: every planted bug and every stray, one per row. Select a column header to sort." |
| Plain view visible headers | "Bug", "Kind of change", "Result", "Status", "Promise", "File and line", "Caught by", in this order |
| "Caught by" text | "both kinds of test", "property tests only", "example tests only", "" otherwise |
| Bug link text | the id itself, whole, as the link's only text |
| Initial sort | column `state` (visible header "Result"), direction `descending` |

### Decided by the owner

- **"Kind of change" and the forbidden words.** The column keeps the text of `counts.ts`. The text of the Species Oathbreaker holds the word "criterion", so the forbidden-words check leaves the whole "Kind of change" column out of the Plain view's text (Requirement 35, criterion 11). The check does not strip individual values; it excludes the column.
- **Killed-list order.** Requirement 31, criterion 9 applies to every Newly caught list, folded or not: planted bugs first in the order of their Criteria, then strays by Species (Unclassified last), then ids the Run does not hold. `orderKilledList` is called for every Record with at least one id. Only the `details` wrapper depends on the Long list threshold.

### Open question for the owner

- **`.hunt__timeline`'s box model: restated scoped versus left unscoped.** No committed test pins the unscoped rule's declarations by selector (only the element's tag and class, via `querySelectorAll`), so the design chose to restate it scoped in `hunt.css` and delete the unscoped copy (see "What leaves screens.css" under `hunt.css` above), matching the convention `verdict.css` and `specimen.css` set for screen-owned box models. This is the design's own choice, not fixed by any criterion; flagged here for the owner's visibility since it is a case where the design went beyond the letter of "what leaves" to keep one screen's style sheet self-contained.

## The sort statement: direction and tie-breaking

Requirement 33, criterion 7 states: "Two rows with equal keys SHALL be ordered by Mutant id ascending in both directions and, on equal ids, in the order of the Run_Model." Reading the sealed `sort.ts` (`apps/viewer/src/plain-view/sort.ts`) directly:

```ts
const byId = (a: PlainRow, b: PlainRow): number =>
  a.mutantId < b.mutantId ? -1 : a.mutantId > b.mutantId ? 1 : 0;

export const sortRows = (rows, column, direction) => {
  const def = COLUMNS.find((c) => c.id === column);
  const sign = direction === "ascending" ? 1 : -1;
  const compare = def?.compare;
  return rows
    .map((row, index) => ({ row, index }))
    .sort((x, y) => {
      const primary = compare ? sign * compare(x.row, y.row) : 0;
      return primary || byId(x.row, y.row) || x.index - y.index;
    })
    .map((entry) => entry.row);
};
```

`byId`'s comparison is **not** multiplied by `sign`: it always returns the same value (ascending string comparison on `mutantId`) regardless of `direction`. This matches the requirement's text exactly — "ordered by Mutant id ascending **in both directions**" — so `sort.ts`'s real behaviour and Requirement 33, criterion 7's text **agree**, not conflict. On equal ids (which `mutantId` never actually produces, since ids are unique per the engine's own id scheme, but the code path exists), the fallback `x.index - y.index` preserves the input array's order, which **is** "the order of the Run_Model" whenever `rows` is `buildRows(model)` called with no intervening reorder — true for every call site in `PlainView.tsx` today and unchanged by this design (the lead paragraph, the new headers and the new cell text are all presentation added around `sortRows`'s untouched call).

**No correction to the requirements text is needed here**: unlike the Plain-view run-line conflict above, this is not a contradiction. The design records this check for completeness, since the owner's message asked for it to be verified explicitly against the sealed function before any task relies on it.

**The opening sort** (criterion 33.8, "sorted by Result in the direction descending") is implemented by initialising `PlainView`'s `sort` state to `{ column: "state", direction: "descending" }` rather than `undefined` (decision above, `plain-view/sort-state.ts`'s `INITIAL_SORT`). Reading `COLUMNS`'s `state` comparator (`compareValues(accessor(a), accessor(b))` where `accessor` is `stateLabel`, a string): descending string order on `stateLabel` puts, in the fixture's alphabet, `"survived"` before `"not counted"` before `"no test runs this code"` before `"killed"`/`"killed by ..."` before `"ghost, not counted"` — reading the exact strings `stateLabel` produces (`columns.ts`'s `stateLabel` function: `"survived"`, `` `killed by ${tests}` `` or `"killed"`, `"no test runs this code"`, `"ghost, not counted"`, `"not counted"`) and comparing them as plain strings descending (`s` > `n` > `k` > `g`, and among the two `n`-words, `"not counted"` > `"no test runs this code"` since `"ot"` > `"o "`... reading character by character: `"not counted"` vs `"no test runs this code"` — both start `"no"`, then `"t"` vs `" "` (space), and `"t"` (0x74) is greater than `" "` (0x20), so `"not counted"` sorts after `"no test..."` ascending, i.e. **before** it descending) gives exactly the order Requirement 33, criterion 8 states: survived, then not counted, then no-test-runs-this-code, then the killed variants, then ghost last. This is the same alphabetical accident the requirement's own wording describes ("so a bug that got through is above every killed bug"), confirmed here against the literal string values rather than assumed.

## Pull-request grouping: Group 5 (History)

One pull request, about 6 tasks. Order of the work, following the shared rules of task 15.1 and the rules of group 4 (tests first, the browser command, one command per validation line, the commit chain, reading JSON with `jq` or `python3 -c` only, a new style sheet per screen, a browser test per composition task), repeated here for this group's first task:

1. The pure functions of Requirement 30 (`history-headline.ts`, `history-view.ts`'s assembly, `legend.ts`), with their example and property tests.
2. The pure functions of Requirement 31 (`history-rows.ts`, `newly-caught.ts`, `killed-order.ts`), with their example and property tests.
3. The `#/history` route case and its test, and the `Hunt.tsx` rewrite (headline, lead paragraph, legend, the rewritten `HistoryRow`, the foot), keeping `Killed`/`mergeItems`/the blocked branch unchanged.
4. The new style sheet `hunt.css`, the removal of the superseded rules from `screens.css`, and the prose rules plus `prose-font-scope-hunt.test.ts`.
5. The browser test `history-layout.e2e.ts` for Requirement 32's numbers, both demo runs.
6. A checkpoint with no commit.

A task that needs more than six source files is split. Files outside `apps/viewer`, `.kiro/specs/bestiary-story` are not changed, and no task in this group touches `bestiary.md`.

## Pull-request grouping: Group 6 (Plain view)

One pull request, about 4 tasks, following the same shared rules:

1. The pure functions of Requirement 33 (`caught-by.ts`, `kind-of-change.ts`, `sort-state.ts`), with their example and property tests; `columns.ts`, `state-cell.ts` and `sort.ts` are read, not edited.
2. The `PlainView.tsx` rewrite (visible headers, lead paragraph, the Bug link, the two new cell texts, the initial sort). It draws no run line and passes no `intro`, so `plain-numbers.e2e.ts` stays sealed and green (conflict 1).
3. The new style sheet `plain.css`, the relocation of `.state-counts` out of `screens.css`, and the prose rules plus `prose-font-scope-plain.test.ts`.
4. The browser test `plain-view-layout.e2e.ts` for Requirement 34's numbers, both demo runs.
5. Task 36.4, the polish of the Plain view as the approved mockup: three points, `plain.css` only, browser test `plain-polish-layout.e2e.ts`.
6. A checkpoint with no commit.

A task that needs more than six source files is split. Files outside `apps/viewer`, `.kiro/specs/bestiary-story` are not changed, and no task in this group touches `bestiary.md`.

## Group 7 overview (Requirements 37 to 43)

Group 7 replaces the jittered body of every creature with a fixed engraving, in the approved drawings, at three levels of detail. The drawings are approved; the design below gives their structure, the paint rules and the conversion rules, and each task copies the data of its Species from the approved drawings into its own file. The size, place and `viewBox` of every creature stay as they are, so the sealed tests of the Landing, the Verdict, the Autopsy and the History read what they read today.

Decisions:

1. **Functional core.** New pure `.ts` files under `apps/viewer/src/bestiary/`, none of which imports `react`. `creature.ts` keeps `creature(species, seed, state, mutant, renderSize?, options?)`, `titleOf`, the use of `escapeXml` and `glyphFor`, and assembles the string. `Creature.tsx`, `with-size.ts`, `creature-sizes.ts`, `glyph.ts`, `use-eye-tracking.ts` and `motion.css` are not touched.
2. **Data holds shapes, code holds paint.** A data file holds roles, path strings and eye triples, never a colour, a web address, a glyph text or an import of `react` (Requirement 37, criterion 9). `paint.ts` holds the table "Paint of the creatures" and reads the colours from `COLOR_TOKENS`.
3. **Transition.** `SPECIES_DRAWINGS: Partial<Record<Species, SpeciesDrawing>>` lists the Species that have data. `creature()` draws from layers when the Species has an entry and otherwise by the code of today (`CREATURE_CONFIG`, jitter, `mulberry32`, `stateStyle`), so the site works after each task (Requirement 37, criterion 8). Task 42.2 adds the seventh entry and removes the code of today with `CREATURE_CONFIG`, `ElementDescriptor`, `ElementKind`, `Point` (if no one reads it), `stateStyle` and `mulberry32`. `fnv1a32` stays in `prng.ts`, because it makes the hatch identifier. `SPECIES_LIST`, `VIEW_BOX`, `COLOR_TOKENS` and `LIT_EYE_COLOR` stay in `creature.config.ts`, because sealed tests import them.
4. **What the seed still decides.** Only the identifier of the hatch pattern, `shade-<fnv1a32(seed) in hexadecimal>-<level>`. The level is part of the identifier so that two creatures of different levels on one page never share one. The seed moves no point, no width and no dash.
5. **The level is read from the number.** `sizeLevel(renderSize)` gives L when `renderSize` is `undefined` or not a finite number, L from 200, M from 80 to 199, S under 80 (0 and negative numbers give S). `levelFor(renderSize, state)` turns L into M for the states `in-the-dark` and `ghost`. The state names in code are `survivor`, `killed`, `in-the-dark` and `ghost`; the requirements say "survived" for `survivor`. The glyph size floor is `isPlate(renderSize)`, that is `renderSize === undefined || renderSize >= 200`, which is the rule of today. The level never reads the CSS box. `Creature.tsx` passes `CREATURE_SIZES[place]`, so the levels by place are:

| Place | Attribute | Survived and killed | In the dark and ghost |
| --- | --- | --- | --- |
| `specimenPlate` (Landing plate, Verdict card, Autopsy plate) | 320 | L | M scaled to the plate |
| `speciesLegend` (stray rows of the Verdict, shown at 48 px by CSS) | 96 | M | M |
| `sealDrawing` | 64 | S | S |
| `sealCreature`, `straysStrip` | 56 | S | S |
| `panelList`, `huntEntry` | 48 | S | S |

The sealed sizes table is not changed. The stray rows draw level M because their attribute is 96.

6. **Output order.** `<svg xmlns role="img" viewBox>` with no `opacity`, then `<title>`, then `<defs>` only when a drawn layer is a hatch layer, then the layers in the order of the data, then the glyph.
7. **Markup of a layer.** Every drawn layer is `<path data-kind="<role>" d fill stroke stroke-width>` followed by `stroke-dasharray`, `stroke-linecap` and `stroke-linejoin` where the paint table gives them. The ring and the halo of an eye are `<circle>` with no `data-kind`. A pupil and a lid carry `data-kind="eye"` as their first attribute.

## Group 7 file map

| File | Role |
| --- | --- |
| `apps/viewer/src/bestiary/levels.ts` (new) | `sizeLevel`, `levelFor`, `isPlate` |
| `apps/viewer/src/bestiary/layers.ts` (new) | The types of the Drawing data |
| `apps/viewer/src/bestiary/paint.ts` (new) | `layerPaint`, `eyeGeometry`, `lidPath`, the role tables and the widths |
| `apps/viewer/src/bestiary/hatch.ts` (new) | `hatchId`, `hatchDefs` |
| `apps/viewer/src/bestiary/draw-layers.ts` (new) | `drawLayers`: layers, eyes and lids to markup |
| `apps/viewer/src/bestiary/species-drawings.ts` (new) | `SPECIES_DRAWINGS`, the registry |
| `apps/viewer/src/bestiary/drawing-two-face.ts`, `drawing-oathbreaker.ts`, `drawing-hollow.ts`, `drawing-borderling.ts`, `drawing-miscount.ts`, `drawing-impostor.ts`, `drawing-unclassified.ts` (new) | The Drawing data of one Species each |
| `apps/viewer/src/bestiary/creature.ts` (edited) | Assembly; the code of today stays until task 42.2 |
| `apps/viewer/src/bestiary/prng.ts` (edited in 42.2) | Keeps `fnv1a32`, loses `mulberry32` |
| `apps/viewer/src/bestiary/creature.config.ts` (edited in 42.2) | Keeps `SPECIES_LIST`, `VIEW_BOX`, `COLOR_TOKENS`, `LIT_EYE_COLOR`; loses `CREATURE_CONFIG` and its types |
| `.kiro/steering/bestiary.md` (edited in 43.2, the creatures sections only) | Describes the new drawings; the colour token table and the Species table header, names and Mutators column stay as they are (conflict 17) |
| `Creature.tsx`, `CreatureLink.tsx`, `with-size.ts`, `creature-sizes.ts`, `glyph.ts`, `escape-xml.ts`, `species.ts`, `state.ts`, `use-eye-tracking.ts`, `motion.css` | **not touched** |

## The types

```ts
export type Level = "L" | "M" | "S";
export type LivingRole =
  | "body" | "solid" | "limb" | "hatch" | "fine" | "mid"
  | "prop" | "curl" | "lines" | "ember" | "ctx" | "ctxfine";
export type BoneRole = "bone" | "boneI" | "socket" | "twin" | "twinfine" | "ctx";
export type Eye = readonly [x: number, y: number, r: number];
export type Layer<R extends string> =
  | { readonly role: R; readonly d: string }
  | { readonly role: "eyes"; readonly eyes: readonly Eye[] };
export type SpeciesDrawing = {
  readonly live: Readonly<Record<Level, readonly Layer<LivingRole>[]>>;
  readonly bones: Readonly<Record<Level, readonly Layer<BoneRole>[]>>;
  /** Place of the glyph in the `viewBox`: x from 60 to 140, y from 80 to 120. */
  readonly glyph: readonly [x: number, y: number];
};
```

A bone list holds no `eyes` layer: a skeleton has no eyes. The roles `curl` and `lines` exist at level L of the Oathbreaker only; `fine` and `ctxfine` exist at level L only. A role that a level does not hold is never asked for at that level.

## Paint of the creatures

This is the table that Requirement 38 cites. `paint.ts` holds it and nothing else holds a width or a dash.

**Stroke widths by level (L / M / S):**

| Role | L | M | S |
| --- | --- | --- | --- |
| body | 3 | 4.2 | 8.4 |
| prop | 2.6 | 3.6 | 7 |
| limb | 3 | 4.2 | 8.4 |
| mid | 2.6 | 3.4 | 6.3 |
| fine, ctxfine | 1.8 | 2.6 | 6.3 |
| ember | 3 | 4 | 7 |
| ctx | 2 | 3 | 6.3 |
| curl | 2.2 | not drawn | not drawn |
| lines | 3.2 | not drawn | not drawn |
| bones (bone, boneI, twin, twinfine) | 1.8 | 3.4 | 6.3 |
| socket | 1.8 | 2.8 | not drawn |
| edge (the outline of the in the dark state and the ring of a large eye) | 2 | 3 | 5 |

**Dashes by level (L / M / S):** ctx `7 6` / `9 8` / `13 11`; twin `4 4` / `7 6` / `11 9`; ghost width and dash 2.6 `0.1 7` / 3.6 `0.1 9.5` / 7 `0.1 15` (a dash of 0.1 with round caps draws a dot).

**Paint by state and role.** "round cap" and "round join" are `stroke-linecap="round"` and `stroke-linejoin="round"`. A role with no row for a state is not drawn, and `layerPaint` returns `undefined` for it.

| State | Role | Fill | Stroke | Width | Dash | Cap and join |
| --- | --- | --- | --- | --- | --- | --- |
| survivor | ctx | none | mist | ctx | ctx dash | round cap |
| survivor | ctxfine | none | mist | fine | none | round cap |
| survivor | body | ink | bone | body | none | round join |
| survivor | solid | bone | bone | body | none | round join |
| survivor | limb | none | bone | limb | none | round cap and join |
| survivor | fine | none | bone | fine | none | round cap and join |
| survivor | mid | none | bone | mid | none | round cap and join |
| survivor | prop | ink | bone | prop | none | round join |
| survivor | curl | ink | bone | 2.2 | none | round join |
| survivor | lines | none | bone | 3.2 | none | round cap |
| survivor | ember | none | ember | ember | none | round cap and join |
| survivor | hatch (L and M) | `url(#<pattern id>)` | none | none | none | none |
| killed | bone | none | bone | bones | none | round cap and join |
| killed | boneI | ink | bone | bones | none | round cap and join |
| killed | socket | ink | bone | socket | none | none |
| killed | twin | none | mist | bones | twin dash | round cap and join |
| killed | twinfine | none | mist | bones | none | none |
| killed | ctx | none | mist | ctx | ctx dash | round cap |
| in the dark (M, S) | body, solid, prop | mist | ink | edge | none | round join |
| in the dark (M, S) | limb, mid | none | mist | its survivor width | none | round cap and join |
| in the dark (M, S) | ctx | as survivor | | | | |
| ghost (M, S) | body, solid, prop, limb, mid | none | mist | ghost width | ghost dash | round cap |
| ghost (M, S) | ctx | as survivor | | | | |

In the dark and ghost draw no `ember`, no `hatch`, no eyes, and no `fine`, `ctxfine`, `curl` or `lines` (those four exist at level L only, which these two states never use). The Closed-eye survivor draws the role `ember` with the bone stroke in place of the ember stroke (see "Eyes").

## The hatch pattern

`hatch.ts` writes one pattern for the levels L and M, with `patternUnits="userSpaceOnUse"`, `patternTransform="rotate(35)"` and one `<line x1="0" y1="0" x2="0" y2="<size>">` inside it, stroked in the mist token:

| Level | Pattern width and height | Line stroke width |
| --- | --- | --- |
| L | 7 | 1.2 |
| M | 11 | 2 |

The identifier is `shade-<hash>-<level>`. Level S has no hatch layer, so no `<defs>` is drawn at S. The approved page draws this line in bone at half opacity. Opacity is banned (Requirement 38, criterion 6), so the line uses mist, the nearest token (an open question for the owner, below).

## Eyes

**Open eyes, survivor only.** An eye `(x, y, r)` is drawn as follows.

| Case | Markup, in order |
| --- | --- |
| Level L, any `r`; level M with `r` of 8 or more (a large eye) | Ring: `<circle cx cy r fill=ink stroke=ember stroke-width=edge/>` with no `data-kind`; then Pupil: `<circle data-kind="eye" fill=ember cx cy r=pupil/>` |
| Level M with `r` under 8; every eye at level S (a small eye) | Halo: `<circle cx cy r="r+2" (M) or "r+3.5" (S) fill=ink/>` with no `data-kind` and no stroke; then Pupil: `<circle data-kind="eye" fill=ember cx cy r="r"/>` |

The pupil radius of a large eye is `round(0.45 r * 2) / 2` at L (r 10 gives 4.5, r 9 gives 4, r 5.5 gives 2.5) and `0.5 r` at M (r 9 gives 4.5, r 10 gives 5). `data-kind="eye"` is the first attribute and `fill` follows before the closing `>`, because the sealed `amber-only-lock-log.test.ts` reads `<circle data-kind="eye"[^>]*fill="…"`. `LIT_EYE_COLOR` is the only fill of a pupil.

**Tracking.** `MAX_EYE_SHIFT` is 3 and the Autopsy moves exactly the elements with `data-kind="eye"`, which are the pupils (and the lids on the Landing, which are never tracked). At level L the pupil stays inside the ring at the largest shift when `pupil + 3 <= r + edge / 2`: r 9 gives 7 <= 10, r 10 gives 7.5 <= 11, r 5.5 gives 5.5 <= 6.5. Property 46 checks this over the data. The Autopsy plate tracks, and the Landing plate tracks the lit eyes of its current drawing on the Step Unnoticed only (`.kiro/specs/landing-eyes`); both are drawn at L. (Edited by landing-eyes 2.2: the passage said "(and the lids on the Landing, which does not track)" and "Only the Autopsy plate tracks, and it is drawn at L.")

**Lids, the Closed-eye survivor.** Each eye `(x, y, r)` becomes one path and nothing else (no ring, no pupil, no halo):

`<path data-kind="eye" d="M <x-0.9r> <y> Q <x> <y+0.8r> <x+0.9r> <y>" fill="none" stroke="bone" stroke-width="<mid width of the level>" stroke-linecap="round"/>`

with every number rounded to 0.1. For r 10 at L this is `M73 70 Q82 78 91 70` for the eye at (82, 70), the shape of the approved closed Oathbreaker. The layer of the role `ember` is drawn with the bone stroke instead of ember in the Closed-eye survivor, because the sealed `amber-only-lock-log.test.ts` (9.2) fails when the string holds the ember colour anywhere. This changes the tear of the approved closed Oathbreaker from ember to bone (an open question for the owner). A state other than survivor ignores the option, so its string is byte-identical to the call without it.

## The glyph

The glyph is as today: `<text data-glyph="true" x y text-anchor="middle" dominant-baseline="central" font-family="JetBrains Mono, monospace" font-size="14" fill stroke="none">`, drawn last and only when `isPlate(renderSize)`. `x` and `y` come from the data of the Species. The fill is bone for survived and killed, ink for in the dark, mist for ghost.

| Species | Glyph place (x, y) |
| --- | --- |
| Two-Face | 126, 120 |
| Hollow | 100, 120 |
| Borderling | 100, 116 |
| Miscount | 112, 109 |
| Impostor | 86, 120 |
| Unclassified | 100, 96 |
| Oathbreaker | 92, 114 |

The approved page prints the glyph at 20 px, bold, with the baseline at `y`. The design keeps 14 and `dominant-baseline="central"` (Requirement 40, criterion 4), so the text sits centred on `y` and not above it. The "7.4" of the approved Oathbreaker plates is not drawn: the glyph is the id of the requirement and the glyph code draws it. Whether the places read well at 14 is an open question for the owner, to be judged by eye.

## The Drawing data of each Species

These lists are what the data-file tests assert: the roles in order, the eyes and the glyph place. A list is written as `role, role, …`; `eyes` is the layer of the eyes. Paths are copied by the task from the approved drawings.

| Species | Living L | Living M | Living S |
| --- | --- | --- | --- |
| Oathbreaker | limb, body, hatch, eyes, prop, ember, prop, curl, lines | limb, body, hatch, eyes, prop, ember, prop | limb, body, eyes, prop |
| Two-Face | limb, solid, body, hatch, eyes | limb, solid, body, hatch, eyes | limb, solid, body, eyes |
| Hollow | body, hatch, mid, eyes | body, hatch, mid, eyes | body, eyes |
| Borderling | ctx, limb, limb, limb, body, body, body, hatch, fine, eyes | ctx, limb, limb, limb, body, body, body, hatch, eyes | ctx, limb, limb, body, eyes |
| Miscount | limb, limb, body, hatch, fine, eyes | limb, limb, body, hatch, eyes | limb, body, eyes |
| Impostor | ctx, ctxfine, limb, body, hatch, eyes | ctx, limb, body, hatch, eyes | ctx, limb, body, eyes |
| Unclassified | body, fine, eyes, body, hatch | body, eyes, body, hatch | body, body, eyes |

| Species | Skeleton L | Skeleton M | Skeleton S |
| --- | --- | --- | --- |
| Oathbreaker | bone, bone, bone, bone, bone, boneI, boneI, bone | bone, bone, socket, bone, boneI, boneI | bone, bone, bone, boneI |
| Two-Face | bone, bone, socket, bone, bone, bone | bone, bone, socket, bone | bone, bone, bone |
| Hollow | bone, bone, bone, boneI, socket, bone | bone, bone, boneI, socket | bone, bone, bone |
| Borderling | ctx, bone, bone, bone, socket, bone, bone, bone | ctx, bone, bone, bone, socket, bone | ctx, bone, bone, bone |
| Miscount | bone, bone, bone, bone, boneI, socket, bone, bone | bone, bone, bone, boneI, socket | bone, bone, bone |
| Impostor | twin, twinfine, boneI, socket, bone, bone, bone | twin, boneI, socket, bone, bone | twin, boneI, bone |
| Unclassified | bone, boneI, socket, boneI, bone | bone, boneI, boneI | bone, bone, boneI |

In the Oathbreaker skeleton at level L, the two eye circles of the approved bones plate are one `bone` layer of two circles (fill none), the second `boneI` is the ring-shaped ellipse of the prop, and the last `bone` layer holds the six short lines of the scroll.

| Species | Eyes at L and M `(x, y, r)` | Eyes at S |
| --- | --- | --- |
| Oathbreaker | (82, 70, 10), (118, 70, 10) | (82, 68, 10), (118, 68, 10) |
| Two-Face | (70, 80, 10), (130, 92, 10) | (70, 80, 9), (130, 92, 9) |
| Hollow | (86, 90, 9), (114, 90, 9) | (86, 94, 9), (114, 94, 9) |
| Borderling | (78, 56, 9), (122, 56, 9) | (78, 54, 10), (122, 54, 10) |
| Miscount | (139, 71, 9), (159, 67, 5.5) | (139, 72, 9), (160, 67, 5) |
| Impostor | (70, 90, 9), (102, 90, 9) | (70, 100, 10), (102, 100, 10) |
| Unclassified | (78, 129, 10), (122, 129, 10) | (76, 131, 9), (124, 131, 9) |

Every Species therefore has two eyes at every level, which is why `creature.closed-eye.test.ts` (one eye for three Species) is retired.

**Conversion rules of the data.** Every `d` is copied from the approved drawings, with these changes only:

1. A relative arc command (`a`) becomes an absolute `A`: `M15 108a7 16 0 1 0 14 0a7 16 0 1 0 -14 0Z` becomes `M15 108 A7 16 0 1 0 29 108 A7 16 0 1 0 15 108 Z`. The relative arcs are the only source of negative numbers in the approved data.
2. An ellipse or circle element of the three large Oathbreaker drawings becomes such a path. The circles of the bones drawing become one `bone` layer of absolute arcs.
3. A `<g>` becomes its children, and the colours of the large drawings are dropped (the paint is code).
4. `url(#tot-hatch)` becomes a `hatch` layer, and the `<text>` of the large drawings is dropped.
5. The lit, closed and bones drawings of the Oathbreaker become its level L: the lit drawing gives the living layers, the closed drawing gives the lid positions (which `lidPath` derives from the eyes), and the bones drawing gives the skeleton.

After conversion no number of a `d` is below -16 or above 216, and every point of every shape lies from 0 to 200 on both axes, stroke excluded. The data-file test parses each `d` by command to check this (the arc radii and flags are not points).

## Assembly of `creature()`

```text
level   = levelFor(renderSize, state)
drawing = SPECIES_DRAWINGS[species]
if drawing is undefined: return the drawing of today          // removed in task 42.2
layers  = state === "killed" ? drawing.bones[level] : drawing.live[level]
closed  = state === "survivor" && options?.closedEyeSurvivor === true
id      = hatchId(seed, level)
body    = drawLayers(layers, state, level, id, closed)
defs    = state === "survivor" && level !== "S" && layers has a hatch layer ? hatchDefs(id, level) : ""
glyph   = isPlate(renderSize) ? glyphText(drawing.glyph, state, glyphFor(...)) : ""
return `<svg xmlns role="img" viewBox="0 0 200 200"><title>…</title>${defs}${body}${glyph}</svg>`
```

The title, its escaping, `escapeXml` and `glyphFor` are the ones of today; the requirement glyph of the Oathbreaker (`mutant.requirement`) is read as today. `drawLayers` asks `layerPaint` for each layer and skips a layer for which it returns `undefined`. The option `closedEyeSurvivor` changes the string only for the state survivor.

## Correctness Properties of Group 7

*A property is a characteristic or behavior that should hold true across all valid executions of a system-essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

The pure functions `sizeLevel`, `levelFor`, `layerPaint`, `eyeGeometry`, `lidPath` and `creature` take plain values and return strings, so these properties apply. The browser tests of the group draw the small drawings and measure them; they are examples, not properties.

### Property 41: The level follows the render size and the state

For any `renderSize` (a number, `undefined`, `NaN` or an infinity) and any state, `sizeLevel` is L when the size is `undefined` or not finite or at least 200, M when it is from 80 to 199, and S when it is under 80; `levelFor` equals `sizeLevel` for the states survivor and killed, and turns L into M for the states in the dark and ghost without changing M or S. The `viewBox` of the result is the same for every level.

**Validates: Requirements 37.3, 37.4**

### Property 42: The paint uses only tokens, none or the hatch pattern

For any Species, seed, state, mutant, render size and option, every `fill` and `stroke` value of the string is one of the six `COLOR_TOKENS` values (never the amber one), `none`, or `url(#<id of the pattern>)` with that identifier defined in the string; the string holds no `opacity`, `gradient`, `filter`, `ellipse`, `rect` or web address; and for any role and level, `layerPaint` returns the widths and dashes of the table "Paint of the creatures".

**Validates: Requirements 38.6, 38.7, 38.9, 40.6, 40.9**

### Property 43: The seed changes only the pattern identifier

For any Species, state, mutant, render size, option and two seeds, replacing in each string the identifier `shade-<hash>-<level>` by a fixed word gives two equal strings, and the sequence of `data-kind` values is the same.

**Validates: Requirements 37.5, 40.7**

### Property 44: Every drawing is well formed, absolute, in range and inside the box

For any Species, seed, state, mutant, render size and option, `creature` never throws and returns XML with one root `svg`, whose children are `title`, at most one `defs`, the layers and exactly one glyph `<text>` placed last when drawn; every `d` holds only the commands M, L, C, Q, A and Z; every number of a `d` and every `cx`, `cy`, `x` and `y` lies from -16 to 216; every point of every layer, stroke excluded, lies from 0 to 200; and the `<title>` and the glyph text are escaped, so the number of `<` does not depend on the text of the mutant.

**Validates: Requirements 40.1, 40.2, 40.4, 40.5, 40.8, 41.1**

### Property 45: The Closed-eye survivor has one lid for each eye and no ember colour

For any Species, seed, mutant and render size, the Closed-eye survivor holds exactly as many `path` elements with `data-kind="eye"` as the open survivor holds pupils, no circle with `data-kind="eye"`, no ring, no halo, no ember colour value, and the same `data-kind` values outside `eye` as the open survivor; and for any state other than survivor the string is byte-identical to the call without the option.

**Validates: Requirements 39.4, 39.5, 39.6, 39.7**

### Property 46: The pupil stays inside its ring at the largest shift

For any eye of any Species at level L, the radius of its pupil plus the largest shift of 3 viewBox units is at most the radius of its ring plus half the edge width, and every ring at level L belongs to an eye that has one pupil with `data-kind="eye"` and no other element of the eye carries it.

**Validates: Requirements 39.2, 39.3**

## Error handling (Group 7)

- `creature` never throws (Requirement 40, criterion 8). A missing file, line, original or replacement gives the `unknown location` title and the `?` glyph, as today.
- A Species with no entry in `SPECIES_DRAWINGS` (only between tasks 40.1 and 42.2) is drawn by the code of today.
- A layer whose role `layerPaint` does not draw in the state (it returns `undefined`) is skipped, so in the dark and ghost never draw an ember, hatch or eye layer.
- A render size that is not a finite number is read as absent (level L, glyph drawn). A render size of 0 or below is level S and draws no glyph.
- A hatch layer at level S (which no data file holds) draws nothing and writes no `<defs>`.
- Text that reaches the string (title, glyph) goes through `escapeXml`. No data file holds text.

## Testing strategy (Group 7)

Tests are written first, in `*.test.ts` and `*.property.test.ts` (never mixed), and each name starts with the criterion it guards. Property tests use the fixed fast-check configuration of the setup file. All unit and property tests are under `apps/viewer/test/bestiary/`.

| File | Kind | Guards |
| --- | --- | --- |
| `levels.test.ts` | example | 37.3, 37.4, 41.4: the sizes 79, 80, 199 and 200, `undefined`, `NaN`, 0 and negative, `isPlate` at 199 and 200 |
| `levels.property.test.ts` | property | Property 41 |
| `paint.test.ts` | example | 38.1 to 38.5, 38.9: the whole table of widths, dashes, fills and strokes, and `undefined` for a role a state does not draw; 39.2 geometry of rings, halos and pupils; the lid path of the eye (82, 70, 10) |
| `paint.property.test.ts` | property | Property 42 (the paint half), Property 46 (the geometry half) |
| `draw-layers.test.ts` | example | 37.6, 37.7: order of the elements, `data-kind` equal to the role, `<defs>` only with a hatch layer, no `<defs>` at S |
| `creature.seed.test.ts` | example | 37.1: identical arguments give identical strings; 37.5: the identifier `shade-<hex>-<level>`; two creatures of different levels get different identifiers |
| `creature.seed.property.test.ts` | property | Property 43 |
| `creature.form.test.ts` | example | 40.4, 40.5, 40.6: title and escaping, root attributes with no `opacity`, glyph attributes and places, one pattern at one angle, one size for each of L and M |
| `creature.form.property.test.ts` | property | Property 44 |
| `creature.states.layers.test.ts` | example | 38.1 to 38.8: the four states of every Species at the three levels, the Plate at M for in the dark and ghost |
| `creature.eyes.test.ts` | example | 39.1, 39.2, 39.7: ember eyes, ring and pupil, halo for a small eye, the threshold of 8 at M, `data-kind` first, no eye outside survivor |
| `creature.eyes.property.test.ts` | property | Property 46 over the data of the seven Species |
| `creature.lids.test.ts` | example | 39.4, 39.5, 39.6: one lid for each eye of every Species and level, the tear in bone, the option ignored for other states |
| `creature.lids.property.test.ts` | property | Property 45 |
| `creature.told-apart.test.ts` | example | 41.2, 41.3: at 48 px, with every colour value (a `#` and six hexadecimal digits) replaced by an empty string, the four states of each Species differ and the seven survived silhouettes differ |
| `creature.tokens.test.ts` | example | 38.7, 42.3: the colour tokens equal the values in `bestiary.md`; every colour written in `creature.config.ts` and `paint.ts` is a token; no data file holds a colour |
| `creature.hash.test.ts` | example | 37.5: `fnv1a32` matches the published FNV-1a 32-bit vectors and is deterministic |
| `creature.sources.test.ts` | example | 37.1, 37.9, 42.5: the new files read no clock and no unseeded random source, import no `react`, and the data files hold no `http://` or `https://` |
| `drawing-<species>.test.ts` (seven) | example | 37.2, 37.9, 40.1 to 40.3: the role lists, eyes and glyph place of the tables above, only absolute commands, numbers from -16 to 216, geometry from 0 to 200 |

Browser tests are under `apps/viewer/e2e/`, run by `npm run test:browser -w trick-or-test-viewer`, and each task that changes a drawing has one of its own (Requirement 41, criterion 7):

| File | Task | Checks |
| --- | --- | --- |
| `helpers/small-drawings.ts` | 40.1 | Builds the strings with `creature` and `withSize`, imported from `../src/bestiary/`, sets them in a page with `page.setContent`, and measures each `svg`: at least one shape with a non-zero `getBBox`, and the `getBBox` of every `path` and `circle` inside 0 to 200. If `tsc -p tsconfig.e2e.json` rejects the import of these pure modules, the task stops and reports; it does not edit the tsconfig |
| `creature-two-face.e2e.ts` | 40.1 | The four states of Two-Face at 48 px and at 96 px: not empty, inside the box |
| `creature-oathbreaker.e2e.ts` | 40.2 | The same for the Oathbreaker, and the plate at 320 in the four states |
| `landing-creature-fit.e2e.ts` | 40.2 | Criteria 12.10 to 12.14 and 41.6: first screen, plate box and Replay height, at 1280 by 800 and 375 by 812, on the three Steps. Re-run by the validation lines of 41.1 and 43.1 |
| `creature-hollow.e2e.ts` | 40.3 | The four states of Hollow |
| `creature-closed-eyes.e2e.ts` | 41.1 | The Closed-eye survivor of the seven Species at 320: one lid for each eye, none empty, none outside the box |
| `creature-borderling-miscount.e2e.ts` | 42.1 | The four states of the two Species |
| `creature-impostor-unclassified.e2e.ts` | 42.2 | The four states of the two Species |
| `creature-small-drawings.e2e.ts` | 43.1 | The 28 small drawings (seven Species, four states) at 48 px: none empty, none overflows |

Because property tests do not run in a browser and the drawings are strings, the browser tests are examples that measure real geometry. A Species that has no data yet is drawn by the code of today and is measured by the same helper, so the helper works after every task.

## Retirement map (Group 7)

The four files below delete with the owner's approval in task 38.1, which does nothing else. Their 31 tests map as follows.

`creature.config.test.ts` (11 tests):

| Test | Replaced by, or "gone" |
| --- | --- |
| "5.4 every species has 3 to 5 body curves" | gone (the body is not made of curves any more); the role lists are asserted by `drawing-<species>.test.ts`: `37.2 …` |
| "5.4 each body curve has four control points" | gone (same reason) |
| "5.4 the viewBox is fixed and every base point leaves room for 8% jitter" | the viewBox in `creature.form.test.ts`: `40.5 …`; the jitter is gone, and the range of the numbers is `creature.form.property.test.ts`: `40.2 …` |
| "5.5 the element kinds of a species are a fixed sequence, curves first" | gone in its old form; the sequences are the role lists of `drawing-<species>.test.ts` (`37.2`) and the same sequence for two seeds is Property 43 (`40.7`) |
| "5.12 the colour tokens equal the values in bestiary.md" | `creature.tokens.test.ts`: `38.7 …` |
| "5.12 every colour value written in the config source is a bestiary.md token" | `creature.tokens.test.ts`: `42.3 …`, now over `creature.config.ts`, `paint.ts` and the data files |
| "5.3 fnv1a32 matches the published FNV-1a 32-bit test vectors" | `creature.hash.test.ts`: `37.5 …` |
| "5.3 the same hash gives the same sequence" | gone (`mulberry32` is removed); the determinism of the hash is in `creature.hash.test.ts` |
| "5.3 different ids give different sequences, all values in [0, 1)" | gone (`mulberry32` is removed); two seeds give two identifiers in `creature.seed.test.ts`: `37.5 …` |
| "5.3 the generator source reads no clock and no unseeded random source" | `creature.sources.test.ts`: `37.1 …`, over the new files |
| "5.3 the pure modules import no React" | `creature.sources.test.ts`: `37.9 …`, over the new files |

`creature.states.test.ts` (6 tests):

| Test | Replaced by, or "gone" |
| --- | --- |
| "5.7 survivor has full-ink stroke and fill and eyes in the lit-eye token" | `creature.states.layers.test.ts`: `38.1 …` and `creature.eyes.test.ts`: `39.1 …` |
| "5.8 killed has bones only, thin stroke, no fill and no eyes" | `creature.states.layers.test.ts`: `38.2 …` (the bones of the same Species, ink fill allowed on the roles `boneI` and `socket`, so "no fill" is gone in that form) |
| "5.9 in the dark is a single-colour filled silhouette with no eyes" | `creature.states.layers.test.ts`: `38.3 …` |
| "5.10 ghost is a dashed outline with no fill at opacity exactly 0.4" | `creature.states.layers.test.ts`: `38.4 …` and `38.6 …` (dotted, no opacity; the 0.4 is gone) |
| "5.13 shade is a pattern of parallel lines at a single angle" | `creature.form.test.ts`: `40.6 …` |
| "5.12 no gradient, filter or shadow element and only token colours, for every species and state" | `creature.form.property.test.ts`: `40.6 …` and Property 42 |

`creature.test.ts` (10 tests):

| Test | Replaced by, or "gone" |
| --- | --- |
| "5.1 returns one SVG string with a single root svg, role img and viewBox" | `creature.form.test.ts`: `40.5 …` |
| "5.2 same arguments give the same string" | `creature.seed.test.ts`: `37.1 …` |
| "5.6 title names species, state, file and line" | `creature.form.test.ts`: `40.5 …` |
| "5.15 title says unknown location when file and line are missing" | `creature.form.test.ts`: `40.5 …` |
| "5.15 title says unknown location when only the line is missing" | `creature.form.test.ts`: `40.5 …` |
| "5.4 curve points move at most 8% of the viewBox width from the base shape" | gone (no jitter) |
| "5.5 different seeds give the same curve count and element-kind sequence" | `creature.seed.property.test.ts`: `40.7 …` (Property 43) |
| "5.17 element-kind sequence differs by species but not by seed" | `creature.told-apart.test.ts`: `41.3 …` and Property 43 |
| "5.14 escapes the file name in the title" | `creature.form.test.ts`: `40.5 …` |
| "5.16 never throws when everything is missing" | `creature.form.property.test.ts`: `40.8 …` |

`creature.closed-eye.test.ts` (4 tests):

| Test | Replaced by, or "gone" |
| --- | --- |
| "4.1 absent or false option is byte-identical to the five-argument call" | `creature.lids.test.ts`: `39.6 …`, besides the sealed `creature.closed-eye.property.test.ts` Property 3 |
| "4.2 closed eyes keep the body stroke and fill, the eye count and the eye positions, use no lit-eye colour and no colour outside the tokens" | `creature.lids.test.ts`: `39.4 …` and `39.5 …`; Property 45. The old test fixed one eye for three Species and banned a `<circle>` in a closed drawing; the new one asserts one lid for each of the two eyes of every Species |
| "4.5 the option is ignored for every state except survivor" | `creature.lids.test.ts`: `39.6 …` |
| "4.6 the closed-eye survivor differs from the open-eyed survivor" | `creature.lids.test.ts`: `39.4 …` |

## Conflicts with committed tests and how the design meets them (Group 7)

Each edit was run against the committed tests of every file it touches, over the unit, component, style and browser tests of this spec and of the Viewer spec. The commit that retires the four files is the only commit that changes a committed test.

1. **`amber-only-lock-log.test.ts` 9.2 (sealed).** It requires that the Closed-eye survivor of every Species holds no `#E5484D` anywhere, and that every `<circle data-kind="eye"[^>]*fill="…"` of an open survivor has the ember fill. The design draws the layer `ember` of the Oathbreaker with the bone stroke in the closed drawing, writes the pupil with `data-kind` first and `fill` before the end of the tag, and gives the rings and halos no `data-kind`, so the regular expression matches pupils only. Met by what is drawn; the test stays.
2. **`CreaturePlate.test.tsx` (sealed).** Broken (closed) must hold no `circle[data-kind='eye']` and at least one `path[data-kind='eye']`; Unnoticed's `circle[data-kind='eye']` must all be ember; Caught (killed) must hold no `[data-kind='eye']` at all. Lids are paths, pupils are the only circles with `data-kind`, and a skeleton draws its sockets with the role `socket`, never `eye`. The plate is drawn at 320, level L. Met.
3. **`creature.well-formed.property.test.ts` (sealed).** It reads the numbers of every `d` in pairs and requires them from -16 to 216 (the old jitter bound), at least one coordinate in every state including ghost, one root `svg`, one `title`, and the same `data-kind` sequence for two seeds. The conversion rules remove every relative arc, so no number is below -16; every state draws a path; Property 43 holds the kinds. It also reads `line[x1]`, `[cx]` and `rect`: the pattern line has `x1` and `y1` of 0 and `y2` of 7 or 11, and the circles are inside the range. Met.
4. **`creature.closed-eye.property.test.ts` (sealed).** The `data-kind` values other than `eye` must be equal between the open and the closed survivor, the closed string must not hold `#F2B544`, and it must differ from the open one. Rings and halos have no `data-kind`, lids and pupils both have `eye`, and every other layer is the same. Met.
5. **The glyph tests (`creature.glyph.test.ts`, `creature.glyph.property.test.ts`, `creature.glyph-size-floor.test.ts`, `creature.requirement-glyph*.test.ts`, sealed).** One `[data-glyph]`, `<text data-glyph="true"` as the first attribute, `x` from 60 to 140 and `y` from 80 to 120 in every Species and state with no render size (the places above are inside, with 120 as the largest `y`), escaped text, no glyph at 199 and a glyph at 200, the requirement glyph of the Oathbreaker, and the other Species ignoring the requirement byte for byte. The glyph code is untouched and the floor is the same expression. Met.
6. **`escape.property.test.ts` (sealed).** The number of `<` must not depend on the text of the mutant. No data file holds text and the glyph and title are escaped as today. Met (Property 44).
7. **`no-raw-colour.test.ts` and `no-inline-style.test.ts` (sealed).** They read the style sheets and the `.tsx` sources. The group adds no style sheet and no `.tsx`; the colours of the drawings come from `COLOR_TOKENS`, and `creature.tokens.test.ts` extends the check to the data files and `paint.ts`. Met.
8. **`creature-sizes-table.test.ts`, `Creature.test.tsx` (sealed).** They read the sizes of the `svg` boxes and that the drawing is injected with `dangerouslySetInnerHTML` from the string of `creature(`. The sizes are attributes added by `withSize`, which is not touched, and the string still starts with `<svg`. Met.
9. **`cross-cutting.test.tsx` 10.4 (sealed).** The glyph `font-size` stays 14. Met.
10. **The eye tracking tests (`eye-tracking.test.tsx`, `Specimen.plate.test.tsx`, sealed).** Every `[data-kind="eye"]` receives `translate(3 0)` or `translate(0 3)`, and none receives a `transform` with reduced motion. Only pupils (and lids) carry `data-kind="eye"`, so rings and halos stay still and the pupil stays inside its ring (Property 46). Met.
11. **`motion.css` and the erase animation (not pinned by a test).** `.creature--erasing svg [data-kind]` animates `stroke-width` from 3px to 1.5px for 600 ms on every element with a `data-kind`. The new killed drawing is bones at 1.8 at level L, so the animation ends near the final width. It is not touched and no test pins its numbers. Met.
12. **`with-size.test.ts`, `with-size.property.test.ts` (sealed).** They need the root tag only. The root has `xmlns`, `role` and `viewBox` and no `opacity`. Met.
13. **The sealed browser tests.** They read the sizes of `svg` boxes, which are attributes; they read no path. The Landing, the Verdict card at 200 px, the Autopsy plate at 320 px, the stray rows at 48 px and the History keep their sizes. Met.
14. **The stray rows.** `StraysBlock` passes the place `speciesLegend` (attribute 96), so the rows draw level M and CSS shows them at 48 px. The sealed sizes table stays as it is. The 28 small drawings at 48 px of Requirement 41, criterion 5 are level S and are drawn with `renderSize` 48 by the browser test. Not a conflict; stated so that nobody reads the CSS box.
15. **`.kiro/steering/bestiary.md` (amended by task 43.2 only, Requirement 42, criterion 4).** Before task 43.2 it says: "Seed … small variations", "Fixed `viewBox`. The body is three to five cubic curves with seeded jitter", "A species must stay recognisable for every seed. Jitter changes proportions, never topology", "Ghost … Dashed outline at 40% opacity", "In the dark … Filled silhouette", the state channel "(eyes, bones, opacity)", and, in the Species table, "Unclassified … Plain shape with a dotted outline" (the new Unclassified survivor is not dotted). Task 43.2 amends it, in the creature sections only, and changes these lines: the Species table row "Unclassified", whose body "Plain shape with a dotted outline" becomes the egg cracked open, with no dotted outline; the State table rows for Killed, In the dark and Ghost; the channel row "State (eyes, bones, opacity)"; the channel row "Seed (the mutant id)"; and, in "Drawing rules", the line on `creature(species, seed, state)`, the line "Fixed `viewBox`. The body is three to five cubic curves with seeded jitter" and the line "A species must stay recognisable for every seed". The wording of each change is the owner's description in task 43.2.
16. **`creature.hash` replaces the vectors of a retired file.** `prng.ts` keeps `fnv1a32` and no sealed test imports `mulberry32` (checked by search of the committed tests), so task 42.2 removes it.
17. **What the amendment must keep, because committed tests read `bestiary.md`.** `tokens.test.ts` parses the rows that match `` | `--name` | `#hex` | `` and needs exactly the six tokens, so every row of the colour token table keeps its prefix (`` | `--ink` | `#0C0E12` | `` and the five others) and the `--amber` row stays as it is. `species.test.ts` and `species.property.test.ts` find the Species table by the header line that starts with `| Species` and contains `Mutators`, read the first two cells of each row up to the first line that does not start with `|`, and compare the species name and the mutator names with `species.ts`; so the header, the species names, the Mutators column and the row order stay, and only the wording of the Body column may change. `favicon.test.ts` and `creature.config.test.ts` (retired in task 38.1) read the same six token values. The amendment adds no table row and no `|` line directly under the Species table.

## Decisions about the data (Group 7)

| Case | Decision |
| --- | --- |
| What the seed decides | Only the hatch pattern identifier, with the level in it |
| Level of in the dark and ghost at 200 px or more, or at no render size | M, scaled by the `viewBox` |
| Render size that is not a finite number | Read as absent: level L |
| Level of the stray rows | M, because the attribute is 96 |
| Ghost body | No fill, dotted mist outline. The approved page fills ghost bodies with ink; the request says no fill, so the dots of a shape that lies under another show through |
| The `ctx` line in the four states | Dashed mist, never filled, also in the dark (a `ctx` circle of the Impostor is not a closed shape for this rule) |
| Glyph colour | Bone for survived and killed, ink on the mist body in the dark, mist for ghost |
| Glyph text of the approved data | Not used. The glyph code decides the text; the data gives the place only |
| Glyph size and baseline | 14 and `central`, as today |
| Hatch line colour | Mist (the approved page uses bone at half opacity) |
| Lid width | The `mid` width of the level |
| Ring threshold at level M | An eye with `r` of 8 or more |
| Tear of the Closed-eye Oathbreaker | Bone, not ember |
| Skeleton of the Oathbreaker | The bones drawing of the large Oathbreaker, as level L; M and S from the data of the Species |
| Eyes of the skeletons | None; a skeleton draws sockets (role `socket`, never `eye`) |
| The browser tests import the pure modules | Yes, through `../src/bestiary/`; the task stops if the e2e tsconfig rejects it |
| `mulberry32` | Removed in 42.2; `fnv1a32` kept |
| The second approved option, "bones lying down" | Not built |
| The seals and the lock mark of the approved page | Not creatures; not built |
| Old drawing of a Species without data | Kept until its task |
| Owner's acceptance | Accepted by the owner: the tear of the closed Oathbreaker in bone, the hatch in mist, no fill for the ghost, and level M for the stray rows. The glyph (size, baseline and place) and the hatch are still judged by eye at the checkpoint (task 44) |

## Open questions for the owner (Group 7)

1. **Hatch colour.** Mist in place of bone at half opacity. Is mist acceptable, or should the hatch use bone at the cost of a new rule?
2. **Glyph size and baseline.** 14 and `central` at the places above, against 20 bold with the baseline at `y` on the approved page. To judge by eye after task 40.1.
3. **Closed Oathbreaker tear in bone.** Forced by the sealed amber test; ember is not possible while that test stays sealed.
4. **Ghost fill.** None (the request) against ink (the approved page).
5. **Stray rows at level M.** The rows read 96, not 48; accept the M drawing at 48 px, or change the place (which would change the sealed sizes table).
6. **Amending `bestiary.md`.** Decided: task 43.2 amends the creature sections of the steering file, in a commit of its own with the scope `docs`, and changes the lines listed in conflict 15 (Requirement 42, criterion 4). Conflict 17 lists what it must keep.

## Pull-request grouping: Group 7 (the drawings)

One pull request, tasks 38 to 44, following the shared rules of task 15.1 and the rules of the later groups (tests first, the browser command, one command per validation line, the commit chain, reading JSON with `jq` or `python3 -c` only, and a browser test for each task that changes a drawing). The site works after each task, because a Species without its data keeps the drawing of today.

1. 38.1 The deletion of the four files, and nothing else (Requirement 43).
2. 39.1 `levels.ts`; 39.2 `paint.ts` and `hatch.ts`; 39.3 `layers.ts` and `draw-layers.ts`, with `species-drawings.ts` empty and the pure tests.
3. 40.1 Two-Face (wires `creature()` to the registry); 40.2 Oathbreaker; 40.3 Hollow. Each has its data file, its data test and its browser test.
4. 41.1 The closed eyes of the seven Species (the lids are in `paint.ts`; the task adds the lid tests, Property 45 and the browser test).
5. 42.1 Borderling and Miscount; 42.2 Impostor and Unclassified, which removes the code of today.
6. 43.1 The browser test of the 28 small drawings; 43.2 the amendment of the creature sections of `.kiro/steering/bestiary.md`, one file, one commit, scope `docs`.
7. 44 A checkpoint with no commit.

The group is still tasks 38 to 44. A task that needs more than six source files is split. Files outside `apps/viewer`, `.kiro/specs/bestiary-story` and `.kiro/steering/bestiary.md` are not changed, and only task 43.2 touches `bestiary.md`.

# Group 8: the tab names (Requirements 44 to 47)

This part of the design covers the sixth message. Groups 1 to 7 above do not change, except where this group supersedes a sentence, which is named under "What group 8 supersedes". Behaviour, exact texts and limits are in `requirements.md` (Requirements 44 to 47). This part records decisions, the change of one table, the retirement map and the audit against committed tests.

## Group 8 overview

Decisions:

1. **One table changes, one derivation stays.** `SCREEN_NAMES` in `apps/viewer/src/app/ScreenFrame.tsx` is the only source change. `ScreenFrame` already writes `document.title = "<name> - Trick or Test"` from `SCREEN_NAMES[screen]` in a `useEffect`, so no line of that effect changes. `screenTitle` and its tests do not change, and no screen starts or stops calling it (Requirement 45, criterion 2).
2. **The names feed the document title only.** They never reach an `<h1>`, a breadcrumb or any visible text (Requirement 44, criterion 5). The `<h1>` of the Autopsy_Screen stays the headline of Requirement 22 and that of the History_Screen the headline of Requirement 30.
3. **The type stays.** `ScreenId`, the props of `ScreenFrame`, the `data-screen` values and the route kinds do not change. `SCREEN_NAMES` keeps its type `Record<ScreenId, string>`, so the compiler still forces one entry for each screen id.
4. **`#/history` needs nothing.** `parseHashRoute("#/history")` already returns `{ kind: "hunt" }` (Requirement 30, criterion 1), so the screen id is `hunt` and the title is "History - Trick or Test" with no code of its own.
5. **No new dependency, token, style or `style` attribute.** The group changes no style sheet. It touches `apps/viewer` and `.kiro/specs/bestiary-story` only.
6. **Three tests retire and are written again, one for one.** Their rules do not weaken (Requirement 46).

## The change of `SCREEN_NAMES` and the document title

```ts
// apps/viewer/src/app/ScreenFrame.tsx (the only source edit of the group)
export const SCREEN_NAMES: Record<ScreenId, string> = {
  landing: "Landing",
  verdict: "Verdict",
  specimen: "Autopsy",
  hunt: "History",
  plain: "Plain view",
};
```

The doc comment above the table (`Internal screen names. They feed the document title only, never the <h1> (13.6)`) is reworded to "Tab names" and says that they are the words the visitor sees on the screen. No other line of the file changes.

| Screen id | Route | Tab name | Document title |
| --- | --- | --- | --- |
| `landing` | `#/` | Landing | Landing - Trick or Test |
| `verdict` | `#/verdict` | Verdict | Verdict - Trick or Test |
| `specimen` | `#/mutant/<id>` | Autopsy | Autopsy - Trick or Test |
| `hunt` | `#/hunt`, `#/history` | History | History - Trick or Test |
| `plain` | `#/plain` | Plain view | Plain view - Trick or Test |

**Derivation.** `name = SCREEN_NAMES[screen]`, then `document.title = name + " - " + "Trick or Test"`. The effect depends on `[name]`, so a route change from one screen to another rewrites the title, and nothing of the earlier title stays because the whole string is replaced (Requirement 44, criterion 3). `screenTitle` is a separate function that builds the `<h1>` text for the screens that still call it; it does not read `SCREEN_NAMES`.

## What group 8 supersedes

These sentences of the earlier groups stay in place and are overridden for the two document titles named by Requirement 44, criterion 6, and for nothing else:

- Group 3, "Bar and frame": the line "`History` is the label of the link only … `SCREEN_NAMES`, the document title and the Hunt `<h1>` are not edited". The link text is unchanged; `SCREEN_NAMES` and the document title for `hunt` now read "History".
- Group 4, decision 6: "The screen id, the route kind, `SCREEN_NAMES` and the document title stay `specimen`." The screen id and the route kind stay `specimen`; the Tab name and the document title read "Autopsy".
- Group 5 and 6, decision 4 and the History overview: the document title of `hunt` reads "History - Trick or Test", not "Hunt - Trick or Test".
- Group 5 and 6, "Conflicts", item 4 and the retirement map lines that say `SCREEN_NAMES` or the title keep their text. Those lines described the old words.

## Retirement map (Requirement 46)

The three files delete in task 45.1, which does nothing else. Their 44 tests (18 + 14 + 12) map as follows, one line each. A successor test keeps its retired test's criterion prefix. The only changes allowed are the Tab names "Specimen" to "Autopsy" and "Hunt" to "History" where one appears as a Tab name or a document title, and the one wording change noted in the Hunt table. No assertion is removed, loosened or made conditional.

### `test/app/ScreenFrame.test.tsx` (18 tests) to `test/app/ScreenFrame.tab-names.test.tsx`

The successor file holds the same fixtures (`OpenRun`, `afterEach` that resets `document.title`), with `SCREENS` as `[["landing","Landing"],["verdict","Verdict"],["specimen","Autopsy"],["hunt","History"],["plain","Plain view"]]`. Each `it.each` over `SCREENS` keeps one case for each screen.

| # | Retired test | Successor test |
| --- | --- | --- |
| 1 to 5 | `10.11 %s has exactly one h1 named after the screen` (landing, verdict, specimen, hunt, plain) | Same name and body, five cases. One `h1`, and `data-screen` equals the screen id. |
| 6 to 10 | `10.11 document title of %s contains the screen name` | Same name and body, five cases. `document.title` contains the new Tab name. |
| 11 | `10.11 the document title follows a route change` | Same name. Renders `hunt`, expects the title to contain "History", re-renders `verdict`, expects "Verdict" and `not.toContain("History")`. |
| 12 | `10.11 names cover exactly the five screens` | Same name. The sorted values of `SCREEN_NAMES` equal `["Autopsy", "History", "Landing", "Plain view", "Verdict"]`. |
| 13 to 17 | `9.1 %s shows a visible link to the Plain_View` | Same name and body, five cases. |
| 18 | `9.1 the Plain_View links to the Verdict_Screen only when a Run is open` | Same name and body. |

The successor adds one test that is not a mapped one, to meet Requirement 46, criterion 5: `44.2 the document title of each screen is exactly "<Tab name> - Trick or Test"`, an `it.each` over the five exact strings of the table above with `toBe`. A second added test, `44.3 a route change leaves no part of the earlier title`, renders `specimen` then `plain` and expects `toBe("Plain view - Trick or Test")`. These two are new behaviour and sit in the same file after the 18.

**How the successor reads today's bar.** The retired file already renders `ScreenFrame` inside `RunProvider`, so it meets the bar of group 3 as it is. With no Run the bar holds one link, and `getByRole("link", { name: "Plain view" })` finds exactly one on every screen (the mark link on the four non-Landing screens is named "Trick or Test"). In the Run-open test, `queryByRole("link", { name: "Verdict" })` is `null` before the click, and after it the link "Verdict" has `href` `#/verdict`; the new links "History" and "Plain view" do not match that name, so the lookup stays unique. The test keeps `toBe` on the href and `toBeNull`, with no matcher loosened.

### `test/screens/Hunt.test.tsx` (12 tests) to `test/screens/Hunt.entries.test.tsx`

The successor copies the fixtures and the `setup` helper of the retired file unchanged, so it renders `Hunt` as the retired tests do. The History group's markup (Requirement 31) is already what `Hunt` draws, and the sealed `Hunt.history-route.test.tsx` does not overlap with these names.

| # | Retired test | Successor test |
| --- | --- | --- |
| 1 | `8.1 shows one entry per record, oldest first, equal times in file order` | Same name and body. |
| 2 | `8.2 shows the run time, git commit, killed creatures and survivor count` | Same name and body. |
| 3 | `8.3 the survivor count of each entry is statusCounts.Survived of its record` | Same name and body. |
| 4 | `8.12 a survivor count that differs from the mutants list still follows statusCounts` | Same name and body. |
| 5 | `8.4 activating a creature opens the Specimen route` | `8.4 activating a creature opens the Autopsy route`. The route kind is still `specimen`, so the assertion on the address is unchanged. Only the words of the name change (Requirement 46, criterion 9 allows the old word in no new test). |
| 6 | `8.5 an id missing from the run is plain text and not a link` | Same name and body. |
| 7 | `8.8 a run loaded without a History_File shows the no history message and no entries` | Same name and body. |
| 8 | `8.10 an explicit empty history list shows the no history message and no entries` | Same name and body. |
| 9 | `8.8 with no run loaded shows no entries` | Same name and body. |
| 10 | `8.9 the timeline is an ordered list and nothing in the screen has an animation class` | Same name and body. |
| 11 | `8.11 the number of entries equals the number of records` | Same name and body. |
| 12 | `10.11 has exactly one h1 and sets the document title` | Same name. One `h1`, `data-screen` is `hunt`, and `document.title` `toBe("History - Trick or Test")`. |

**How the successor reads today's bar.** `Hunt` renders inside `ScreenFrame`, so the bar is the one of group 3. The retired tests query by class (`ol.hunt__timeline > li`, `.hunt__survivors-count`, `a.creature-link`) or by the first `a` whose `href` starts with `#/mutant/`. The bar links are `#/`, `#/verdict`, `#/hunt` and `#/plain`, none of which starts with `#/mutant/`, so the lookup of test 5 still finds the first newly caught creature. The text queries of tests 7 to 9 read the message "no history was loaded"; the new headline of Requirement 30 does not hold that lower-case text, so they find one element each.

### `test/ui/cross-cutting.test.tsx` (14 tests) to `test/ui/cross-cutting.screens.test.tsx`

The successor copies the whole fixture block of the retired file (the walk and text-file helpers, `stubFetch`, `goto`, `openRun`, `eachScreen`, `beforeEach` and `afterEach`). The only edit of that block is the `SCREENS` list: `{ id: "specimen", name: "Autopsy", hash: "#/mutant/m1" }` and `{ id: "hunt", name: "History", hash: "#/hunt" }`. The helpers MAY move to one new file `test/ui/cross-cutting-helpers.ts` that both new files import, as Requirement 46, criterion 9 allows; the design keeps them inline in the successor so that each file reads alone.

| # | Retired test | Successor test |
| --- | --- | --- |
| 1 | `10.6 every interactive element of every screen is reachable by Tab` | Same name and body, over the five screens. |
| 2 | `10.6 the Landing screen has a Tab-reachable control that stands in for the hidden file input` | Same name and body. |
| 3 | `10.11 every screen has exactly one h1 and a title that contains the screen name` | Same name and body. The title contains "Autopsy" on the Autopsy_Screen and "History" on the History_Screen. |
| 4 | `10.5 each state has its own text label and its own shape` | Same name and body. |
| 5 | `10.5 every creature link on every screen carries a shape and a text label` | Same name and body. |
| 6 | `10.10 no user-facing sentence has more than 20 words and no exclamation mark appears` | Same name and body. |
| 7 | `10.4 no font-size under 14px in the styles, the markup or the drawn creatures` | Same name and body. |
| 8 | `11.9 opening a run and visiting every screen writes no storage and no cookie` | Same name and body. |
| 9 | `11.9 the source never refers to storage, cookies or IndexedDB` | Same name and body. |
| 10 | `12.11 every fetch goes to the page's own origin` | Same name and body. |
| 11 | `12.11 src and index.html hold no http(s) URL to a third party` | Same name and body. |
| 12 | `12.13 neither the source nor the tests refer to the design scratch folder` | Same name and body. The needle is still built from parts, so neither the new file nor this spec contains the string it forbids. |
| 13 | `10.9 no screen renders an img element or an emoji` | Same name and body. |
| 14 | `3.6 the Landing source contains no hard-coded count` | Same name and body. |

**How the successor reads today's bar without weakening a check.** The retired file already drives the real `App` with the demo run open (`openRun` waits for `#/verdict`), so on every screen the bar holds the three links of Requirement 13 and, on the four non-Landing screens, the mark as a link. The checks that depend on the bar stay as strong as they were:

- Test 1 queries `a[href], button, input, select, textarea, summary, [tabindex]` over the whole container, so the mark link, the three nav links, the `summary` elements of the Verdict groups, the Autopsy breadcrumb and the History Long-list `details` are all in scope. Its filter and its expectation (`toEqual([])` over elements with `tabIndex < 0` or `disabled`) do not change.
- Tests 3 and 5 count one `h1` and read `data-screen`; the eyebrow breadcrumb of the Autopsy and the headline of each screen add no second `h1`.
- Test 6 joins the text of the nearest block element. The bar text is short links, so it adds no sentence over 20 words.
- Tests 7, 13 and 14 read the style sheets, all markup and the source. The group adds no style rule, so they read the same files they read before, plus the two new test files and the helpers, which hold no `<img>`, no emoji and no `http` literal.
- Test 12 reads every test file; the new files hold the needle only in parts.
- Test 11 reads `src` and `index.html` for a third-party URL; the group adds none.

The test of the retired file that sets the Tab names only in its `SCREENS` list (3) needs nothing else. The 44 mapped tests together keep every rule: Tab reachability, the one `h1`, the shape and label of each state, the 20 words, the font sizes, no storage and no cookie, the own-origin fetches, no third-party address, no `<img>`, no emoji, no hard-coded count on the Landing, and the scratch folder.

## The browser test of the document title (Requirement 47)

One new file, `apps/viewer/e2e/tab-titles.e2e.ts`, in the Browser_Suite, run with `npm run test:browser -w trick-or-test-viewer -- tab-titles.e2e.ts` and never part of `npm run check`. It uses the helpers of the other Verdict and Autopsy browser files (`installOriginGuard`, `VIEWPORTS` at 1280 by 800, and the committed `NAMED_MUTANT_ID` for the id of the Autopsy route, whose Mutant is in the `after` demo run) and imports no committed test file.

```ts
// Pure helper in the same file, so that the self-check can call it.
export const titleMismatch = (actual: string, expected: string): string | undefined =>
  actual === expected ? undefined : `expected "${expected}" but read "${actual}"`;

const ROUTES = [
  { hash: "#/", screen: "landing", title: "Landing - Trick or Test" },
  { hash: "#/verdict", screen: "verdict", title: "Verdict - Trick or Test" },
  { hash: "#/mutant/<NAMED_MUTANT_ID>", screen: "specimen", title: "Autopsy - Trick or Test" },
  { hash: "#/hunt", screen: "hunt", title: "History - Trick or Test" },
  { hash: "#/plain", screen: "plain", title: "Plain view - Trick or Test" },
];
```

| Test | Reads |
| --- | --- |
| `47.1 the five routes of the after run draw their screen` | Opens `#/demo/after`, waits for `#/verdict`, then visits each route of `ROUTES` and waits for `h1.page__title` to be visible. |
| `47.2 document.title and data-screen of each route are those of the table` | After each route, `document.title` equals `title` through `titleMismatch` (result `undefined`) and `.page` carries `data-screen` equal to `screen`. |
| `47.3 #/history has the title of #/hunt` | Opens `#/history`, reads the title, and expects it to equal the title read for `#/hunt` and to equal "History - Trick or Test". |
| `47.4 the h1 of the Autopsy and the History is the headline and not the tab name` | Reads the `<h1>` text of `#/mutant/<id>` and of `#/hunt`. It expects the first to start with "Promise " or "Line " and the second to match "N runs." or "No history was loaded.", and neither to equal "Autopsy" or "History". |
| `47.5 the title check reports a one-character difference` | Calls `titleMismatch("Autopsy - Trick or Tes", "Autopsy - Trick or Test")` and expects a string, and `titleMismatch` of two equal strings to be `undefined`. This is the self-check that proves the test can fail. |

The test names each start with the criterion it guards. It writes nothing outside the page and touches no committed file. The `47.4` test reads the real headline text from the page; it does not copy the headline function.

## Correctness Properties

Property-based testing does not apply to this group. The change is one constant table of five strings and one template that already exists. There is no input space to generate, so a "for all" statement would reduce to the five examples, and Requirement 13 already tests its own ten bar combinations exhaustively by examples for the same reason. The table and the derivation are checked by examples:

- the exact five titles (`44.2` in `ScreenFrame.tab-names.test.tsx`) and the exact set of five names (`10.11 names cover exactly the five screens`);
- the change after a route change (`10.11 the document title follows a route change`, `44.3`);
- the real built site (`tab-titles.e2e.ts`).

## Error handling (Group 8)

There is no new runtime path. A screen id has one entry in `SCREEN_NAMES` because of its type, so the lookup cannot return `undefined`. A route that is not known goes to the Landing_Screen as before, with the title "Landing - Trick or Test".

## Testing strategy (Group 8)

Tests are written first in new files, one criterion for each name, and never in a committed file. Property tests do not apply (see above).

| File (all new) | Guards |
| --- | --- |
| `test/app/ScreenFrame.tab-names.test.tsx` | The 18 mapped tests (Requirement 46, criteria 4 and 5), plus `44.2` and `44.3` |
| `test/screens/Hunt.entries.test.tsx` | The 12 mapped tests (Requirement 46, criteria 4 and 6) |
| `test/ui/cross-cutting.screens.test.tsx` | The 14 mapped tests (Requirement 46, criteria 4, 7, 8 and 9) |
| `e2e/tab-titles.e2e.ts` | Requirement 47 |

## Conflicts with committed tests and how the design meets them

Each edit was checked against the committed tests that read `SCREEN_NAMES`, `document.title` or the old words. A search of `apps/viewer/test`, `e2e` and `src` for `SCREEN_NAMES`, `document.title`, "Specimen - " and "Hunt - " found these readers:

1. **`ScreenFrame.test.tsx`, `Hunt.test.tsx`, `cross-cutting.test.tsx`.** They pin the old names. They are the three retired files, deleted in task 45.1.
2. **`ScreenFrame.design.test.tsx` (sealed).** It reads `Object.keys(SCREEN_NAMES)` against `data-screen` and `expect(document.title).toContain(SCREEN_NAMES[screenId])`, with no literal old name. Both hold after the change. No conflict.
3. **`ScreenFrame.bar.test.tsx` (sealed).** It only resets `document.title`. No conflict.
4. **`Hunt.history-route.test.tsx` (sealed).** It compares the title of `#/history` with the title of `#/hunt` read from the page (`huntTitle`) and expects it not to be empty. Both become "History - Trick or Test". No conflict.
5. **The title tests of `screenTitle` (`Specimen.title.test.ts`, `Hunt.title.test.ts` and the others).** They test `screenTitle` and not `SCREEN_NAMES`. `screenTitle` is not edited. No conflict.
6. **The Browser_Suite.** No committed browser file reads `document.title`. No conflict.
7. **`src`.** Only `ScreenFrame.tsx` reads `SCREEN_NAMES`.

No committed test other than the three retired files blocks a criterion. One ambiguity is settled by the design: test 5 of `Hunt.test.tsx` has the word "Specimen" in its name as the route name, not as a Tab name. Requirement 46, criterion 9 forbids the old word in a new test except to check that a title does not hold it, so the successor renames it "Autopsy route" and keeps the assertion on the address. The owner may prefer to keep the old name; the design reports it here and does not decide for the owner.

## Pull-request grouping: Group 8

One pull request, 5 work tasks (45.1 to 45.5) and a separate checkpoint, top-level task 46, after the last task of group 7. The shared rules of task 15.1 and the rules of the later groups apply (tests first in new files, appending to no committed test file, the browser command, one command per validation line, the commit chain).

1. 45.1 The deletion of the three files, and nothing else. The commit body names each file, its number of tests and its criteria (Requirement 46, criterion 2). `npm run check` passes with it.
2. 45.2 The change of `SCREEN_NAMES` and the successor `ScreenFrame.tab-names.test.tsx`. The successor is written first and fails on the old names, then the table changes.
3. 45.3 The successor `Hunt.entries.test.tsx`.
4. 45.4 The successor `cross-cutting.screens.test.tsx`.
5. 45.5 The browser test `tab-titles.e2e.ts`.
6. 46 A checkpoint with no commit, a top-level task of its own and not part of 45.5.

A task that needs more than six source files is split. Files outside `apps/viewer` and `.kiro/specs/bestiary-story` are not changed, and no task of this group touches `bestiary.md`.
# Group 9: the link "This page's spec" (Requirements 48 and 49)
This part of the design covers the ninth message. Groups 1 to 8 above do not change, except where this group supersedes a sentence, which is named under "What group 9 supersedes". Behaviour and exact values are in `requirements.md` (Requirements 48 and 49). This part records the change of one value, the retirement map and the audit against committed tests.
## Group 9 overview
Decisions:
1. **One value changes.** In `apps/viewer/data/story.json`, the `path` of the Link_Entry "This page's spec" in "Built inside Kiro." becomes `.kiro/specs/bestiary-story/tasks.md`. Its `text` and its `description` stay. No other line of the file changes.
2. **No source code changes.** The Landing_Screen builds each address from the Story_File (Requirement 7, criterion 5), so the new address follows from the new path. The type of the entry, `src/loader/story.ts` and every component stay as they are.
3. **The target exists.** `.kiro/specs/bestiary-story/tasks.md` is in the working tree, so the existence check of Requirement 7, criterion 9 holds. The entry carries no line, so no Line_Text applies.
4. **One test retires and is written again, one for one.** Its rules do not weaken (Requirement 49).
5. **No new dependency, token, style or `style` attribute.** The group touches `apps/viewer` and `.kiro/specs/bestiary-story` only.
## What group 9 supersedes
This sentence of the earlier groups stays in place and is overridden for the target of "This page's spec" alone, as Requirement 48, criterion 7 states:
- Requirement 7, criterion 9 and the task 4.1 sentence that copies it: the five targets with no line list `.kiro/specs/bestiary-viewer/tasks.md`. The target reads `.kiro/specs/bestiary-story/tasks.md` from this group on. The criterion carries the mark "Edited by the ninth message".
## Retirement map (Requirement 49)
The file `test/loader/story-links.test.ts` deletes in task 47, which does nothing else. Its 5 tests map as follows, one line each. The successor `test/loader/story-links.spec-link.test.ts` keeps the fixtures of the retired file unchanged (`viewerRoot`, `repoRoot`, `file`, `entries`, `linksOf`, `fileLinks`, `lineLinks`, `linesOf`) and the criterion prefix and the whole name of each test. The only change allowed is the one path in the list of the five targets.
| # | Retired test | Successor test |
| --- | --- | --- |
| 1 | `7.9 every path of a Link_Entry exists` | Same name and body. |
| 2 | `7.9 every file holds at least the line its Link_Entry names` | Same name and body. |
| 3 | `7.9 every line text equals that line with the spaces at both ends removed` | Same name and body. |
| 4 | `7.9 the committed targets are those of criterion 7.9, including line 194 for validation.test.ts and the commit 51dfc4dbdaa604a607a1530bcfb582e00bd6eccf` | Same name and body. In the `toEqual` list of the five targets, the third path reads `.kiro/specs/bestiary-story/tasks.md`. Every other assertion of the test, the `sourceLink` and `testLink` with their lines and texts and the two commit links included, is unchanged. |
| 5 | `7.9 the Repository_Address and the Repository_Branch are the committed values` | Same name and body. |
The successor holds no test that is not a mapped one. Test 4 already fails on the old path once the list changes, which is the proof that the successor can fail (Requirement 49, criterion 6). The old path is written in no assertion of the successor.
**Order inside task 48.** The successor is created first and run: tests 1 to 3 and 5 pass and test 4 fails, on the third path of the list. Then `story.json` changes and the file runs again: all 5 pass. The two files go in one commit.
**Line links stay true.** Tests 2 and 3 read the two entries with a line (`arbitraries.ts` line 37 and `validation.test.ts` line 194) against the working tree. `validation.test.ts` line 194 is `{ kind: 'fixed', amountCents: -100, minSubtotalCents: 0 },`, and the group touches neither file.
## Correctness Properties
Property-based testing does not apply to this group. The change is one string in a data file, with no input space to generate. The value is checked by the successor's list of five targets, by example.
## Error handling (Group 9)
There is no new runtime path. The Landing_Screen builds the address as before. If the path did not exist, test 1 of the successor would fail.
## Testing strategy (Group 9)
Tests are written first in a new file, one criterion for each name, and never in a committed file.
| File (new) | Guards |
| --- | --- |
| `test/loader/story-links.spec-link.test.ts` | The 5 mapped tests (Requirement 49, criteria 4 to 6), with Requirement 48, criteria 1 and 3 through test 4 and test 1 |
## Conflicts with committed tests and how the design meets them
A search of `apps/viewer/test`, `e2e` and `src` for `bestiary-viewer/tasks.md` and for "This page's spec" found one reader:
1. **`story-links.test.ts`.** It pins the old path in its list of five targets. It is the retired file, deleted in task 47.
`story.test.ts` (Requirement 7, criterion 8) reads the limits of the Story_File, not the targets, and is not touched. `apps/viewer/dist/` holds a built copy of the old path. It is generated and is not edited. No committed test other than the retired file blocks a criterion.
## Pull-request grouping: Group 9
One pull request, 2 work tasks (47 and 48) and a separate checkpoint, task 49, after the last task of group 8. The shared rules of task 15.1 and the rules of the later groups apply (tests first in new files, appending to no committed test file, one command per validation line, the commit chain).
1. 47 The deletion of `story-links.test.ts`, and nothing else. The commit body names the file, its 5 tests and criterion 7.9 (Requirement 49, criterion 2). `npm run check` passes with it.
2. 48 The successor `story-links.spec-link.test.ts` and the change of `story.json`. The successor is written first and fails on the old path, then the file changes.
3. 49 A checkpoint with no commit, a top-level task of its own.
Files outside `apps/viewer` and `.kiro/specs/bestiary-story` are not changed, and no task of this group touches `bestiary.md`.

# Group 10: motion (Requirements 50 to 55)

This part of the design covers the tenth message. Groups 1 to 9 above do not change, except where this group supersedes a sentence, which is named under "What group 10 supersedes". Behaviour, exact values and limits are in `requirements.md` (Requirements 50 to 55). This part records the decisions the requirements left open (the easings, the module split, the keyframes), the retirement map, the audit against committed tests and the points where a requirement needs a remark.

## Group 10 overview

Decisions:

1. **Tokens in one new style sheet.** All motion values are custom properties on `:root` in `apps/viewer/src/styles/motion.css`, not in `tokens.css`, because `tokens.test.ts` and `tokens.design.test.ts` read `tokens.css` only and the group adds no token to it (Requirement 50, criterion 1). `frame-rules.test.ts` merges the `:root` properties of all sheets, so the extra ones are harmless. No rule added by the group writes a duration or an easing as a literal.
2. **The screen change is a pure decision plus one adapter.** The decision lives in two new files with no React: `src/app/screen-of-route.ts` and `src/app/screen-transition.ts`. Only `run-context.tsx` (a `.tsx`, so it may import React and `react-dom`, Requirement 12, criterion 8) wires them to the hash.
3. **The screen change lives on the pseudo-elements of the root transition.** The old snapshot fades out, and the new one fades in and rises by `--motion-screen-rise`. No element gets a `view-transition-name`, an animation or a transition (Requirement 50, criterion 3).
4. **The Appearance is a class and a keyframe on the Drawing, once per Visit.** The once-flag is one module variable in memory, read and written through two small functions.
5. **The Step motion keeps two drawings for 540 ms.** The plate holds the Outgoing and the Incoming drawing in one grid cell, the Outgoing one marked `aria-hidden="true"`, and a timer removes it. A pure function `plateChange` says which of the two forward events a pair of Steps is.
6. **No drawing file changes.** `drawLayers` and every file under `src/bestiary/` stay as they are (sealed group 7 tests). `Creature` gains one optional prop that adds one class. With no prop its output is byte-identical to today, so every other screen is unchanged.
7. **The base rule stays.** `.replay * { transition: none; animation: none }` stays as the base. The motion rules sit under `.replay` with a higher specificity, so they win only for the Drawings of the plate. The reduced-motion block keeps forcing none.
8. **Environment is read, not guessed.** The Step motion reads its duration from the style sheet through a small adapter. Where there is no style sheet (jsdom) or reduced motion is active, the duration is 0 and the change is at once, with no branch on the environment in the component.
9. **No new dependency, no colour, no inline `style`, no steering change.** The group touches `apps/viewer` and `.kiro/specs/bestiary-story` only. It writes no browser storage and no cookie (Requirement 10, criterion 8).

## The Motion tokens

All in `apps/viewer/src/styles/motion.css`, in one `:root` block, added above the existing rules of the file. The existing erase rule (`.creature--erasing`, `ERASE_MS` of 600) is not touched.

| Token | Value | Used by |
| --- | --- | --- |
| `--motion-screen` | `560ms` | the root view-transition group, and the `screen-out` and `screen-in` keyframes of the old and new snapshots |
| `--motion-screen-rise` | `8px` | the start offset of `screen-in`, the new snapshot of a screen change |
| `--motion-appear` | `400ms` | `creature-appear` keyframe of the Landing Drawing |
| `--motion-step` | `540ms` | the four Step keyframes (wake out and in, decay out and in), and `readMotionMs` |
| `--motion-rise` | `6px` | the start offset of `creature-appear` and the lift of the lids in `wake-out` |
| `--motion-ease-out` | `cubic-bezier(0.2, 0, 0, 1)` | screen change, fade out, fade in and rise; Appearance fade and rise; wake, the ember eyes appearing |
| `--motion-ease-in-out` | `cubic-bezier(0.4, 0, 0.2, 1)` | wake, lids lifting and fading; decay, eyes going out and the body fading |

What each move does going back:

| Move | Forward | Going back |
| --- | --- | --- |
| Screen change | 560 ms, `--motion-ease-out`, the new screen rises by 8px | The same move, the same duration. It depends on no direction, so a back button and a forward link look alike. |
| Appearance | Once, on the first draw of a Visit | It never repeats, on any change of Step, any return to the Landing or any other route. A reload starts a new Visit. |
| Wake (Broken to Unnoticed) | 540 ms | Unnoticed to Broken is instant, one svg at once (Requirement 52, criterion 4). |
| Decay (Unnoticed to Caught) | 540 ms | Caught to Unnoticed is instant. Broken to Caught, and Caught to Broken, are also instant. |
| Reduced motion | None of them. The route and the Step change at once and the creature is drawn in its final state. | The same. |

Why instant for the backward change: "Replay from step 1" resets the Replay, so the motion tells the two forward events and nothing else. A reversed wake would show a creature falling asleep, which the story never says. This is the choice the request asked the design to state, and it matches Requirement 52, criterion 4.

## The change between screens

**`src/app/screen-of-route.ts`** (pure, no React):

```ts
// Maps a route to the Screen group it belongs to. The demo address draws the Landing.
export const screenOfRoute = (route: Route): ScreenId => { /* landing and demo -> "landing"; specimen -> "specimen"; verdict, hunt, plain -> themselves */ };
```

`#/hunt` and `#/history` are both `{ kind: "hunt" }` (Requirement 30, criterion 1), so a change between them is a change inside one Screen group. Another Autopsy id is `specimen` to `specimen`, the same group.

**`src/app/screen-transition.ts`** (pure, no React). The input is a record and the document is passed in, so the unit tests give it a stub:

```ts
export type StartScreenTransitionInput = {
  from: ScreenId | undefined; // undefined on the first draw
  to: ScreenId;
  update: () => void;
  doc: { startViewTransition?: unknown };
  reduced: boolean;
};
// Calls update exactly once in every branch. Never throws.
export const startScreenTransition = (input: StartScreenTransitionInput): void => { /* see below */ };
```

| Case | What it does |
| --- | --- |
| `from` is undefined, or `from === to` | Calls `update()` at once. |
| `reduced` is true | Calls `update()` at once. |
| `doc.startViewTransition` is not a function | Calls `update()` at once. |
| Otherwise | Calls `doc.startViewTransition(update)`. Wraps the call in a `try`. If it throws before the callback has run, calls `update()` once. Attaches `.catch(() => undefined)` to `ready`, `finished` and `updateCallbackDone` of the returned object when they exist, so a skipped or aborted transition reports nothing to the console. |

If a transition settles without having run the callback (a skipped transition), `startScreenTransition` runs `update` from `finished` (or `updateCallbackDone`), still guarded by `ran`.

A local `let ran = false` guard wraps `update`, so a browser that runs the callback and then throws, or a stub that runs it twice, still gives exactly one run per call (Requirement 50, criterion 6 and 7).

**The wiring in `run-context.tsx`.** `useHashRoute` keeps its signature. It wraps `subscribeHash` in a `subscribe` function: the wrapper keeps the previous hash in a local variable, and on each hash change it computes `screenOfRoute(routeOfHash(previous))` and `screenOfRoute(routeOfHash(getHash()))`, then calls `startScreenTransition` with `update = () => flushSync(onChange)`, `doc = document`, and `reduced` read from `matchMedia("(prefers-reduced-motion: reduce)")`. Before it calls `startScreenTransition`, the wrapper sets `document.title` to `screenTitle(to)`, the same function `ScreenFrame` uses (`SCREEN_NAMES[screen]` followed by ` - Trick or Test`), so the title is right during the cross-fade (Requirement 50, criterion 10); `ScreenFrame` keeps its own effect, so the title is also right with no transition. `useHashRoute` guards the `matchMedia` call with `typeof window.matchMedia === "function"`, because jsdom has no `matchMedia`. The first draw is never a transition, because no hash change has happened. `onChange` reads the current hash when it runs, not the hash at the time of the click, so when several changes pile up the page ends in the state of the last route (Requirement 50, criterion 6). `subscribeHash`, `getHash` and `routeOfHash` are not edited, so the committed tests that import them keep passing. jsdom has no `startViewTransition`, so every unit test takes the direct path and sees the same synchronous update as before.

**Link origin (Requirement 50, criterion 11).** `startScreenTransition` takes one more input, `animate: boolean`, and calls `doc.startViewTransition` only when `animate` is true as well. The subscription in `run-context.tsx` adds a document-level `click` listener that records the `href` of the closest `a` (a `#/` hash route) when the event is not `defaultPrevented`, the button is the primary one and no modifier key is held, and drops the record when that `href` equals the current hash. On the next hash change `animate` is true only if the record equals the new hash; the record is then cleared, and the title is set before either path.

**The CSS, in `motion.css`:**

```css
@keyframes screen-out {
  from { opacity: 1; }
  to { opacity: 0; }
}

@keyframes screen-in {
  from { opacity: 0; transform: translateY(var(--motion-screen-rise)); }
  to { opacity: 1; transform: none; }
}

@media (prefers-reduced-motion: no-preference) {
  ::view-transition-group(root) {
    animation-duration: var(--motion-screen);
    animation-timing-function: var(--motion-ease-out);
  }

  ::view-transition-old(root) {
    animation: screen-out var(--motion-screen) var(--motion-ease-out) both;
    mix-blend-mode: plus-lighter;
  }

  ::view-transition-new(root) {
    animation: screen-in var(--motion-screen) var(--motion-ease-out) both;
    mix-blend-mode: plus-lighter;
  }
}
```

The two keyframes replace the cross-fade keyframes of the user agent for `root`, and the group writes no `view-transition-name`. Only the new snapshot moves, by `--motion-screen-rise` upwards. Both snapshots use the same easing, so their opacities add up to one at every frame, and both blend with `plus-lighter` as the user agent's own cross-fade does, so the page does not darken halfway. The 180 ms cross-fade of the first version was hard to see; the owner asked for a change a visitor notices. After watching it slowed down, the owner chose 560 ms over the 320 ms of the second version: since 50.12 a click during the change is no longer lost, so a longer change does not block the links. Inside the existing reduced-motion block the same three selectors get `animation: none !important` as a second guard. The sealed `motion.test.tsx`, criterion 10.7, reads that block with a greedy regex and still finds its declarations, so it keeps passing; the group names that test in its audit.

A note on pointer events: while the transition runs, Chromium hit-tests every point to the root element, so a click during the change used to be lost for a person (the owner met it by switching quickly between "before the hunt" and "after the hunt"). `pointer-events: none` on `::view-transition` does not help, because the captured elements are not painted and cannot be hit. Criterion 50.12 handles it in `subscribeWithTransition`:

- `startScreenTransition` takes an optional `onStart(transition)` and hands it the object `document.startViewTransition` returned, so the caller knows the running transition until its `finished` settles.
- A `pointerdown` listener in the capture phase, for the main button with no modifier, keeps the running transition as the held transition of that press and, once the transition's `ready` has settled (it animates), calls `skipTransition()` on it. While a change into a demo address still waits for its Run (50.13) it is not skipped, because skipping then would show the live page, which is still the Landing.
- The `click` listener first asks `linkHashOfClick` as before. When the click has no link and a press was held, the pure helper `followAfterChange` (in `screen-transition.ts`) waits for the held transition's `finished` (fulfilled or rejected), calls `document.elementFromPoint` at the click's point and, when the element is inside an `a` whose `href` is a hash route, calls `click()` on that link. The click then runs the usual path: 50.11 sees a link activation and the next change animates.

Playwright's own clicks still wait for the element to be actionable, so the sealed browser tests are unchanged; the new browser test presses with `page.mouse` at fixed points, as a person does.

A note on the demo addresses (50.13): `screenOfRoute` maps `#/demo/before` and `#/demo/after` to the Landing, which shows "Opening the demo run." until the Run loads and a script sets `#/verdict`. Before 50.13, the links "before the hunt" and "after the hunt" started the transition on the demo address, so the new snapshot showed the Landing for the time of the load (about 150 ms locally) under the fading Verdict, and then the Verdict of the other Run; from the Landing they started none. Now `subscribeWithTransition` treats a link activation to a demo address as a change into the Verdict:

- `to` is `"verdict"`, and `startScreenTransition` gets `waitFor`, a promise that the next hash change resolves right after its own update has run, or a timer of `DEMO_WAIT_MS` (1500 ms).
- `startScreenTransition` with `waitFor` passes the browser a callback that runs the update and returns `waitFor`, so the browser keeps the old frame until the Verdict is drawn, and it animates even when `from` and `to` are both the Verdict (the change of Run).
- The title is still set from the screen of the demo address at the moment of the change (50.10); `ScreenFrame` sets the Verdict's title when it draws.

## The Appearance of the creature

**`src/screens/landing/visit.ts`** (no React):

```ts
let drawn = false;
export const creatureDrawnThisVisit = (): boolean => drawn;
export const markCreatureDrawn = (): void => { drawn = true; };
```

The variable is memory only. Its comments and identifiers avoid the words that the sealed source scan of `cross-cutting.screens.test.tsx` (11.9) forbids, and `Landing.tsx` is not edited, so it still holds no numeric literal (sealed 3.6).

`CreaturePlate` holds `const [appear] = useState(() => !creatureDrawnThisVisit())` and `useEffect(() => { if (drawsCreature) markCreatureDrawn(); }, [])`. The lazy initialiser reads the flag at the first render only, so React StrictMode's second render still sees "not drawn yet" in dev, and a re-render never starts the Appearance again. When the plate draws no creature, the flag stays false and no class is added (Requirement 51, criterion 3). A Step change keeps the same `CreaturePlate` mounted, so `appear` is fixed for the plate's life; a return to the Landing mounts a new `CreaturePlate`, reads the flag as true and runs no Appearance. A reload resets the module.

`CreaturePlate` passes `motion="appear"` to `Creature` when `appear` is true and the plate shows its first Step. `Creature` gets one optional prop:

```ts
motion?: "appear" | "wake-in" | "wake-out" | "decay-in" | "decay-out"
```

It adds one class, `creature--appear`, `creature--wake-in`, and so on. No class name contains "anim" or "transition" (Requirement 53, criterion 4). The class is added whether or not motion is reduced, and the reduced-motion block neutralises it, so the markup of the Replay is the same under both settings (Requirement 2, criterion 9; the successor test of "2.9" checks this).

Keyframe, in `motion.css`, applied to `.replay .creature--appear svg` only:

```css
@keyframes creature-appear {
  from { opacity: 0; transform: translateY(var(--motion-rise)); }
  to { opacity: 1; transform: none; }
}
.replay .creature--appear svg {
  animation: creature-appear var(--motion-appear) var(--motion-ease-out) 1 both;
}
```

The animation changes opacity and the position of the Drawing and leaves the outer frame, the inner frame, the caption and the width and height of the svg alone (Requirement 51, criterion 4). `transform` on the root svg does not alter layout. If the visitor changes the Step during the 400 ms, the incoming creature is a new element without the class, and the Appearance ends at once; the final opacity and position are those of the Drawing before the group.

## The change between Steps

**`src/screens/landing/plate-change.ts`** (pure, no React):

```ts
export const plateChange = (from: Step, to: Step): "wake" | "decay" | "none" => { /* wake: broken -> unnoticed; decay: unnoticed -> caught; none otherwise, equal pairs included */ };
```

**`src/app/motion-tokens.ts`** (no React): `readMotionMs(name, doc)` reads `getComputedStyle(doc.documentElement).getPropertyValue(name)`, trims it, parses a value ending in `ms` or in `s`, and returns 0 for an empty string, a value it cannot parse, a negative value, or when `matchMedia("(prefers-reduced-motion: reduce)")` matches. In jsdom no style sheet is loaded, so it returns 0 and the change is at once.

**In `CreaturePlate`.** The plate keeps the Creature of the shown Step with `key={step}`, so a Step change remounts the Incoming drawing (the sealed rule "switching Step remounts the creature" stays true). When `plateChange(previous, step)` is not `"none"` and `readMotionMs("--motion-step", document)` is above 0, the plate also renders the Outgoing Creature of the previous Step as a sibling, with `aria-hidden="true"` and the `*-out` class, and gives the Incoming one the `*-in` class. A timer of exactly that duration removes the Outgoing drawing. A new Step change clears the timer and drops the Outgoing drawing at once, then follows the same rules for the new pair (Requirement 52, criterion 8). The unmount clears the timer. A change that is `"none"` keeps no Outgoing drawing, so there is one `svg` at once (Requirement 52, criterion 4).

**The grid.** `.replay__plate-inner` gets `display: grid`, and both `.creature` children get `grid-area: 1 / 1`, so the outer frame has the size of one drawing and does not grow while two are present. Both drawings carry the same box rules (`.replay__plate-inner .creature`), so the inner frame does not change either. The browser test measures the plate box at every frame.

**What the drawings hold (verified by reading the drawing files, which this group does not change):**

- The lids are `path[data-kind="eye"]` of the closed-eye survivor drawing (Broken).
- The lit eyes are the `circle` elements of the open-eye survivor drawing (Unnoticed): the ring, the halo and the pupil that carries `data-kind="eye"`.
- The body of Broken and Unnoticed is the same drawing, so the Incoming drawing lies exactly over the Outgoing one.
- The skeleton (Caught) has no eyes.

A precondition test guards the second line: in every survivor drawing of the seven Species at the three Levels, every `circle` is an eye part. If that is false, the task stops and reports (see "Conflicts"). That is what lets `decay-out` fade "the eyes" with the selector `circle`.

**The keyframes**, all with `animation-duration: var(--motion-step)`, `animation-fill-mode: both`, iteration count 1, under `.replay`:

| Class | Applies to | What it does | Easing |
| --- | --- | --- | --- |
| `creature--wake-out` | `path[data-kind="eye"]` of the Outgoing (closed) drawing | From 0 to 40 percent: opacity to 0 and `translateY(calc(var(--motion-rise) * -1))`. Then it stays at that end state. | `--motion-ease-in-out` |
| `creature--wake-in` | the Incoming svg | Opacity 0 until 30 percent, then to 1 at 100 percent. It lies over the identical body, so the body does not change; only the ember eyes become visible. | `--motion-ease-out` |
| `creature--decay-out` | `circle` elements of the Outgoing living drawing, then its svg | Eyes: opacity to 0 over 0 to 35 percent. The svg: opacity to 0 at 100 percent, from 35 percent. | `--motion-ease-in-out` |
| `creature--decay-in` | the Incoming skeleton svg | Opacity 0 until 35 percent, then to 1 at 100 percent. | `--motion-ease-in-out` |

Opacity and the lid translate are the only things that change. The svg is never scaled and never moved (Requirement 52, criterion 3). The text, the heading, the marks, the buttons, the live region, `aria-pressed` and the focus change at once, because the motion is on the plate only.

**What stays.** `.creature--erasing`, `ERASE_MS` and `motion.test.tsx` stay as they are; a Step change remounts the Incoming creature without starting the erase animation (Requirement 52, criterion 10). The longest duration, 540 ms, is under the 600 ms limit of the steering file `bestiary.md`, which this group does not touch.

## What group 10 supersedes

These sentences of the earlier groups stay in place and are overridden for the motion of Requirements 50 to 52 alone, as Requirement 53, criterion 7 states. The words are marked "Edited by the tenth message" in `requirements.md`:

- Requirement 2, criterion 8, and Requirement 12, criterion 36: the Landing declares no animation and no transition. The Drawings of the plate may now animate, as Requirements 51 and 52 say. Every other element of the Replay still declares none.
- Requirement 12, criterion 38, the words "no animation or transition", and the sentence "It adds no text, no colour token and no animation" in the introduction of Requirement 12. The group still adds no text and no colour token.
- Group 2 and the Landing design lines that say "switching Step starts no animation". They now read: switching Step starts the Step motion of Requirement 52 only for the two forward changes, and none for a remount, a backward change or reduced motion.
- The rule of the Replay that sets transition none and animation none on every element stays for every element except the Drawings of the plate (Requirement 53, criterion 5).

## Retirement map (Requirement 54)

The three files delete in task 50, which does nothing else. The commit body names each file, its number of tests and its criteria: 2.8, 10.5, 10.7 and 2.9 for `Replay.design.test.tsx`; 3.1, 3.16 and 2.8 for `CreaturePlate.test.tsx`; 2.2 to 2.5, 2.6, 2.8 and 2.11 for `landing-steps.e2e.ts`. Each successor keeps the fixtures of its retired file, the criterion prefix and the name of each test, one for one. No assertion is removed, loosened or made conditional beyond what motion changes.

### `test/screens/landing/Replay.design.test.tsx` (4 tests) to `test/screens/landing/Replay.design.motion.test.tsx`

| # | Retired test | Successor test |
| --- | --- | --- |
| 1 | `2.8 a rule scopes transition none and animation none to every element of the Replay` | Same name. Keeps the check of the base rule `.replay *`; adds that every motion rule of `motion.css` that names a Replay element sits under `.replay`. The rule is no longer the whole story. |
| 2 | `10.5 no inline style attribute on any Step` | Same name and body: clicks the three toggles and finds no `style` attribute. Also reads the plate while a change runs, so the Outgoing drawing has none either. |
| 3 | `10.7 the Replay CSS adds no colour literal` | Same name and body, over the style sheets of the Replay and `motion.css`. |
| 4 | `2.9 reduced motion shows the same Replay` | Same name. The innerHTML of the two renders is equal and the four buttons are present. Each render runs in a fresh module through `vi.resetModules`, so the once-per-Visit flag does not make the two renders differ. |

### `test/screens/landing/CreaturePlate.test.tsx` (5 tests) to `test/screens/landing/CreaturePlate.motion.test.tsx`

| # | Retired test | Successor test |
| --- | --- | --- |
| 1 | `3.1 one svg at the specimenPlate size on every Step` | Same name. Holds on a first render and after a change has ended; while a change runs there are two svg, which a new line states. |
| 2 | `3.1 Broken draws a survivor with closed eyes, Unnoticed draws a survivor with lit eyes, Caught draws the skeleton` | Same name and body, read on the Incoming drawing. |
| 3 | `3.1 width and height are equal on all three Steps and equal the specimenPlate size` | Same name and body. |
| 4 | `3.16 the caption under the plate is the same on all three Steps` | Same name and body. |
| 5 | `2.8 switching Step remounts the creature and starts no animation` | Same name for the id prefix; the rest changes. Remounts the Incoming creature, starts no erase animation and no `.creature--erasing`, and starts the Requirement 52 motion only for the two forward changes and for none of: backward change, jump, remount, reduced motion. |

### `e2e/landing-steps.e2e.ts` (1 test) to `e2e/landing-steps.motion.e2e.ts`

The retired file holds one test, `2.2 the three Steps are reachable by toggle and by the main button`, with the helpers `watchLiveRegion`, `liveChanges`, `motionOffenders`, `expectShown` and `walkSteps`. The successor copies the helpers and keeps every check one for one.

| # | Retired check | Successor check |
| --- | --- | --- |
| 1 | First render shows Unnoticed | Same. |
| 2 | The live region is silent on first render | Same. |
| 3 | Tab order of the Replay | Same. |
| 4 | The main button cycles the three Steps, with the focus kept | Same. |
| 5 | The toggle matrix, with the focus kept | Same. |
| 6 | A repeated click on the shown Step is silent | Same. |
| 7 | Enter and Space work on the toggles and the main button | Same. |
| 8 | The live region announces once for each change | Same. |
| 9 | `motionOffenders` is empty at every step | `motionOffenders` is read on the first render and after each change has ended, where it must be empty. While a change runs it must list the plate Drawings and nothing else (Requirement 54, criterion 6). |
| 10 | Both reduced-motion settings are walked | Same; under reduce `motionOffenders` is empty at every moment. |

The test keeps its name, `2.2 the three Steps are reachable by toggle and by the main button`, because the retired file has one test. The check numbers above are the design's own line labels for the checks inside it.

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system-essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

Two parts of the group are pure functions with a real input space: the choice of the Step motion and the screen-transition rule. They get property tests. The CSS, the view transition and the drawings run in a browser, and are checked by example (see the testing strategy).

### Property 47: The Step motion fires for the two forward changes only

*For any* pair of Steps (from, to) taken from the three Steps, `plateChange(from, to)` returns `"wake"` if and only if the pair is Broken to Unnoticed, `"decay"` if and only if the pair is Unnoticed to Caught, and `"none"` for the other seven pairs; and *for any* sequence of Steps, the number of `"wake"` and `"decay"` results over its consecutive pairs equals the number of consecutive pairs that are one of those two forward changes. And *for any* Step change on the plate, the number of `svg` in the plate once the change has ended is one.

**Validates: Requirements 52.1, 52.2, 52.4, 52.5, 52.11**

### Property 48: A screen change runs the page update exactly once

*For any* combination of a `from` screen (or none), a `to` screen, a document with or without `startViewTransition`, a `reduced` flag, an `animate` flag (the change came from a link activation), and a stub that runs the callback, skips it, or throws, `startScreenTransition` calls `update` exactly once and does not throw; it calls `doc.startViewTransition` if and only if `from` is defined and differs from `to`, the API is a function, `reduced` is false and `animate` is true. *For any* sequence of routes, the number of runs of `update` equals the number of route changes, and the last state is that of the last route. And *for any* generated route, `screenOfRoute(route)` equals the screen id of its route kind (landing and demo give `"landing"`, and every other kind gives its own screen).

**Validates: Requirements 50.2, 50.4, 50.5, 50.6, 50.7, 50.9, 50.11, 53.1**

## Error handling (Group 10)

- **No `startViewTransition`.** The route changes at once, as before the group (Requirement 50, criterion 4). jsdom takes this path.
- **`startViewTransition` throws.** The page update is run once and nothing reaches the console (Requirement 50, criterion 7).
- **A transition is skipped or aborted.** The page update has already run or runs once. The three promises of the transition (`ready`, `finished`, `updateCallbackDone`) have a no-op rejection handler, so an `AbortError` raises no unhandled rejection.
- **A route changes while a transition runs.** The browser skips the earlier one and runs the callback of each. Each callback reads the current hash, so the page ends in the state of the last route.
- **The duration is missing or unreadable.** `readMotionMs` returns 0, so the Step change is at once with one svg. The plate never keeps an Outgoing drawing without a timer.
- **A Step change while a motion runs.** The timer is cleared, the Outgoing drawing is dropped at once, and the new change follows its own rules. A timer never fires after unmount.
- **Reduced motion.** `readMotionMs` returns 0 and the CSS block forces none, so both layers agree. A change of the setting during a Visit applies from the next change.
- **The once-flag.** It lives in memory only, and a reload resets it. When no creature is drawn, it stays false.

## Testing strategy (Group 10)

Tests are written first in new files, one criterion for each name, and never in a committed file. Property tests live in `*.property.test.ts`, with the header `// Feature: bestiary-story, Property <n>: <title>`, and use the global seed and `numRuns` of the setup file. Example tests and property tests never share a file.

| File (all new) | Guards |
| --- | --- |
| `test/app/screen-of-route.test.ts` | 50.5 by example: every route kind, `#/hunt` and `#/history` the same screen |
| `test/app/screen-transition.test.ts` | 50.2, 50.4, 50.5, 50.7 by example: a stub that runs, skips, throws; no API; reduced |
| `test/app/screen-transition.property.test.ts` | Property 48 |
| `test/app/motion-tokens.test.ts` | 52.9: ms, s, empty, NaN, negative, reduced |
| `test/styles/motion-tokens.test.ts` | 50.1, 53.4: the six tokens and their values, no literal duration or easing in the added rules, no colour, no class matching `/anim|transition/i` |
| `test/screens/landing/plate-change.test.ts` | 52.1, 52.2, 52.4 by example: the nine pairs |
| `test/screens/landing/plate-change.property.test.ts` | Property 47 |
| `test/screens/landing/visit.test.ts` | 51.2, 51.3: flag false at start, true after mark; fresh module resets |
| `test/screens/landing/CreaturePlate.appear.test.tsx` | 51.1 to 51.5: the class on the first draw only, none on a remount, none when no creature, StrictMode double render |
| `test/screens/landing/CreaturePlate.step-motion.test.tsx` | 52.5, 52.8, 52.9: two svg and `aria-hidden` while the timer runs (fake timers and a stubbed duration), one after, none under zero duration, a second change drops the first |
| `test/bestiary/survivor-circles.test.ts` | The precondition of decision 5: every `circle` of every survivor drawing, seven Species at three Levels, is an eye part |
| `test/screens/landing/Replay.design.motion.test.tsx` | The 4 mapped tests of Requirement 54 |
| `test/screens/landing/CreaturePlate.motion.test.tsx` | The 5 mapped tests of Requirement 54 |
| `e2e/landing-steps.motion.e2e.ts` | The 1 mapped test of Requirement 54 |
| `e2e/motion-moves.e2e.ts` (and one helper file if needed) | Requirement 55 |

**Why the rest is not property-based.** The cross-fade, the keyframes, the grid and the reduced-motion block are CSS and browser behaviour. Their input is one stylesheet and one browser, with no space to generate over, so a "for all" statement would reduce to the examples. They are read in a real browser (Requirement 55), by example.

**The browser test, `e2e/motion-moves.e2e.ts`.** It runs at 1280x800 and 375x812, in the Browser_Suite and out of `npm run check`, and touches no committed file.

- **Init script.** Installed before load. It wraps `document.startViewTransition` to record each call, and inside `transition.ready.then` and `finished.then` it reads `document.getAnimations()` for the `::view-transition-*` pseudo-elements, with the duration taken from `getComputedTiming()` (180 expected). It also reads, at the same moments, the computed `transition-duration` and `animation-name` of the elements of the Verdict, Autopsy, History and Plain screens, and the plate box.
- **Cross-fade.** One recorded call for a change between screens; none for a change of Autopsy id, for `#/hunt` and `#/history`, or for the first draw.
- **Appearance.** A `CSSAnimation` named `creature-appear` of 400 ms, once. It is not found again after a Step change, nor after leaving the Landing and coming back. It runs again after a reload.
- **Wake and Decay.** Read in the same `page.evaluate` as the click: two `svg` in the plate, the Outgoing one `aria-hidden="true"`, a duration of 540 ms. After the change ends there is one `svg`, and its markup equals that of the same Step loaded under reduced motion.
- **Backward and jump.** Unnoticed to Broken, Caught to Unnoticed and Broken to Caught leave one `svg` at once.
- **Frames.** At each frame of the Appearance, the Wake and the Decay (sampled with `requestAnimationFrame`), the plate box and the width and height of each `svg` equal those before.
- **Reduced motion.** `prefers-reduced-motion: reduce` records no `startViewTransition` call, `getAnimations()` is empty, and the route and the Step change at once.
- **Self-check.** `motionMismatch(actual, expected)` returns a message for a difference of one unit (179 against 180, or 1 drawing against 2), and `undefined` for equal values. One test calls it with such pairs, so the file can fail.

## Conflicts with committed tests and how the design meets them

A search of `apps/viewer/test`, `e2e` and `src` for `transition`, `animation`, `getAnimations`, `creature--`, `.replay__plate`, `SCREEN_NAMES`, `startViewTransition` and the files that read `motion.css` found these readers. Each was read, not guessed.

1. **`motion.test.tsx` (sealed).** It reads the erase duration (600) and `ERASE_MS`, the greedy regex over the reduced-motion block (10.7), and that `motion.css` holds no gradient. The group adds no gradient, keeps the erase rule and adds declarations inside the block, so the regex still captures its declarations. Passes.
2. **`tokens.design.test.ts` and `tokens.test.ts` (sealed).** They read `tokens.css` only. The tokens stay in `motion.css`. Passes.
3. **`frame-rules.test.ts` (sealed).** It merges the `:root` custom properties of all sheets. Extra tokens are harmless. Passes.
4. **`class-rules.test.ts` (sealed).** Every class in a `className` needs a selector. The group adds each class and its selector together in one task. Passes.
5. **`no-inline-style.test.ts` and `no-raw-colour.test.ts` (sealed).** The group writes no `style` attribute and no colour in a motion rule. Passes.
6. **`prose-font-scope-specimen`, `-plain` and `-hunt` (sealed).** They read that no transition or animation is declared under those screens. The motion rules sit under `.replay` and on the root pseudo-elements. Passes.
7. **`Hunt.no-animation.test.tsx` (sealed).** It reads class names on the History screen. No new class appears there. Passes.
8. **`creature-sizes-landing.test.tsx` (sealed).** It expects one `.replay__plate svg` on the first render. The Outgoing drawing exists only after a forward change with a duration above 0, and jsdom has none. Passes.
9. **`story-prop.test.tsx` (sealed).** `Landing` still gets the Story. Not changed. Passes.
10. **`cross-cutting.screens.test.tsx` (sealed, from group 8).** 3.6 (no numeric literal in `Landing.tsx`) and 11.9 (no storage words in the source). The group does not edit `Landing.tsx`, and the new source files avoid those words. Passes.
11. **`run-context.test.tsx` and the `ScreenFrame` tests (sealed).** jsdom has no `startViewTransition`, so `useHashRoute` takes the direct path with a synchronous `flushSync`. `subscribeHash`, `getHash` and `routeOfHash` are not edited. Passes.
12. **`reduced-motion.e2e.ts` (sealed).** It reads `getAnimations()` under reduce only. Under reduce no motion runs. Passes.
13. **`bar-layout` (17.11), `verdict-pages` (18.30), `autopsy-pages` (27.13), `history-layout` (32.11), `plain-view-layout` (34.10) (sealed browser tests).** They read the computed values of elements, not pseudo-elements. No element gets a transition or an animation. Passes.
14. **`landing-creature-fit.e2e.ts` 41.6 (sealed).** It clicks a toggle and reads `.replay__plate-inner .creature svg` with `.first()`. During a change two svg of equal size exist, so width and height hold, and the frame box is compared across Steps and does not move. Passes.
15. **`landing-replay-layout` and `landing-finish` (sealed).** They read the plate box and the CSS of `.replay__plate-inner .creature`. Both drawings carry the same classes and the grid keeps the box. Passes.
16. **`landing-numbers.e2e.ts` (sealed).** It reads `innerText`. The Outgoing svg title is not visible text. Passes.

No committed test other than the three retired files blocks a point of Requirements 50 to 52. The three retired files are the only ones the owner approved.

**Residual risks named for the owner.**

- Sealed browser tests that click during the 560 ms screen change retry until it ends, because the overlay takes the pointer. A test with a click and a fixed short timeout could fail. For a person the click is no longer lost (50.12).
- For 400 ms after load, the svg of the Landing is at a lower opacity and offset by `--motion-rise`. The sealed fit tests read svg width and height only, which a transform does not change.
- If any test above fails in the task that runs the browser suite, the task stops, names that test and leaves the decision to the owner. It does not narrow a point without saying so (Requirement 53, criterion 6).

**Remarks on the requirements, where the design needs the owner to know.**

1. **Requirement 52, criterion 1 and 53, criterion 5.** The criteria say "the Drawings of the plate" are the elements the motion rules name. The Wake lifts the lids and the Decay fades the eyes, which are elements inside the Outgoing svg (`path[data-kind="eye"]` and `circle`). The design reads these as parts of the Drawing and names them in the rules. Criterion 53.5 is met in that reading; if the owner wants the exception stated per element, the words of the criterion would need to change.
2. **Requirement 52, criterion 1, "the body SHALL NOT change".** The Incoming svg fades in from 30 percent over the identical Outgoing body, so for a few frames the same body is drawn twice at partial opacity. Anti-aliased edges can look a little heavier. The design accepts this because it keeps `drawLayers` and every drawing file untouched (sealed group 7 tests). The browser test compares the final markup, not these frames.
3. **Requirement 52, criterion 2.** "The eyes go out" needs every `circle` of a living survivor to be an eye part. This is true in the files read, and the precondition test of the task checks it for the seven Species at the three Levels. If it is false, the task stops and reports.
4. **Requirement 52, criterion 1, "lift by at most `--motion-rise`".** `--motion-rise` is 6px, and a CSS `translateY` on an SVG child is in the user units of the drawing, which the viewBox scales. The lift is therefore at most 6 units on the page scale, not exactly 6 screen pixels. The words "at most" in the requirement cover this.
5. **Requirement 50, criterion 2 and 3, `view-transition-name`.** The design sets no name on any element and uses the root group only. The root snapshot includes the bar, so the new bar rises with the rest of the new page while the old one fades in place. The two bars are the same image, so the bar settles within the first half of the change and never moves sideways.
6. **Requirement 55, criterion 2.** The requirement reads the screen change "as an animation of about 560 ms on the pseudo-elements". The design reads it from `getAnimations()` once the transition is ready, with `getComputedTiming()`. Chromium reports `screen-out` and `screen-in` there with the duration from `--motion-screen`.

No other requirement of 50 to 55 is found wrong.

## Pull-request grouping: Group 10

One pull request, 7 work tasks (50 to 56) and a separate checkpoint (task 57), after the last task of group 9. The shared rules of task 15.1 and the rules of the later groups apply: tests first in new files, appending to no committed test file, the browser command, one command per validation line, the commit chain.

| Task | Work | Files it touches |
| --- | --- | --- |
| 50 | Delete the three Motion files, and nothing else. The commit body names each file, its number of tests and its criteria (Requirement 54, criterion 2). `npm run check` passes with it. | `test/screens/landing/Replay.design.test.tsx`, `test/screens/landing/CreaturePlate.test.tsx`, `e2e/landing-steps.e2e.ts` (deleted) |
| 51 | The Motion tokens and the transition between screens. Tests first, then `motion.css` tokens and pseudo-element rules, `screen-of-route.ts`, `screen-transition.ts` and the wiring in `run-context.tsx`. Property 48. | `src/styles/motion.css`, `src/app/screen-of-route.ts`, `src/app/screen-transition.ts`, `src/app/run-context.tsx`, and the new tests of `test/app/` and `test/styles/` |
| 52 | The Appearance on load. `visit.ts`, the `motion` prop of `Creature`, the class and keyframe, the `appear` state in `CreaturePlate`. | `src/screens/landing/visit.ts`, `src/screens/landing/CreaturePlate.tsx`, the file of `Creature`, `src/styles/motion.css`, the new tests |
| 53 | The change between Steps. The `survivor-circles` precondition test first, then `plate-change.ts`, `motion-tokens.ts`, the Outgoing drawing and timer in `CreaturePlate`, the grid and the four keyframes. Property 47. | `src/screens/landing/plate-change.ts`, `src/app/motion-tokens.ts`, `src/screens/landing/CreaturePlate.tsx`, the style sheet of the Replay, `src/styles/motion.css`, the new tests |
| 54 | The two unit successors, `Replay.design.motion.test.tsx` and `CreaturePlate.motion.test.tsx`, written after the code that they read exists. | The two new test files |
| 55 | The browser successor `landing-steps.motion.e2e.ts`. | `e2e/landing-steps.motion.e2e.ts` |
| 56 | The browser test of the three moves and of reduced motion, `motion-moves.e2e.ts`, with its self-check, run with `npm run test:browser -w trick-or-test-viewer`. | `e2e/motion-moves.e2e.ts` and one helper file if needed |
| 57 | A checkpoint with no commit, a top-level task of its own and not part of 56. | None |

A task that needs more than six source files is split. The group adds no dependency, no colour outside the tokens, no inline `style` attribute and no change to the steering files. It touches files under `apps/viewer` and `.kiro/specs/bestiary-story` only, and it edits no committed test file apart from the three deletions of task 50.

# Group 11: the Bestiary (Requirements 56 to 64)

This part of the design covers the eleventh message. Groups 1 to 10 above do not change, except where this group supersedes a sentence, which is named under "What group 11 supersedes". Behaviour, exact texts and limits are in `requirements.md` (Requirements 56 to 64). This part records the decisions the requirements left open, the shape of the content, the drawings, the retirement map and the audit against committed tests.

## Group 11 overview

Decisions:

1. **One new screen, one pure builder.** `buildBestiaryView(run, origin)` in `src/screens/bestiary/bestiary-view.ts` returns the whole content of the screen as data: the Reading block, the seven entries, the four cards and the grid. The Fixed texts live in `src/screens/bestiary/bestiary-text.ts`. The React files only place that data. The builder reuses `SPECIES_TABLE`, `LEGEND_TEXT`, `glyphFor`, `buildStrayRows`, `plantedCounts`, `computeStateCounts`, `STATE_WORDS`, `mutantHash` and the two helpers of the Verdict card, and changes none of them.
2. **Run content or nothing.** With no Run the builder returns no Example, no count, no Criterion id and no file. The drawings that stand for no bug are Illustrations: Fixed seed `bestiary`, no file, no line and the new option `glyph: false`, so they carry no glyph that no data gave. With a Run, a block or a fact whose source the Run lacks is `undefined` and is not drawn.
3. **The bar grows by one link.** `barLinks` appends `BESTIARY` to both lists: four links with a Run, two without. `data-links` carries the number of links. The four-link bar wraps under the mark below 560 px, the width under which the mark and the four links no longer fit (measured: the mark is 127 px wide, the four links 256 px at 14 px and 288 px at 15 px on the Landing).
4. **No new place.** `CREATURE_SIZES` is pinned by two sealed tests, so the Reading plate uses `specimenPlate` (320), the Species plates and the State plates draw at `specimenPlate` and are scaled down to 200 px by style rules, as the Card of the Verdict does, and the grid uses `huntEntry` (48), the size of the History lists.
5. **The marks of the Reading plate are not part of the drawing.** A second `svg` holds only the three dashed leader lines; the three numbers are HTML elements placed over it. Both are `aria-hidden`.
6. **The plates of the species do not tell a location they do not draw.** A Species plate draws the Example's glyph in the state survivor, whatever the Example's state, so it carries no file and no line and its `<title>` reads "<Species>, survivor: unknown location". Only a plate that draws the Reading bug in the state the Run gives it carries its file and line.
7. **Three texts of `LEGEND_TEXT` and the steering file follow the drawings.** Borderling, Miscount and Impostor take the words of the drawings; Unclassified takes the cracked egg. A new test keeps `LEGEND_TEXT` bodies equal to the column "Body" of `bestiary.md`.
8. **No dependency, no token, no inline style, no animation.** The screen change is the cross-fade of Requirement 50, through `screenOfRoute`, as for every other screen.

## Group 11 file map

| File | Status | Holds |
| --- | --- | --- |
| `src/router/routes.ts` | changed | the route `{ kind: "bestiary" }` for `#/bestiary` |
| `src/app/screen-of-route.ts` | changed | `bestiary` gives the screen id `bestiary` |
| `src/app/ScreenFrame.tsx` | changed | `ScreenId` and `SCREEN_NAMES` gain `bestiary` "Bestiary"; `data-links` is the number of links |
| `src/app/bar-links.ts` | changed | `BarScreen` gains `bestiary`; the link `BESTIARY` ends both lists |
| `src/App.tsx` | changed | the route `bestiary` draws `<Bestiary />` with or without a Run |
| `src/main.tsx` | changed | imports `styles/bestiary.css` |
| `src/styles/bar.css`, `src/styles/layout.css` | changed | the screen lists gain `bestiary`; the rules of four links and of two links |
| `src/bestiary/creature.ts`, `src/bestiary/Creature.tsx` | changed | the option `glyph` and its prop |
| `src/bestiary/CreatureLink.tsx` | changed | `export` on `STATE_LABEL` and `StateShape` |
| `src/screens/verdict/card.ts` | changed | `export` on `requirementOf` and `descriptionOf` |
| `src/bestiary/counts.ts` | changed | four body texts of `LEGEND_TEXT` |
| `.kiro/steering/bestiary.md` | changed | three cells of the column "Body" |
| `src/screens/bestiary/bestiary-text.ts` | new | the Fixed texts of the screen |
| `src/screens/bestiary/bestiary-view.ts` | new | the types and `buildBestiaryView`, `exampleOf`, `readingBugOf` |
| `src/screens/Bestiary.tsx` | new | the screen: `ScreenFrame`, the four blocks |
| `src/screens/bestiary/BestiaryParts.tsx` | new | the plate, the State label, the chip and the Glyph rule |
| `src/screens/bestiary/BestiaryBlocks.tsx` | new | the four blocks, drawn from the view |
| `src/styles/bestiary.css` | new | every rule of the screen, under `.page[data-screen="bestiary"]` |

## The view

```ts
type Drawing = {
  species: Species;
  seed: string;                 // an Example id, or the Fixed seed "bestiary"
  state: CreatureState;
  mutant: CreatureMutant;       // glyph data; file and line only for the Reading bug in its own state
  glyph: boolean;               // false for an Illustration
};
type StateMark = { state: CreatureState; word: string };     // the State label
type Example = {
  id: string; href: string;     // mutantHash(id)
  original?: string; replacement?: string;
  where: string;                // "<file>:<line>"
  mark: StateMark;
};
type Counts = { total: string; caught: string; through: string; throughCount: number };
type Entry = {
  species: Species; tag: "stray" | "planted bug"; lead?: string; kind: string;
  plate: Drawing;
  breaks?: { id: string; requirement: string; text?: string; description?: string };
  body: string; glyph?: string; glyphRule: GlyphRule; example?: Example;
  counts?: Counts; files: { text?: string; code?: string };
};
type BestiaryView = {
  reading: { line: string; plate: Drawing; caption: [string, string?]; key: KeyItem[] };
  groups: { eyebrow: string; line: string; entries: Entry[] }[];
  states: { line: string; cards: StateCard[] };
  grid: { species: Species; drawings: Drawing[] }[];
};
```

**Example** (`exampleOf(run, species)`): the candidates in the order of the Run_Model, then the first survivor, else the first in-the-dark, else the first killed. The candidates of the Oathbreaker are the Mutants with a Criterion id whose state is survivor, killed or in-the-dark (the planted bugs that `plantedCounts` counts); those of another Species are the Mutants of that Species with no Criterion id in the same three states (the strays that `buildStrayRows` counts). So an Example always belongs to the count beside it, even in a Run whose Verdict_File names a Species that `speciesOf` would not give. **Reading bug** (`readingBugOf(run)`): `exampleOf(run, "Oathbreaker")`.

**The glyph of a chip** is the text `creature()` draws for the same data: the Criterion id for the Oathbreaker, `glyphFor(species, original, replacement)` otherwise, and "?" when that is empty. The chip and the plate cannot disagree, because they read the same Example.

## The drawings

| Drawing | Place | Seed | State | Mutant data | Glyph |
| --- | --- | --- | --- | --- | --- |
| Reading plate, with a Reading bug | `specimenPlate` (320) | its id | its state | file, line, original, replacement, Criterion id | yes |
| Reading plate, otherwise | `specimenPlate` | `bestiary` | survivor | none | no |
| Species plate, with an Example | `specimenPlate`, CSS 200 | its id | survivor | original, replacement, Criterion id (no file, no line) | yes |
| Species plate, otherwise | `specimenPlate`, CSS 200 | `bestiary` | survivor | none | no |
| State plate, with a Reading bug | `specimenPlate`, CSS 200 | its id | each state | its glyph data; file and line only in its own state | yes |
| State plate, otherwise | `specimenPlate`, CSS 200 | `bestiary` | each state | none | no |
| Grid cell | `huntEntry` (48) | `bestiary` | each state | none | no (level S draws none) |

The seed decides only the identifier of the hatch pattern, and the pattern depends only on the level, so two drawings with one seed define the same pattern under the same identifier and look the same.

**The option `glyph`.** `CreatureOptions` gains `glyph?: boolean`. `creature()` builds the glyph only when `isPlate(renderSize)` and `options?.glyph !== false`. With the option absent the code path is the one of today, so the output is the same string. `Creature` gains the optional prop `glyph` and passes it with `closedEyeSurvivor` in the options object.

**The leader lines.** One `svg.bestiary__leaders` with the `viewBox` of the creature (0 0 200 200), `aria-hidden="true"`, three `path`s with `stroke="currentColor"` and a dash, laid over the drawing by style rules. The three numbers are `span.bestiary__mark` elements with `aria-hidden="true"`, placed in percent of the same box: 1 at 9.5 % and 87.5 % (the hem of the robe), 2 at 92 % and 31 % (the right eye), 3 at 8 % and 33.5 % (the scroll, where the glyph sits). The lines run from each number to its place, in the units of the `viewBox`: from (27, 172) to (52, 164), from (176, 64) to (130, 69), and from (24, 72) to (79, 108). The svg holds no `text`.

## The texts of the screen

| Text | Source |
| --- | --- |
| `<h1>` "Seven species, four states" | The approved mockup, from the approved sheet of the creatures |
| The lede, the block headings and lines, the eyebrows and the group lines | The approved mockup; the lede is split into sentences of at most 20 words |
| The key of the Reading block | The approved mockup; item 2 follows the state drawn |
| The Oathbreaker's line | The product vocabulary, word for word |
| Kind of change | `LEGEND_TEXT[species].type` |
| Body | `LEGEND_TEXT[species].body`, equal to the column "Body" of `bestiary.md` |
| Glyph rules | The column "Glyph shown" of `bestiary.md`, as sentences; Two-Face states the "?" fallback of `glyph.ts` |
| "In the files" | `SPECIES_TABLE` for the five strays; Fixed text for the Oathbreaker and Unclassified |
| State labels | `STATE_LABEL` and `StateShape` of `CreatureLink.tsx` |
| Meanings, "Drawn as", "On the Verdict" | The product vocabulary, the states table of `bestiary.md`, and how `planted.ts` and `strays.ts` count each state |
| Example, counts, Criterion ids and texts, descriptions, requirement titles | The open Run |

The Two-Face rule is exactly what `glyph.ts` does: `TWO_FACE` matches `&&`, `||`, `true` or `false` in the replacement, then in the original, and `glyphFor` returns "?" when neither holds one, as for the three `!` removed from `src/validate.ts` in the `before` run.

## Prose classes of the Bestiary

Every class below gets `font-family: var(--font-prose)` in a rule whose selector is `.page[data-screen="bestiary"] .<class>`, at weight 400. `font-variant-ligatures: none` is declared exactly once, on `.page[data-screen="bestiary"]`.

| Class | Element | Weight |
| --- | --- | --- |
| `bestiary__lede` | the lede under the `<h1>` | 400 |
| `bestiary__line` | the line under a block heading | 400 |
| `bestiary__key-text` | the text of an item of the key | 400 |
| `bestiary__group-line` | the line of a group | 400 |
| `bestiary__kind` | the Kind of change text | 400 |
| `bestiary__fact-text` | a `dd` of prose (Body, the Glyph rule, "In the files" of the Oathbreaker and Unclassified) | 400 |
| `bestiary__description` | the description of the Reading bug | 400 |
| `bestiary__arrow` | the word "to" of an Example | 400 |
| `bestiary__means` | the meaning of a state | 400 |

The titles keep the display font: `page__title`, `bestiary__heading`, `bestiary__key-title`, `bestiary__name`, `bestiary__lead`, `bestiary__promise` and `bestiary__grid-name`. Everything else keeps the data font.

## The bar

```ts
const BESTIARY = { label: "Bestiary", href: "#/bestiary", screen: "bestiary" } as const;
const entries = hasRun ? [VERDICT, HISTORY, PLAIN, BESTIARY] : [PLAIN, BESTIARY];
```

`ScreenFrame` writes `data-links={String(links.length)}`. In `bar.css`, every `.page:is(…)` list gains `[data-screen="bestiary"]`, the wrap rule moves from `[data-links="3"]` under 480 px to `[data-links="4"]` under 560 px, and a rule under 480 px sets the gap of the four links to 20 px. In `layout.css`, the Landing's wrap rule moves the same way and sets its gap to 16 px under 480 px. The two links without a Run need no rule: at 375 px the mark (127 px), the grid gap (32 px, 16 px on the Landing) and the two links (172 px at 14 px, 190 px at 15 px) fit in 343 px.

## What group 11 supersedes

These sentences stay in place and are overridden as Requirement 57, criterion 9 and Requirement 56, criteria 3 and 4 state:

- The design of group 3, "Bar and frame", and Requirement 13: three links with a Run and one without become four and two.
- Group 8, decision 3 and the table of names: `ScreenId` gains `bestiary` and `SCREEN_NAMES` holds six names; "Bestiary - Trick or Test" joins the table.
- Group 10, the five Screen groups: `#/bestiary` is a sixth.
- The comment "Three links do not fit beside the mark under 480px" in `bar.css` and `layout.css` describes four links under 560 px.

## Retirement map (Requirement 63)

The six files delete in task 58, which does nothing else. Each successor is a new file in the same folder and keeps every test of its Bar file, with the changes that Requirement 63, criterion 5 allows. A list of screens that gains `bestiary` makes an `it.each` draw one more case; the kept cases are unchanged.

### `test/app/bar-links.test.ts` (5 tests) to `test/app/bar-links.bestiary.test.ts`

| # | Retired test | Successor test |
| --- | --- | --- |
| 1 | `13.1 with a Run the links are Verdict, History and Plain view with their targets` | `13.1 with a Run the links are Verdict, History, Plain view and Bestiary with their targets`: the four pairs. |
| 2 | `13.2 without a Run the only link is Plain view` | `13.2 without a Run the links are Plain view and Bestiary`: the two pairs. |
| 3 | `13.3 the shown Verdict, Hunt or Plain view carries the current flag` | `13.3 the shown Verdict, Hunt, Plain view or Bestiary carries the current flag`: adds `current("bestiary")` equal to `["Bestiary"]`; without a Run the flags of `plain` are `[true, false]` and of `bestiary` `[false, true]`. |
| 4 | `13.4 the Landing and the Specimen mark none` | Same name and body. |
| 5 | `13.11 the ten combinations …` | `13.11 the twelve combinations of six screens and two states hold the links of 57.1 or 57.2, at most one current, and one only where 57.7 says`: twelve combinations, the label lists of 57.1 and 57.2, at most one flag, one exactly on `verdict` and `hunt` with a Run and on `plain` and `bestiary` in both states. |

### `test/app/ScreenFrame.bar.test.tsx` (27 tests) to `test/app/ScreenFrame.bar.bestiary.test.tsx`

`SCREENS` gains `bestiary`, so the lists over every screen draw one more case. The fixtures (`OpenRun`, `frame`, `navLinks`) are copied.

| Retired test | Successor test |
| --- | --- |
| `13.1 %s with a Run shows three links as direct children of nav` (5) | `13.1 %s with a Run shows four links as direct children of nav` (6): `nav.children` has length 4, texts and targets of 57.1. |
| `13.5 the link to #/hunt reads History` | Same name and body. |
| `13.6 the mark of %s is one link to #/ inside p.page__mark` (4) | Same name and body (5, with `bestiary`). |
| `13.6 the mark is text only on the Landing` | Same name and body. |
| `13.7 the header children of %s are mark, title, nav in order` (5) | Same name and body (6). |
| `13.8 the frame renders with the five props only` | Same name and body. |
| `13.8 the header carries data-links 1 without a Run and 3 with one` | `13.8 the header carries data-links 2 without a Run and 4 with one`. |
| `13.9 opening a Run changes the nav from one link to three with no route change` | `13.9 opening a Run changes the nav from two links to four with no route change`. |
| `13.10 tab order is the mark link, the nav links, then the content` | Same name. Seven presses of Tab instead of six, so the fourth link is reached; the order is "Trick or Test", "Verdict", "History", "Plain view", "Bestiary", "inside". |
| `bestiary-viewer 15.11 the Plain view link is the current page on the Plain_View` | Same name and body. |
| `bestiary-viewer 15.11 the other screens give Plain view no current flag (%s)` (4) | Same name and body (5, with `bestiary`). |
| `bestiary-viewer 15.11 a style sheet marks the current link by a weight of at least 600 and a text-decoration-thickness` | Same name and body. |
| `17.6 a style rule gives the current link a 2px bottom border` | Same name and body. |

Added after the kept tests: `57.3 the Bestiary link is the current page on the Bestiary in both states`.

### `e2e/bar-layout.e2e.ts` (53 tests) to `e2e/bar-layout.bestiary.e2e.ts`

`TARGETS` gains `{ name: "bestiary", screen: "bestiary", route: "#/bestiary", current: true }`, so each of the ten tests per target draws six cases. The helpers (`openWithRun`, `openWithoutRun`, `readBar`, `style`) are copied.

| Retired test | Successor test |
| --- | --- |
| `17.1 the mark and the nav share one row from 768px (%s)` | Same name and body. |
| `17.1 under 768px, while the mark and the links share one row, that row is at least 56px (%s)` | Same name and body, at 600 px. |
| `17.1 at 375px with three links the mark and the nav are on two rows of 44px each (%s)` | `17.1 at 375px with four links the mark and the nav are on two rows of 44px each (%s)`. |
| `17.2 one 1px rule in the rule colour sits directly under the bar (%s)` | Same name and body. |
| `17.3 padding-top and margin-top are 0 on the page frame, the header and the row (%s)` | Same name and body. |
| `17.4 the mark link is display font, 24px, weight 400, underlined only on hover (%s)` | Same name and body. |
| `17.5 the nav links are 14px data font, at least 44px high, 28px apart, underlined at rest (%s)` | Same name. Four links; 28 px apart at 1280 px and, at 375 px, 20 px apart (16 px on the Landing); the font size, family and colour read on the link "Plain view" (`a:nth-child(3)`), which was the last child. |
| `17.6 the current link is weight 700, has no underline and a 2px bone bottom border (%s)` | Same name and body. |
| `17.7 at 375px the header down to the rule is at most 100px tall (%s)` | Same name and body. |
| `17.11 no transition and no animation on the header (%s)` | Same name and body. |
| `17.8 on the Verdict only, the h1 starts 28px under the rule from 768px and 16px under it below` | Same name and body. |
| `17.10 the Landing with a Run shows three links and its header is at most 100px tall at 375px` | `17.10 the Landing with a Run shows four links and its header is at most 100px tall at 375px`. |
| `17.1 under 768px, one link and the mark share one row of at least 56px` | `17.1 under 768px, two links and the mark share one row of at least 56px`. |

Added after the kept tests: `57.8 from 560px the mark and the four links share one row, and under it they wrap` (at 560 and 559 px, every target) and `57.8 without a Run the Bestiary shows the mark and two links on one row at 375px, 28px apart`.

### `test/app/ScreenFrame.tab-names.test.tsx` (24 tests) to `test/app/ScreenFrame.tab-names.bestiary.test.tsx`

`SCREENS` gains `["bestiary", "Bestiary"]`. The `it.each` tests draw six cases each.

| Retired test | Successor test |
| --- | --- |
| `10.11 %s has exactly one h1 named after the screen` (5) | Same name and body (6). |
| `10.11 document title of %s contains the screen name` (5) | Same name and body (6). |
| `10.11 the document title follows a route change` | Same name and body. |
| `10.11 names cover exactly the five screens` | `10.11 names cover exactly the six screens`: `["Autopsy", "Bestiary", "History", "Landing", "Plain view", "Verdict"]`. |
| `9.1 %s shows a visible link to the Plain_View` (5) | Same name and body (6). |
| `9.1 the Plain_View links to the Verdict_Screen only when a Run is open` | Same name and body. |
| `44.2 the document title of each screen is exactly "<Tab name> - Trick or Test" (%s)` (5) | Same name and body (6, with "Bestiary - Trick or Test"). |
| `44.3 a route change leaves no part of the earlier title` | Same name and body. |

### `test/app/screen-transition.property.test.ts` (3 tests) to `test/app/screen-transition.bestiary.property.test.ts`

The header comment of Property 48 is kept. `screenArb` gains `"bestiary"`, `routeArb` gains `fc.constant<Route>({ kind: "bestiary" })` and `EXPECTED` gains `bestiary: "bestiary"`. The three tests keep their names and bodies: `50.7 update runs exactly once, nothing throws, and the API is used only when allowed`; `50.6 over any sequence of routes the runs equal the changes and the last state is the last route`; `50.5 screenOfRoute gives the screen id of the route kind`.

### `test/screens/landing/demo-links.test.tsx` (11 tests) to `test/screens/landing/demo-links.bestiary.test.tsx`

The fixtures (`serveDemo`, `failDemo`, `open`, `hunt`, `replay`) are copied. Ten tests keep their names and bodies: `2.10 the no-data state shows …`, `2.12 the eyebrow above the headline and the lede below it`, `2.1 the h1 has the two lines and one colour`, `1.4 one page header`, `10.3 the navigation links are direct children of nav[aria-label="Screens"]`, `10.2 the page keeps …`, `3.12 exactly one link named before the hunt …`, `2.10 the error view names the file …`, `6.7 the line Every number on this page …` and `8.4 the font licences block …`. One changes: `1.5 the navigation holds exactly Plain view while no Run is loaded` becomes `1.5 the navigation holds exactly Plain view and Bestiary while no Run is loaded`, with `["Plain view", "Bestiary"]`.

## Correctness Properties

### Property 49: The counts of the entries add up to the counts of the Run

For all Run_Models, the totals of the stray entries add up to the number of counted strays and their caught numbers to the caught strays; the Oathbreaker's total is the number of planted bugs and its caught number the caught ones; in every entry the caught and the got-through numbers add up to the total; and the numbers of the four state cards add up to the number of Mutants of the Run that are not not-counted. **Validates: Requirements 59.7, 59.10, 60.4**

### Property 50: The Examples and the Reading bug follow the order of the Glossary

For all Run_Models, each Example is one of the candidates of its Species, is a survivor when a candidate is, else in the dark when a candidate is, and is the first of that state in the order of the Run_Model; a Species has no Example exactly when it has no candidate; and the Reading bug is the Example of the Oathbreaker, absent exactly when the Run holds no counted planted bug. **Validates: Requirements 58.5, 59.10**

### Property 51: The option `glyph: false` removes the glyph and nothing else

For all Species, states, seeds, mutants and render sizes, `creature(…, { glyph: false })` equals `creature(…)` with its one `<text data-glyph="true" …>…</text>` element removed, and `creature(…, { glyph: true })` equals `creature(…)`. **Validates: Requirement 62.4**

## Error handling (Group 11)

The builder reads the optional fields of the Verdict_File (coverage, requirements) and of the Mutation_Report (description) through optional chaining and `Array.isArray`, as the Card of the Verdict does, and returns `undefined` for a part whose source is absent. A Run with no Mutant gives no Example, no count above zero and Illustrations everywhere. An unknown route still gives the Landing.

## Testing strategy (Group 11)

Tests are written first in new files, each name starting with the criterion it guards, and never in a committed file.

| File (all new) | Guards |
| --- | --- |
| The six Bar successors | Requirement 63 and Requirement 57, criteria 1 to 8 |
| `test/bestiary/legend-body.test.ts` | 62.5: the four bodies, and `LEGEND_TEXT` against the column "Body" of `bestiary.md` |
| `test/bestiary/creature.glyph-option.test.ts`, `test/bestiary/creature.glyph-option.property.test.ts` | 62.4, Property 51 |
| `test/screens/bestiary/bestiary-view.test.ts` | 56.7, 58.2 to 58.4, 59.1 to 59.9, 60.1 to 60.6, with the fixture, both Demo_Runs and no Run |
| `test/screens/bestiary/bestiary-view.property.test.ts` | Properties 49 and 50 |
| `test/screens/Bestiary.test.tsx` | 56.1 to 56.6, 58.1, 59.2, 60.6, 60.7, 61.15, 62.1, 62.2 (the visible text, the 20 words, no exclamation mark outside code, Tab reachability, one `h1`, the Document title) |
| `test/styles/bestiary-rules.test.ts` | 61.13, 61.14 and the scope of every rule of `bestiary.css` |
| `e2e/bestiary-layout.e2e.ts` | Requirement 64 |

## Conflicts with committed tests and how the design meets them

A throwaway change made before the spec (the route, the screen id with its Tab name, the four-link bar and a stub screen) was run against the whole unit suite and the whole Browser_Suite, then removed. These readers failed:

1. **`bar-links.test.ts`, `ScreenFrame.bar.test.tsx`, `bar-layout.e2e.ts`.** They pin three links with a Run and one without. They are Bar files, deleted in task 58.
2. **`ScreenFrame.tab-names.test.tsx`.** Its test "10.11 names cover exactly the five screens" fails on a sixth Tab name. Bar file.
3. **`screen-transition.property.test.ts`.** Its table `EXPECTED: Record<Route["kind"], ScreenId>` lists six route kinds, so a seventh is a type error (TS2741) and `npm run check` fails at the type check. Bar file.
4. **`demo-links.test.tsx`.** Its test "1.5 the navigation holds exactly Plain view while no Run is loaded" fails on the second link. Bar file.

No other test failed. Three browser tests timed out once under load and passed when run again alone (`landing-prose-font.e2e.ts` 8.6, `plain-view-layout.e2e.ts` 34.5 at 375 px, `motion-moves.screen-560.e2e.ts` 55.6); they do not read the bar. The sealed `landing-header.e2e.ts` 12.1 passed with two links without a Run: the mark and the two links share one row at 375 px.

Read and found compatible: `creature-sizes.test.ts` and `creature-sizes-table.test.ts` pin `CREATURE_SIZES`, so no place is added (decision 4); `frame-rules.test.ts` limits a rule on `.creature` to 320 px, and the rules of the screen scale down to 200 px; `class-rules.test.ts` needs a rule for every class used, so `bestiary.css` lands before the screen; `prose-font-scope.test.ts` needs every prose rule under `.page[data-screen="…"] `; `species.test.ts` and `species.property.test.ts` read only the columns "Species" and "Mutators" of `bestiary.md`; `counts.test.ts` checks only that a body is not empty; `cross-cutting.screens.test.tsx` lists five screens and does not read the Bestiary; `ScreenFrame.design.test.tsx` reads `Object.keys(SCREEN_NAMES)` against `data-screen` and accepts a sixth.

## Pull-request grouping: Group 11

One pull request, 9 work tasks (58 to 66) and a checkpoint (task 67). Tests first in new files, no committed test file edited or appended to, `npm run check` before every commit and the Browser_Suite as well in every task that changes CSS or browser behaviour. Commits use the default author with scopes `viewer` and `kiro`, and each commit includes the `[x]` of its own task in `tasks.md`.

| Task | Work | Files |
| --- | --- | --- |
| 58 | Delete the six Bar files, and nothing else. | the six files |
| 59 | The fourth link, the screen id and the Tab name, with the successors that read them. | `bar-links.ts`, `ScreenFrame.tsx`, `bar.css`, `layout.css`, four successors |
| 60 | The column "Body" of `bestiary.md`. | `.kiro/steering/bestiary.md` |
| 61 | The four bodies of `LEGEND_TEXT` and the test that keeps them equal to the steering file. | `counts.ts`, `legend-body.test.ts` |
| 62 | The option `glyph`, and the exports of `CreatureLink.tsx` and `card.ts`. | `creature.ts`, `Creature.tsx`, `CreatureLink.tsx`, `card.ts`, two tests |
| 63 | The pure content of the screen. | `bestiary-text.ts`, `bestiary-view.ts`, two tests |
| 64 | The style sheet. | `bestiary.css`, `main.tsx`, one test |
| 65.1 | The four blocks, drawn from the view; they need no screen id, so they do not wait for tasks 58 and 59. | `BestiaryParts.tsx`, `BestiaryBlocks.tsx`, one test |
| 65.2 | The route and the screen, and the successor of Property 48. | `routes.ts`, `screen-of-route.ts`, `App.tsx`, `Bestiary.tsx`, two tests |
| 66 | The browser tests: the successor of `bar-layout.e2e.ts` and `bestiary-layout.e2e.ts`. | two new browser files |
| 67 | A checkpoint with no commit. | None |

## Twelfth message: the font licences as a file

The "Font licences" disclosure leaves the Landing_Screen (criterion 8.4). The SIL OFL 1.1, condition 2, asks that each copy of the fonts carries the copyright notice and the licence, "either as stand-alone text files, human-readable headers or in the appropriate machine-readable metadata fields"; it does not ask that they show on a page. The licences become one text file published with the site.

**The file.** `apps/viewer/public/font-licenses.txt`. Vite copies `public/` to the root of the build, so the file is served at `/trick-or-test/font-licenses.txt` next to `index.html`; `public/demo/` is already copied the same way. It is plain ASCII, LF line ends. It opens with a title, the Fixed sentence of 8.4, and the list of the three families with their package and version. Then one section per family, in the order IM Fell English, JetBrains Mono, IBM Plex Sans, each headed by a line of `=` signs, the family name with its package and version, and another line of `=` signs, followed by the package's `LICENSE` file verbatim (the copyright line, then the OFL text). The three `LICENSE` files share the OFL text and differ only in their first line.

**What leaves the source.** `src/app/FontLicences.tsx` and `src/fonts/licences.ts` (the `?raw` imports existed only for the component). In `Landing.tsx`, the `<FontLicences/>` call; the `landing__end-row` wrapper is drawn only with the provenance line, so the fallback state draws no empty rule. In `screens.css`, the rules `.landing__end-row details`, `.landing__end-row pre`, `.font-licences__text`, the `@media (min-width: 768px)` row rule of `.landing__end-row`, and the two selectors `.landing__end-row summary` and `.landing__end-row details > p` of the Landing prose rule. `.landing__end-row` itself and its two `margin-top` rules in `layout.css` stay, so the rule above the line, its padding, size, colour and the 48 px (40 px narrow) above it do not change.

**What does not change.** `src/fonts/fonts.ts` and its five imports, so the build emits the same font files. The link to the file is in `docs/brand/README.md`, not on a page.

**Retirement map.** These committed tests pin the disclosure. They are retired by the owner in one deletion-only commit, and each gets a successor in a new file that keeps every other test of the file unchanged.

| Retired file | Failing tests | Successor keeps | Successor changes |
| --- | --- | --- | --- |
| `test/fonts/font-licences.test.tsx` | the whole file (it imports `FontLicences`); the three `8.4` tests | `8.5` ×2, `8.1`, `8.3` | `8.4` reads `public/font-licenses.txt`: the Fixed sentence, one section per family, each byte-identical to its package `LICENSE` |
| `test/build/build-output.test.ts` | `10.3 the OFL text of both fonts is in the bundle` | the other four tests | `8.4` the build emits `font-licenses.txt` at the root of the output with the three sections, and every family whose `.woff2` the build emits has a section |
| `test/screens/landing/block-order.test.tsx` | `6.10 … the every-number line, font licences` | `3.11` | `6.10` ends at the every-number line, and no "Font licences" text is drawn |
| `test/screens/landing/demo-links.bestiary.test.tsx` | `2.10 the no-data state shows … and the font licences`; `8.4 the font licences block keeps its current sentence and two licence texts in group 1` | the other nine tests | `2.10` without the font licences; `8.4` no `details`, no `[data-licence]` and no "Font licences" text in any state |
| `test/styles/prose-font-scope.test.ts` | `8.2 every class of the Landing Plex list …` | the other twelve tests | `.landing__end-row summary`, `.landing__end-row details > p` and `.font-licences__text` leave the lists |
| `e2e/landing-end-layout.e2e.ts` | `12.31 the provenance line and Font licences share one row with a rule above` | `12.29`, `12.30`, `12.32`, `12.33` | `12.31` the line alone under the rule, at the left, wide and narrow |
| `e2e/landing-prose-font.e2e.ts` | `8.2 the prose elements use IBM Plex Sans and every other element keeps its face` | `8.5`, `8.6` | `8.2` without the summary, the sentence, the third licence text and the licence heading |

The successors take the name of the retired file with `.licence-file` before `.test` or `.e2e`: `test/fonts/font-licences.licence-file.test.ts` (no JSX left, so `.ts`), `test/build/build-output.licence-file.test.ts`, `test/screens/landing/block-order.licence-file.test.tsx`, `test/screens/landing/demo-links.licence-file.test.tsx`, `test/styles/prose-font-scope.licence-file.test.ts` (with one new test, `8.4` no style rule for the block), `e2e/landing-end-layout.licence-file.e2e.ts` and `e2e/landing-prose-font.licence-file.e2e.ts`.

`test/screens/landing/story-prop.test.tsx` 7.7 removes every `details` before it scans for placeholders; with no `details` the loop is empty and the test still passes, so it is not retired.
