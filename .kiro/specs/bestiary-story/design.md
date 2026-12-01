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

**Typography (Requirement 8).** `@fontsource/ibm-plex-sans` 5.3.0 goes in `apps/viewer` `dependencies`, with the reason in the commit body. The release must be at least 14 days old at install time. Group 2 imports `latin-400.css` and `latin-600.css` in `fonts.ts`, adds `--font-prose: "IBM Plex Sans", system-ui, sans-serif` to `tokens.css`, adds `ibmPlexSansLicence` (package `LICENSE?raw`) to `licences.ts` and a third heading and `<pre>` to `FontLicences.tsx`. Prose rules of the new blocks use `--font-prose`. Numerals, Code_Blocks and labels stay on `--font-data`, and titles on `--font-display`. The fallback is plain CSS `font-family` fallback. Group 1 leaves "Font licences" as it is. Group 2 changes its sentence to the one in criterion 8.4, naming three families.

`package-lock.json` changes only through `npm install` (allowed by requirement 10.10).

**Colour (Requirement 9).** Edits in group 2:

| Place | Change |
| --- | --- |
| `bestiary/creature.config.ts` `LIT_EYE_COLOR` | `COLOR_TOKENS.amber` to `COLOR_TOKENS.ember`. The `amber` entry of the table stays. |
| `styles/base.css` `a` | colour bone, underlined at rest; `a:hover` underline 2 px (`text-decoration-thickness`), no colour change |
| `styles/base.css` `:focus-visible` | outline colour bone, width unchanged |
| `styles/controls.css` `.drop-zone[data-dragging="true"]` | border bone |
| `styles/layout.css` `.seal[data-seal="unrecognised"]`, `screen/verdict/SealGrid.tsx` | bone |
| `styles/screens.css` `.table-scroll th button:hover` | bone |
| `screens/Hunt.tsx` doc comment | reworded, so it does not name the token |

`.hunt__blocked` keeps `var(--amber)`. A new test `test/styles/amber-only-lock-log.test.ts` reads the sources with comments stripped and checks that the TypeScript colour table keeps `amber`, that no other TypeScript line reads it, and that `var(--amber)` appears in `src/styles/` only inside rules whose selector starts with `.hunt__blocked`. The amendment of `bestiary.md` ("amber marks the Lock_Log only") is its own task and commit.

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
| 10.3 both font licences | `fonts/font-licences.test.tsx`, as `8.4 …` (three licences) |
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
| `screens/landing/*.test.ts(x)` | select-star, text, diff, marks, witness, claims, coverage, holes, links, Replay (steps, live region, no key listener, plate size), block order, fallback, facts 1 to 3 and each branch of 3.3, 6.1, 6.2, 6.11, 6.12 |
| `bestiary/creature.closed-eye.test.ts` | 4.2 |
| `styles/amber-only-lock-log.test.ts` | 9.1 |
| `fonts/font-licences.test.tsx` | 8.3, 8.4, 8.5 |

Property tests: Properties 1 to 4 in `bestiary/creature.closed-eye.property.test.ts`; 5, 6, 7, 8, 9, 10 and 11 in one file each under `screens/landing/`; 12 in `landing/coverage.property.test.ts`; 13 in `landing/marks.phrase.property.test.ts`; 14 in `landing/promise-line.property.test.ts`.

Browser_Suite (Playwright, not part of `npm run check`) adds `landing-fit.e2e.ts` (1280×800 and 375×812 fit), `landing-numbers.e2e.ts` (every number on the page is explained by the two runs and the story, with a decoy self-check), `landing-steps.e2e.ts` (toggles, main button, live region, focus, reduced motion) and `landing-overflow.e2e.ts` (no overflow at 375, 768 and 1280 in each Step). The story-file scenarios are no longer browser tests.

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

After group 2 is complete, rebuild, run the script in `landing-after` mode and fill in the table below with the measured figures. Until then it stays empty.

| File the `#/` route loads after this spec | Raw bytes | Gzip bytes |
| --- | --- | --- |
| _(not yet measured)_ | | |

## Pull-request grouping

**Group 1, Landing** (Requirements 1 to 7, 10, 11): delete the four tests; Closed-eye option and its tests; pure core and its tests; `data/story.json`, `loader/story.ts` and the two story tests; the screen components and `Landing.tsx`; the rewritten tests; the Browser_Suite additions.

**Group 2, typography and colour** (Requirements 8, 9): delete `font-licences.test.tsx`; add the font and its licence; apply the colour edits and the amber test; amend `.kiro/steering/bestiary.md` in its own commit that changes only that file; measure the "after" size.
