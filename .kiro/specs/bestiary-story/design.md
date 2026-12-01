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
    fonts/{fonts,licences}.ts, app/FontLicences.tsx   # + IBM Plex Sans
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

Unavailable (criterion 2.10): the headline "We planted a bug. All the tests still pass.", then the line "Open the full report:" with the two demo links, then the error view, eyebrow, lede, "Load your own run." and the font licences. The two demo links exist exactly once in every state (criterion 3.12): inside the Replay footer when the Replay is drawn, under the headline otherwise.

Block order (criterion 6.10): page header; eyebrow, headline, lede; Replay; "One input, two answers."; coverage block; "Built inside Kiro."; "Load your own run."; the "Every number…" line; font licences.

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
| Font licences (8.4) | Fixed | `FontLicences.tsx` |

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

**Third licence markup.** `demo-links.test.tsx` 8.4 (sealed, group 1) counts exactly two `<pre>` inside the `<details>` that holds "Font licences". The third text is therefore a `<code className="font-licences__text">` with `display: block; white-space: pre; overflow-x: auto; margin: 1em 0` in `screens.css`, mono through `base.css` `code`. The two older texts stay `<pre>`. All three carry `data-licence="<family-slug>"`, which the new `font-licences.test.tsx` counts. `cross-cutting.test.tsx` 10.10 removes `pre` and `code` before it scans for long sentences, so a `<code>` licence text passes that scan, and any other element would not.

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
- Provenance + font licences (12.31): one new wrapper `<div className="landing__end-row">` around the provenance `<p>` and the `<FontLicences/>` call; `flex; flex-wrap: wrap; justify-content: space-between; gap: 8px; border-top: 1px solid var(--rule)` Wide, `flex-direction: column` Narrow.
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
| 12.31 | `landing-end-layout.e2e.ts` · "12.31 the provenance line and Font licences share one row with a rule above" |
| 12.32 | `landing-header.e2e.ts` and `landing-end-layout.e2e.ts` · "12.32 side padding, content width and the stated block gaps" |
| 12.33 | `landing-end-layout.e2e.ts` · "12.33 the full page height is within budget at 1280x800 and at 375x812" |
| 12.34 | `landing-replay-layout.e2e.ts` · "12.34 no route is wider than its viewport at 375, 768 and 1280" (already covered by the sealed `landing-overflow.e2e.ts`; the new test only re-checks after this task's edits) |
| 12.35 | not newly tested: 12.35 is a scope statement ("this requirement changes the Landing_Screen only"), checked by the existing sealed non-Landing design tests (`Verdict.design.test.tsx`, `Hunt.design.test.tsx`, `Specimen.design.test.tsx`, `PlainView.design.test.tsx`, `ScreenFrame.design.test.tsx`) staying green, not by a new e2e test |
| 12.37 | `test/ui/seal-drawing.test.tsx` · "12.37 each Seal kind draws the stated circle, path and dash numbers, the five differ without colour, and no shape uses opacity, gradient or filter". The unit test alone checks 12.37, because the shapes are SVG markup; there is no browser test for it. |
| 8.2 | `landing-prose-font.e2e.ts` · "8.2 the prose elements use IBM Plex Sans and every other element keeps its face"; `test/styles/prose-font.test.ts` |
| 8.3, 8.5 | `landing-prose-font.e2e.ts` · "8.5 the faces of weight 400 and 600 load from the page's own origin and no other weight is requested"; `test/fonts/font-licences.test.tsx` |
| 8.4 | `test/fonts/font-licences.test.tsx` (unit); the sealed `landing/demo-links.test.tsx` 8.4 stays green |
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
