# Design Document

## Overview

The bestiary viewer is the static single-page app in `apps/viewer`. It turns a Mutation_Report, plus optional Verdict_File and History_File, into a Run_Model held in memory, and renders that Run_Model as a field guide: a Landing_Screen, a Verdict_Screen, a Specimen_Screen, a Hunt_Screen and a Plain_View, all reachable by URL hash. It makes no backend calls. The only data it ever reads leaves the user's machine: it never leaves the browser (Requirement 1.1, 11.9).

Two engineering constraints from `tech.md` and `structure.md` drive every decision below:

1. **Functional core, imperative shell** (ADR 0005). Loading, recognising, joining, deriving state and species, counting, sorting and the Creature_Generator are plain functions with no `react` import, living outside `src/screens/`. React components only call these functions and render; they hold no business logic (Requirement 12.8).
2. **The engine boundary is one subpath.** `apps/viewer` imports only `trick-or-test/report` — types and zod schemas, never `packages/engine/src/core/*` directly, and never a `node:` module (Requirement 12.2, `structure.md`).

## Architecture

```mermaid
flowchart TB
    subgraph Shell["Imperative shell"]
        Drop[DropZone component]
        Fetch[fetchDemoRun]
        Hash[useHashRoute hook]
        Screens[Screen components]
    end
    subgraph Core["Functional core (no react import)"]
        Recognise[recognise: Buffer+name -> FileKind]
        Parse[parse*Schema from trick-or-test/report]
        Join[joinRun: report + verdict + history -> RawRun]
        Derive[deriveState / deriveSpecies]
        Counts[computeCounts, computeCoverage view, computeKillClassCounts]
        Sort[sortRows]
        Creature[creature: bestiary/creature.ts]
        Escape[escapeXml]
    end
    Drop --> Recognise
    Fetch --> Recognise
    Recognise --> Parse
    Parse --> Join
    Join --> Derive
    Derive --> Counts
    Counts --> Screens
    Sort --> Screens
    Derive --> Creature
    Creature --> Escape
    Escape --> Screens
    Hash --> Screens
```

Data flow, restated as the pipeline the user asked to cover:

**files → recognise → parse → join → Run_Model → derived views**

1. **files**: `File` objects from the drop zone, the file picker, or `fetch` responses for `#/demo/before` / `#/demo/after`.
2. **recognise** (`src/loader/recognise.ts`): reads each file's text and classifies it from its content, never from its file name (Requirement 1.6), as `mutation-report`, `verdict`, `history`, or `unknown`, in this order of precedence: (a) if the whole text is one JSON document with the shape of a Mutation_Report or a Verdict_File, that is the kind, and the History_File test is skipped (Requirement 1.6); (b) otherwise, the text is split into lines, blank lines are dropped, and the file is a `history` when at least one non-empty line parses as JSON and validates with `historyRecordSchema` (Requirement 1.12); (c) otherwise it is `unknown`, or an empty-file or invalid-JSON error (Requirements 1.7, 1.14). A Plain_Stryker_Report and a Trick-or-Test Mutation_Report have the same shape (`schemaVersion`/`files`), so both recognise as `mutation-report`; the species/requirement extension fields are optional in `reportMutantSchema` already.
3. **parse** (`src/loader/parse.ts`): runs the matching zod schema from `trick-or-test/report` (`mutationReportSchema`, `verdictSchema`, and `historyRecordSchema` once per non-empty line of a History_File) and returns a `Result<T, LoadError>` — never throws (Requirement 1.7, 1.8, 1.13). A History_File is validated line by line; the first line that fails rejects the whole file (see "History_File format").
4. **join** (`src/loader/join-run.ts`): merges a parsed Mutation_Report with an optional Verdict_File by mutant id (Requirement 1.3), merges the records of an optional History_File into a time-ordered list, stable on file line order (Requirement 1.4), and counts Verdict_File entries that have no matching report mutant (Requirement 1.10).
5. **Run_Model** (`src/loader/run-model.ts`): the joined, typed, immutable structure every screen reads. Building it never mutates the parsed report or verdict in place.
6. **derived views** (`src/bestiary/state.ts`, `species.ts`, `counts.ts`, `src/plain-view/sort.ts`): pure functions that project the Run_Model into what each screen renders — per-mutant state/species, per-criterion seal status, aggregate counts, and sorted table rows.

## Components and Interfaces

### Module layout

```text
apps/viewer/
  src/
    main.tsx                 # mounts <App/>, no logic
    App.tsx                  # reads hash route, renders a screen
    router/
      use-hash-route.ts      # pure parse of location.hash -> Route (tested without react render)
      routes.ts               # Route type + matcher, no react import
    loader/
      recognise.ts            # pure: text -> FileKind | error; report/verdict document first, then JSON Lines history
      parse.ts                 # pure: text + FileKind -> Result<Parsed, LoadError>
      join-run.ts               # pure: Parsed[] -> Result<RawRun, LoadError>
      run-model.ts               # pure: RawRun -> RunModel
      fetch-demo-run.ts           # impure: fetch() the two demo routes, then calls the pure loader
      file-reader.ts               # impure: File -> ArrayBuffer via FileReader, then calls recognise/parse
    bestiary/
      species.ts                # pure: mutatorName/isSpecMutant -> Species (Requirement 4.1-4.3)
      state.ts                   # pure: reportStatus/statusReason/verdictEntry -> CreatureState | "not-counted"
      counts.ts                  # pure: RunModel -> headline/legend/kill-class counts
      glyph.ts                    # pure: species + original/replacement -> glyph text (pre-escape)
      escape-xml.ts                 # pure: string -> string, escapes & < > " '
      creature.ts                    # pure: Creature_Generator, creature(species, seed, state, mutant) -> string (SVG)
      creature.config.ts               # pure: viewBox, per-species curve topology table, colour tokens
      creature-sizes.ts                  # pure: CREATURE_SIZES per place (Requirement 13.18)
      with-size.ts                        # pure: sets width and height on the root <svg> tag
      Creature.tsx                      # React: dangerouslySetInnerHTML of withSize(creature(), size) only
    plain-view/
      sort.ts                    # pure: rows + column + direction -> sorted rows
      columns.ts                  # pure: column definitions (id, label, accessor, comparator)
    screens/
      Landing.tsx
      Verdict.tsx
      Specimen.tsx
      Hunt.tsx
      PlainView.tsx
    fonts/
      fonts.ts                   # side-effect imports of the @fontsource CSS files (bundled by Vite)
      licences.ts                # pure: the two OFL texts, imported with `?raw`
    app/
      run-context.tsx            # React context holding the current RunModel | undefined
      FontLicences.tsx           # React: renders the two OFL texts on the Landing_Screen
      screen-title.ts             # pure: Screen_Title of each screen (Requirement 13.6)
    styles/                        # tokens.css, base.css, layout.css, controls.css, screens.css, motion.css
  public/
    demo/                         # before/ and after/, generated by `npm run demo`; never hand-edited
  test/
    fixtures/                     # small hand-written Fixture_Runs for loader/join/derive tests
```

This matches `structure.md`: screens in `src/screens/`, everything that draws a creature in `src/bestiary/`, and `loader/`, `plain-view/`, `router/` hold the remaining pure logic modules required to have no `react` import (Requirement 12.8). Only `Creature.tsx` and the files in `screens/` and `app/` import `react`; a lint/test check (see Testing Strategy) enforces this boundary mechanically rather than by convention alone.

### Resolving `trick-or-test/report`

**Decision: resolve it through the published package export, backed by the engine's real build output — not a source alias.**

What the engine actually exposes (`packages/engine/package.json`):

```json
"exports": {
  ".": { "types": "./dist/index.d.ts", "default": "./dist/index.js" },
  "./report": { "types": "./dist/report/index.d.ts", "default": "./dist/report/index.js" }
}
```

`./report` only resolves once `npm run build` (i.e. `tsc -b`) has produced `packages/engine/dist/report/index.js`. `packages/engine/src/report/index.ts` itself is proven free of `node:` imports by `packages/engine/test/report/no-node-imports.test.ts`, so the compiled output is browser-safe by construction — this is the property the viewer's bundle safety depends on, and it is already enforced in the engine's own test suite, not duplicated here.

Consequences of this choice, weighed against the alternative (a TypeScript path alias straight to `packages/engine/src/report/index.ts`):

| Concern | Package export (chosen) | Source alias (rejected) |
| --- | --- | --- |
| Viewer scripts on a fresh checkout | Work, because each script builds the engine first (see "Engine build order") | Work, no build step needed |
| Matches what a real consumer of `trick-or-test` sees | Yes — the viewer uses the same resolution path as any external package | No — the viewer would see source the npm package never ships |
| Risk of `node:` imports leaking into the browser bundle | None beyond what the engine's own `no-node-imports.test.ts` already guarantees for the subpath | Same guarantee, same test, same source file |
| Extra moving parts | One: the engine must be built before the viewer runs, handled by the script prefix below | None |

A source alias was rejected for a second reason beyond the table: it would let the viewer type-check against private engine internals re-exported from `src/report/index.ts` by accident during refactors, defeating the purpose of having one narrow subpath as the contract (`structure.md`: "Types shared by engine and viewer go in `packages/engine/src/report/`").

The "must build first" cost is paid by the viewer's own scripts, described next. `apps/viewer/package.json` lists `trick-or-test` as a workspace dependency (`0.0.0`, pinned per Requirement 12.4), and the root `tsconfig.json` gains a project reference from `apps/viewer/tsconfig.json` to `packages/engine/tsconfig.json`, so `tsc -b` at the root (`npm run typecheck`, `npm run build`) also builds the engine before the viewer.

### Engine build order

**Decision: the viewer's `dev`, `build`, `preview` and `test` scripts each run the engine build first, so `apps/viewer` works on a fresh checkout on its own.** The engine's workspace name was checked in `packages/engine/package.json`: it is `trick-or-test`, and its `build` script is `tsc -b`. The prefix is therefore `npm run build -w trick-or-test`:

```json
"scripts": {
  "dev": "npm run build -w trick-or-test && vite",
  "build": "npm run build -w trick-or-test && tsc --noEmit && vite build",
  "preview": "npm run build -w trick-or-test && vite preview",
  "test": "npm run build -w trick-or-test && vitest run"
}
```

(The `build` script's `tsc --noEmit` step is shown only as an example of what follows the engine build; the exact tail of each script is an implementation choice.) Resolution still goes through the package export and the built `dist/`, as decided above; the script prefix only guarantees that `dist/` exists and is current. `tsc -b` is incremental, so a repeat run with no engine change is fast.

Interplay with Requirement 12.12: that criterion obliges the commit that adds `dev`, `build` or `preview` to add each script to the commands table of `.kiro/steering/tech.md`. Requirement 12.15 adds the engine-first behaviour, so the same rows of that table must say that the command builds the engine first. `tech.md` has no row for a per-workspace `test` script; the root `npm test` row is unchanged, so the viewer `test` script needs no `tech.md` entry under 12.12 and the engine-first prefix on it is covered by Requirement 12.15 alone.

The root `npm run check` is unaffected: its `typecheck` step runs `tsc -b`, which builds the engine before `npm test` runs. The viewer's Vitest project is also picked up by the root `npm test` (Requirement 12.6), which is `vitest run` and does not call the viewer's `test` script. A bare root `npm test` on a fresh checkout, before any build, is therefore not covered by this decision; the supported entry points on a fresh checkout are `npm run check` and the four viewer scripts.

### Component responsibilities

| Module | Exports | React? |
| --- | --- | --- |
| `loader/recognise.ts` | `recognise(text: string): FileKind \| { kind: "invalid-json"; error: string }` | No |
| `loader/parse.ts` | `parseFile(kind: FileKind, text: string, fileName: string): Result<ParsedFile, LoadError>` | No |
| `loader/join-run.ts` | `joinRun(files: ParsedFile[]): Result<RawRun, LoadError>` | No |
| `loader/run-model.ts` | `buildRunModel(raw: RawRun): RunModel` | No |
| `loader/file-reader.ts` | `readFiles(files: File[]): Promise<ParsedFile[]>` (enforces the 50 MB limit before reading, Requirement 1.11) | No (uses `FileReader`, not React) |
| `loader/fetch-demo-run.ts` | `fetchDemoRun(which: "before" \| "after", baseUrl: string): Promise<Result<RawRun, LoadError>>` | No |
| `bestiary/species.ts` | `speciesOf(mutatorName: string, isSpecMutant: boolean): Species` | No |
| `bestiary/state.ts` | `deriveState(input: StateInput): CreatureState \| "not-counted"` | No |
| `bestiary/counts.ts` | `computeHeadlineCounts`, `computeKillClassCounts`, `computeSpeciesLegend`, `computeCoverageView` | No |
| `bestiary/creature.ts` | `creature(species: Species, seed: string, state: CreatureState \| "not-counted", mutant: CreatureMutant): string` | No |
| `bestiary/glyph.ts` | `glyphFor(species: Species, original: string \| undefined, replacement: string \| undefined): string` | No |
| `bestiary/escape-xml.ts` | `escapeXml(s: string): string` | No |
| `bestiary/Creature.tsx` | `<Creature mutant seed state species />` | Yes — the only place `creature()`'s output reaches the DOM |
| `plain-view/sort.ts` | `sortRows(rows: PlainRow[], column: ColumnId, direction: "asc" \| "desc"): PlainRow[]` | No |
| `router/use-hash-route.ts` | `parseHashRoute(hash: string): Route` (pure) + `useHashRoute()` (React hook wrapping it with `useSyncExternalStore`) | Hook is React; `parseHashRoute` is not and is tested directly |
| `screens/*.tsx` | One component per screen | Yes |

### Routing

`Route` is a discriminated union: `{ kind: "landing" }`, `{ kind: "demo", which: "before" | "after" }`, `{ kind: "specimen", mutantId: string }`, `{ kind: "hunt" }`, `{ kind: "plain" }`, `{ kind: "verdict" }`. `parseHashRoute` maps `#/demo/before`, `#/demo/after`, `#/mutant/<id>`, `#/hunt`, `#/plain`, `#/verdict`, `""`/`"#/"` and anything else (→ `landing`, Requirement 11.7). `useHashRoute` subscribes to `window.hashchange` through `useSyncExternalStore` so a reload re-parses `location.hash` fresh (Requirement 11.8) — no route state is persisted outside the URL (Requirement 11.9). `App.tsx` matches the route: `demo` triggers `fetchDemoRun` and discards any in-memory `RunModel` on every route that is not `demo` on reload, matching Requirement 11.8's "discard the loaded Run" rule for non-demo routes. `plain` with no `RunModel` triggers the same load of the `before` Demo_Run through the same effect, with the same notice and the same load error, but leaves the hash on `#/plain` instead of setting `#/verdict` (Requirement 11.10).

Vite's `base` is set to `/trick-or-test/` in `vite.config.ts` (Requirement 12.3); the demo fetch path is built from `import.meta.env.BASE_URL + "demo/..."` so it resolves correctly both in dev and under the Pages path, satisfying "fetch every file of the selected Demo_Run from the same origin under `/trick-or-test/demo/`" in production while still working with Vite's dev server base.

## Data Models

All domain types and zod schemas are imported, not redefined: `ReportMutant`, `MutationTestingReport`, `Verdict`, `CriterionCoverage`, `HistoryRecord`, `MutantId`, `CriterionId`, `Species`, `MutantStatus` (report-level: `ReportStatus`), `CoverageStatus`, `KillClass`, `VerdictWitness` from `trick-or-test/report` (`packages/engine/src/report/index.ts`).

Sources of the Specimen_Screen data (Requirements 7.3, 7.4, 7.12): the Criterion text is the optional `text` of the `CriterionCoverage` entry whose `criterion` equals the Mutant's `requirement`. The witness input and expected value come from `verdict.witnesses[mutantId]` (`args`, and `expected` or `expectedError`). The Mutant's value is the optional `mutatedOutcome` of that same `VerdictWitness`, a `WitnessOutcome` of kind `value`, `error`, `timeout` or `no-outcome`. All three fields are optional, so older verdicts parse. When the Criterion, its `text` or `mutatedOutcome` is absent, the screen omits that part and invents nothing. The pure view model lives in `src/screens/specimen/specimen-view.ts`; `Specimen.tsx` only renders it.

Viewer-local types, defined in `apps/viewer/src/loader/run-model.ts` and `src/bestiary/`:

```ts
// loader/run-model.ts
export type RunModel = {
  report: MutationTestingReport;
  verdict: Verdict | undefined;
  history: HistoryRecord[]; // already ordered per Requirement 1.4
  ignoredVerdictEntryCount: number; // Requirement 1.10
  mutants: Mutant[]; // every report mutant, joined
};

export type Mutant = {
  id: string;
  file: string;
  location: ReportLocation;
  mutatorName: string;
  reportStatus: ReportStatus;
  statusReason: string | undefined;
  original: string | undefined; // from file.source + location, when derivable
  replacement: string | undefined;
  requirement: CriterionId | undefined;
  verdictEntry: MutantResult | undefined; // present only when a Verdict_File joined this id
  species: Species; // derived once, memoised on the Mutant (Requirement 4.9)
  state: CreatureState | "not-counted"; // derived once (Requirement 4.*)
};

// bestiary/state.ts
export type CreatureState = "survivor" | "killed" | "in-the-dark" | "ghost";

// bestiary/creature.ts
export type CreatureMutant = {
  file: string | undefined;
  line: number | undefined;
  glyph: string; // already computed by glyphFor, pre-escape; creature() escapes it
};

// plain-view/sort.ts
export type ColumnId = "id" | "species" | "state" | "status" | "requirement" | "file" | "line" | "killClass";
export type PlainRow = {
  mutantId: string;
  species: Species;
  stateLabel: string; // "survived" | "killed by <test>" | "no test runs this code" | "ghost, not counted" | "not counted"
  status: ReportStatus;
  requirement: CriterionId | undefined;
  file: string;
  line: number;
  killClass: KillClass | undefined;
};

// loader/parse.ts
export type LoadError = {
  fileName: string;
  message: string;
  line?: number; // 1-based, History_File errors only; counts blank lines
  fieldPaths?: string[];
  truncatedCount?: number;
};
export type FileKind = "mutation-report" | "verdict" | "history" | "unknown";
```

`Mutant.species` and `Mutant.state` are computed once in `buildRunModel` (not per render), so every screen reading the same `RunModel` sees identical values — this is what makes Requirement 4.11 ("identical numbers for the same Run") structurally true rather than something each screen must separately get right.

### History_File format: JSON Lines

**Decision** (engine contract): the engine writes history as JSON Lines to `history.jsonl`. Each line is one `HistoryRecord` serialised as JSON on a single line, and each run appends exactly one line. Append-only writing keeps diffs readable (one added line per run). The engine's `historyRecordSchema` (`packages/engine/src/core/report.ts`) validates one line. The viewer accepts the file under any name, because recognition is by content (Requirement 1.6).

**Recognition rules** (`loader/recognise.ts`), applied in this order of precedence:

1. If the whole text parses as one JSON document with the shape of a Mutation_Report or a Verdict_File, the file is that kind and is never tested as a History_File. A single-line JSON file that validates as a mutation report or verdict is therefore never a History_File. A Mutation_Report or Verdict_File never validates as a `historyRecordSchema` line anyway, because the schema is a strict object, so the order only decides which error is shown for a broken file.
2. Otherwise the text is split on `\n`, with `\r` before it ignored. Blank lines (empty or whitespace-only) are ignored, and a trailing newline is fine. The file is a History_File when at least one non-empty line parses as JSON and validates with `historyRecordSchema`.
3. Otherwise the file is not recognised. A file with zero non-empty lines (zero bytes, or whitespace only) is never a History_File; it is rejected with an error naming the file and stating that it is empty (Requirement 1.14). Any other unrecognised file gets the invalid-JSON error or the "Mutation_Report required" error (Requirements 1.7, 1.9).

Rule 2 is looser than "every non-empty line validates" on purpose. If recognition required every line to validate, a History_File with one bad line would fall through as unrecognised and the user would never see which line is wrong. With rule 2, one valid line is enough to recognise the file as history, and the parse step then judges every line.

**Parse rules** (`loader/parse.ts`): every non-empty line must parse as JSON and validate with `historyRecordSchema`. The first line that fails rejects the whole file. The error names the file, the 1-based line number counted over all lines including blank ones, and either the JSON parse failure or the failing field paths of that line (up to 10, then the count of further failures), as in Requirement 1.8. The previous Run_Model stays unchanged (Requirement 1.13). No partial history is ever kept.

Consequence for the Hunt_Screen: a History_File always holds at least one record, so an empty history list in the Run_Model always means that no History_File was loaded. The Hunt_Screen shows one message, "no history was loaded", for both Requirement 8.8 and 8.10, and each criterion has its own unit test on the screen.

If the engine later changes the format, only `loader/recognise.ts` and `loader/parse.ts` change; `join-run.ts` and everything downstream consume `HistoryRecord[]`.

### Lock_Log format — assumption

The format of the Lock_Log is explicitly out of scope of this spec (owned by the agent-guard spec, per the requirements' Introduction and Requirement 8.6/8.7). Requirement 8.6 only requires that *if* one is loaded, blocked attempts show on the Hunt_Screen timeline in `--amber` labelled "blocked", and 8.7 requires the Hunt_Screen to work with no error when none is loaded. **Assumption**: until the agent-guard spec defines and ships a Lock_Log schema, `loader/recognise.ts` has no `FileKind` for it and the Hunt_Screen's "blocked" rendering path is implemented against a minimal local type (`{ time: string; file: string }[]`) behind a feature-detecting loader branch, so it is additive and does not block this spec. This is flagged as an open point rather than a numbered requirement because Requirement 8 never defines the Lock_Log's shape.

## Creature Generator design

`creature(species, seed, state, mutant)` in `src/bestiary/creature.ts` is the one function `dangerouslySetInnerHTML` is ever given (see Error Handling for why that is safe).

**Seeded PRNG.** The `seed` argument is the mutant id string. `creature()` hashes it with a small deterministic string hash (e.g. a 32-bit FNV-1a, computed inline — no dependency, pure arithmetic) into a `uint32`, then drives a seeded PRNG (`mulberry32`, a well-known one-line generator) from that integer. No `Math.random()`, no `Date`, matching Requirement 5.3. Hashing the id rather than requiring a pre-hashed number means every call site can pass the mutant id directly.

**Per-species fixed topology.** `creature.config.ts` holds, per `Species`, an ordered list of element descriptors (`{ kind: "curve" | "limb" | "eye" | "pattern-shade", baseControlPoints: [...] }`) — the same count and sequence of elements for every seed of that species (Requirement 5.5). The PRNG only perturbs each control point by up to 8% of the fixed `viewBox` width (Requirement 5.4); it never adds, removes or reorders elements. This is what keeps a species recognisable across seeds while still testable as a count-and-kind-sequence invariant (see Correctness Properties, Property V2's scope note).

**State rendering.** A `stateStyle(state)` lookup returns stroke width, fill, opacity and dash-array, implementing the four rows of `bestiary.md`'s States table directly: survivor is full ink + lit eyes; killed is bones only at half survivor stroke width, no fill, no eyes; in-the-dark is a single-colour filled silhouette with no eye elements; ghost is a dashed, unfilled outline at exactly opacity `0.4`. `"not-counted"` is not a `CreatureState` and `creature()` is never called for it — the caller (`Mutant.state === "not-counted"`) renders no creature, matching Requirement 4.8.

**Glyph rule.** `glyphFor(species, original, replacement)` (`bestiary/glyph.ts`) implements the per-species "glyph shown" column of `bestiary.md`'s Species table: Borderling shows the comparison operator token found in `replacement`; Miscount shows the arithmetic/update/unary/assignment operator token; Two-Face shows `&&`, `||`, `true` or `false`; Hollow shows `{}`, `[]` or `""`; Impostor shows the swapped call name pair (e.g. `min → max`); Oathbreaker shows the criterion id; Unclassified shows `?`. When `original`/`replacement` are both `undefined` or empty, `glyphFor` returns `"?"` regardless of species (Requirement 5.15). `creature()` always escapes the returned glyph with `escapeXml` before writing it into the SVG text node.

**Escaping.** `escape-xml.ts` exports one function, `escapeXml`, replacing `&→&amp;`, `<→&lt;`, `>→&gt;`, `"→&quot;`, `'→&#39;`, applied to every string `creature()` writes into the output: the glyph, the file path, and the `<title>` text (Requirement 5.14). No other escaping function exists in the codebase; this is the single implementation V11 tests against.

**Fixed `viewBox`.** One constant, `VIEW_BOX = "0 0 200 200"` (exact numbers are an implementation choice, not copied from `.trickortest/design/project/`, per Requirement 12.13), used for every species, seed and state (Requirement 5.4, 5.6).

**Missing-value fallbacks.** When `mutant.file` or `mutant.line` is missing (a Plain_Stryker_Report's mutant with no location, or any mutant lacking one), the `<title>` text becomes `"<Species>, <state>: unknown location"` instead of interpolating `undefined` (Requirement 5.6, 5.15, 5.16 — see Property V2). When the glyph is unavailable, `glyphFor` already returns `"?"` so `creature()` never has to special-case an empty glyph string at the call site.

**`role="img"` and `<title>`.** The generated root element is always `<svg role="img" viewBox="0 0 200 200" ...><title>...</title>...</svg>`; the title's text content is built from the (already-decided) file/line or the `"unknown location"` fallback and is escaped like every other text value.

## Fonts

**Decision: take both fonts from the `@fontsource` npm packages and let Vite bundle them. Nothing is downloaded by hand, and nothing is placed in `public/fonts/`.**

| Font | Package | Version | Published | Licence |
| --- | --- | --- | --- | --- |
| IM Fell English | `@fontsource/im-fell-english` | 5.3.0 | 2026-07-19 | OFL-1.1 |
| JetBrains Mono | `@fontsource/jetbrains-mono` | 5.3.0 | 2026-07-19 | OFL-1.1 |

The package names, versions and publish dates were read from the npm registry with `npm view <package> time` on 2026-11-25, which makes both versions more than 14 days old on that date (Requirement 12.4). The 14-day rule is evaluated on the day the dependency is added, so the install step re-checks the date and takes the newest version that satisfies it. Both go in `dependencies` of `apps/viewer/package.json` as exact versions, and the commit body states the reason for each (Requirement 12.5). `tech.md` asks for confirmation before a new runtime dependency in the viewer; the decision that introduces these two packages is that confirmation.

**Import through Vite.** `src/fonts/fonts.ts` imports `@fontsource/im-fell-english/latin-400.css`, `@fontsource/jetbrains-mono/latin-400.css` and `@fontsource/jetbrains-mono/latin-700.css`. These files exist in the packages (checked in the 5.3.0 tarballs). Each declares `@font-face` with `font-display: swap` and `src: url(./files/….woff2) format('woff2'), url(./files/….woff) format('woff')`. Vite resolves those `url()` references, emits the font files into `assets/` with hashed names, and rewrites the URLs under the configured `base`, so the fonts are served from the app's own origin at `/trick-or-test/assets/…` (Requirement 10.3, 12.3). Only the Latin subset is imported, to keep the bundle small. Vite emits both the `.woff2` and the `.woff` file of each face, because both are referenced in the CSS; browsers fetch only the first format they support. No `@import` of a remote stylesheet and no `<link>` to a font CDN exists anywhere, which keeps the font-CDN ban (Requirement 10.3, 12.11).

**Fallback.** The `font-family` stacks stay `"IM Fell English", Georgia, serif` and `"JetBrains Mono", ui-monospace, monospace`. `font-display: swap` shows the fallback at once and swaps when the font arrives, and a failed font request leaves the fallback in place (Requirement 10.12).

**Licence texts.** Both packages ship a `LICENSE` file at the package root (checked in the 5.3.0 tarballs: it holds the SIL Open Font License 1.1 with the font's copyright line) and export it as `./LICENSE`. `src/fonts/licences.ts` imports each one with Vite's `?raw` suffix: `import fellLicence from "@fontsource/im-fell-english/LICENSE?raw"` and the same for `@fontsource/jetbrains-mono`. `FontLicences.tsx` renders the two texts in a `<details>` element on the Landing_Screen, one per font, headed by the font name. The licence text is part of the JS bundle, so it ships with the built app on the same origin, and the user can read it in the page.

Why `?raw` instead of `?url`: an asset imported with `?url` is emitted as `LICENSE-<hash>` without an extension, which GitHub Pages serves as a download instead of text. `?raw` needs no build step, no Vite plugin and no file copied by hand, and the text cannot drift from the installed package version. A copy step into `dist/` was rejected because it adds a build script that must be kept in sync with the package layout. Each text is about 4.5 KB.

## Visual design (Requirement 13)

Every screen worked and was tested before this section, but the layout was never specified, so the first run in a real browser showed unstyled text, a Verdict page about 80,000 px tall (each creature stretched to the full column width of about 1,280 px) and a bare list of counts. The cause is one missing rule: a creature SVG has a `viewBox` but no size, so it fills its container. This section defines the layout, the sizes and the checks that keep it from regressing.

**Source of the values.** The numbers come from the reference in `.trickortest/design/project/`: `Main.dc.html` (header, intro, species grid, palette), `Verdict.dc.html` (run bar, seals, who-killed-them panel, buttons) and `Specimen.dc.html` (breadcrumb, plate, promise, change, witness, tests). They are written once, as custom properties and rules in `src/styles/`, and nowhere else. The reference's CDN fonts (replaced by the `@fontsource` packages), gradients, glows and turbulence filter (excluded by Requirements 5.12 and 10.9) and its 12 to 13 px text (raised to 14 px by Requirement 10.4) are not taken.

### Style sheets

```text
src/styles/
  tokens.css     six colour tokens (unchanged) + Surface_Tokens + type scale + spacing + creature sizes
  base.css       reset, body, headings, links, focus ring, .visually-hidden, scrollbars (10.13)
  layout.css     .page, .page__header, grids, flex rows, narrow-screen rules, .table-scroll
  controls.css   .button, .button--primary, .button--secondary, .file-picker, .drop-zone
  screens.css    landing, headline, seal, who-killed, strays, legend, specimen, hunt, plain
  motion.css     unchanged
```

`tokens.css` adds `--rule`, `--panel`, `--plate`, `--bone-dim`, `--ghost` (values in Requirement 13.1), the scale `--text-body: 0.9375rem`, `--text-small: 0.875rem`, `--text-h2: 1.75rem`, `--text-h3: 1.625rem`, `--text-title: clamp(2.25rem, 5.2vw, 4.5rem)`, and the spacing `--page-max: 80rem`, `--page-pad: 1.5rem`, `--section-gap: 2.5rem`. Existing rules in `layout.css` (`.app`, `.grid`, `.flex`, `.table-scroll`, narrow-screen block) are kept where they still apply and extended; no existing selector is removed unless no source file uses it.

### Page frame

`ScreenFrame` renders one structure for every screen:

```text
.page                       max-width var(--page-max), margin 0 auto, padding 2rem var(--page-pad) 4rem
  header.page__header       display flex, wrap, gap 1rem, border-bottom 1px solid var(--rule), padding-bottom 1rem
    p.page__mark            "Trick or Test", 0.875rem, uppercase, letter-spacing 0.18em, --mist
    h1.page__title          IM Fell English 400, var(--text-title), line-height 1.04
    nav.page__nav           links with a gap of 0.75rem, aria-label "Screens"
  main.page__main           display grid, gap var(--section-gap)
```

`ScreenFrame` takes the Screen_Title as a prop and keeps `SCREEN_NAMES` for the document title only, so the document title still contains the screen name (Requirement 10.11) while the `<h1>` uses the product's words (Requirement 13.6). The titles are built by one pure function, `screenTitle(screen, input)` in `src/app/screen-title.ts` (no `react` import): the Verdict title comes from `computeHeadlineCounts` (surviving Spec_Mutants), the Specimen title from the Mutant's Species. The Landing title is a constant string in that file, and the Landing source still contains no count (Requirement 3.6).

The root element of `ScreenFrame` carries a non-visible `data-screen` attribute holding the screen id, one of the keys of `SCREEN_NAMES` (`landing`, `verdict`, `specimen`, `hunt`, `plain`), so tests and tools identify the screen without relying on the `<h1>` (Requirement 13.6).

### Screen layouts

| Screen | Structure (top to bottom) |
| --- | --- |
| Landing | `.page__header` with the intro paragraph (`.landing__intro`, max-width 26rem) in the header row; `.landing__pitch`; `.landing__demos` (flex, wrap, gap 0.75rem) with two `.button` links; the privacy statement; `.drop-zone` with the picker as `.button`; `FontLicences` in a `<details>` |
| Verdict | `.run-bar` (mark + the facts the Verdict_File has, each omitted when absent); `.verdict__lead` (max-width 47.5rem); `.headline__counts` (grid of four `.count` figures); `.verdict__columns` (flex wrap: `.verdict__seals` with `flex: 999 1 560px`, `.who-killed` with `flex: 1 1 360px`); `.verdict__actions` (two buttons); `.strays-strip`; `.species-legend` |
| Specimen | `.breadcrumb`; `.specimen__columns` (flex wrap, gap 2.5rem: `.specimen__plate` `flex: 1 1 380px`, `.specimen__details` `flex: 999 1 560px`); sections `.specimen__promise`, `.specimen__change`, `.specimen__witness` (grid of three, one column under 768 px), `.specimen__tests` |
| Hunt | `.hunt__timeline` (ordered list, left rule), entries as cards |
| Plain view | state counts line, `.table-scroll` with the table, sort buttons in headers |

A flex child that holds text or an SVG gets `min-width: 0`, as the existing `.app > *` rule already does for grids; this is what stops a wide child from forcing a horizontal scroll at 375 px.

The Landing drop zone keeps the native `<input type="file">` with the `hidden` attribute, so it is out of the tab order and the accessibility tree. A real `<button type="button" class="button">Choose files</button>` is the only tab stop and the accessible picker (Requirement 3.5); its click handler calls `click()` on the input through a ref. The button takes the normal `.button` focus ring, and `.drop-zone[data-dragging="true"]` sets the `--amber` border.

### Creature sizes

The Creature_Generator stays unchanged: it returns an SVG with a `viewBox` and no size, so Requirements 5.2 and 5.18 still hold byte for byte. The size is added at the edge, by one pure function.

```ts
// bestiary/creature-sizes.ts (pure)
export const CREATURE_SIZES = {
  sealDrawing: 64,
  sealCreature: 56,
  panelList: 48,
  straysStrip: 56,
  speciesLegend: 96,
  huntEntry: 48,
  specimenPlate: 320,
} as const;
export type CreaturePlace = keyof typeof CREATURE_SIZES;

// bestiary/with-size.ts (pure)
export function withSize(svg: string, size: number): string; // sets width and height on the root <svg> tag only
```

`Creature.tsx` takes a required `place: CreaturePlace` prop (a missing place is a type error, so no call site can forget it), computes `withSize(creature(...), CREATURE_SIZES[place])` and inserts the result. The Seal drawing component uses `sealDrawing` the same way. `withSize` replaces or inserts `width` and `height` in the first start tag only and returns the input unchanged when it has no root `<svg>` start tag, so it never throws.

CSS keeps each creature inside its container:

```css
.creature svg, .seal__drawing svg { max-width: 100%; height: auto; }
```

The `width` and `height` attributes give the intrinsic size and the CSS only ever scales down. With `viewBox` present, `height: auto` keeps the aspect ratio. In the worst case on this page, a Run with 60 strays at 56 px with a 0.75rem gap wraps into rows and takes about 12 rows of 68 px, instead of 60 rows of 1,280 px.

### Static and DOM checks

All four run in the viewer's Vitest project, in new files (committed tests are sealed).

1. **Class rule check** (`test/styles/class-rules.test.ts`, node environment): read every `.ts` and `.tsx` file under `src/`, extract class names from `className="..."` and from string literals inside `className={...}` expressions, split on spaces, and assert each name appears in a selector of a file in `src/styles/` (a regex over `\.<name>` followed by a non-identifier character). To keep this extraction reliable, source files write class names as string literals, with at most a conditional between two literals. Also asserts the reverse is not required: unused CSS is allowed.
2. **No inline style check** (`test/styles/inline-style.test.ts`): scan `src/` for `style=` and `style={`. Each match must sit on a line directly after a `// runtime-style: <value>` comment (or the JSX equivalent `{/* runtime-style: <value> */}`), and the file list of matches is asserted to be exactly the Specimen eye rotation and the who-killed-them bar width.
3. **Creature size check** (`test/ui/creature-sizes.test.tsx`, jsdom): render each screen with the fixtures, find every `svg`, and assert numeric `width` and `height` attributes equal to the value of `CREATURE_SIZES` for the nearest ancestor with a place class (`.seal__drawing`, `.seal__survivors`, `.who-killed__list`, `.strays-strip`, `.species-legend`, `.hunt__entry`, `.specimen__plate`), none above 320.
4. **Layout rule check** (`test/styles/layout-rules.test.ts`): read the CSS and assert the frame (`.page` has `max-width` and horizontal padding), the narrow-screen rules (the grids named in Requirement 13 collapse to one column under 768 px, `.table-scroll` has `overflow-x: auto`, no rule sets `width` above `100%` or a `px` width above 320 on a creature container), the focus ring, and that every rule that sets `font-size` uses a value of 14 px or more (a parser over the token values and the literals).

jsdom does not lay out, so criterion 13.21 (no sideways scroll at 375 px) is checked in a real browser during the final checkpoint, not by a test: open the built viewer, set the viewport to 375 px, and compare `document.documentElement.scrollWidth` with `clientWidth` on each route with the demo runs. The static checks above are the regression guard for the rules that make that true.

## Demo runs (Requirement 14)

### Names

The engine writes `mutation-report.json`, `verdict.json` and `history.jsonl` (`reports/` holds the same three names). `loader/fetch-demo-run.ts` is changed in its file table only: `{ name: "mutation-report.json", kind: "mutation-report" }`, then `verdict.json`, then `history.jsonl`. Everything downstream is unchanged, and the fixtures under `test/fixtures/` keep their own hand-written names (they are test data, not engine output).

Older tests that stub `fetch` by the file name `report.json` (`test/loader/fetch-demo-run.test.ts`, `test/screens/Landing.test.tsx`, `test/App.test.tsx`, `test/ui/cross-cutting.test.tsx`) are sealed and will fail under the new names. They guard behaviour that Requirement 14.1 replaces. The implementing task does not edit them: it follows `no-fake-tests.md` (report the conflict to the user, and add the new tests in new files) and the user decides how to retire the old ones.

### The script

`npm run demo` runs `scripts/demo.ts` (`node scripts/demo.ts`, like `npm run guard`). The generator runs the built CLI (`packages/engine/dist/cli/main.js`) with node, never through npx, so it cannot resolve a package from the npm registry. The script is an imperative shell around one pure planner:

```mermaid
flowchart LR
    Plan["planDemo(root): Step[] (pure)"] --> Run["runSteps (shell: spawn, copy, remove)"]
    Run --> M1["trick-or-test measure ... before"]
    Run --> Copy["copy examples/pricing -> .trickortest/demo-after"]
    Copy --> M2["trick-or-test measure ... after"]
```

`planDemo` returns an ordered list of steps (`build`, `clean`, `measure`, `copy`, `remove`) as data, so that the order and the arguments are tested without running the engine. The steps:

1. `build`: `npm run build -w trick-or-test`.
2. `clean`: remove the three files in `apps/viewer/public/demo/before/` and `.../after/` if present, so a second run gives the same files.
3. `measure` (before): `trick-or-test measure --project examples/pricing --spec cart-pricing --output apps/viewer/public/demo/before`.
4. `copy`: copy `examples/pricing` to `.trickortest/demo-after/`, leaving out `node_modules`, `reports`, `.stryker-tmp` and `.trickortest`. The copy sits two levels under the repository root like the original, so `specDir: "../../.kiro/specs"` in its `trickortest.config.json` still resolves and node still finds the root `node_modules`. Then copy the Guard_Test from `scripts/demo/after/guard-7.4.test.ts` into `.trickortest/demo-after/extra/`, and write the copy's `vitest.config.ts` from `scripts/demo/after/vitest.config.ts`, which differs from the example's only in `include: ["test/**/*.test.ts", "extra/**/*.test.ts"]`. These two writes happen in the throwaway copy, never in `examples/pricing/`.
5. `copy` (history): copy `apps/viewer/public/demo/before/history.jsonl` to `apps/viewer/public/demo/after/history.jsonl`. The engine appends exactly one line and keeps earlier lines byte for byte (`writeReports`), so the "after" history holds the "before" record followed by the "after" record, and `newlyKilledIds` of the second is computed against the first.
6. `measure` (after): `trick-or-test measure --project .trickortest/demo-after --spec cart-pricing --output apps/viewer/public/demo/after`.
7. `remove`: delete `.trickortest/demo-after/` (also in a `finally`, so a failed run leaves nothing behind).

All paths are relative to the repository root, so no absolute path reaches an output file. The engine records paths relative to the project root (the copy's root for "after"), and the structural test of task 14.4 checks for leaks.

### The Guard_Test

`scripts/demo/after/guard-7.4.test.ts` is an example test that imports the example's pricing function through `../src/...`, which resolves in the copy and is never collected in place. The root Vitest configuration therefore excludes `scripts/demo/after/**`. It builds carts whose discounts could push a Breakdown field below zero (a coupon larger than the subtotal, a bulk discount with a fixed coupon) and asserts that every cent field is zero or more, with names starting `7.4`. Its expected values are literals worked out from the `cart-pricing` requirement 7.4, and it is checked to kill `oath-7.4-negative-discount-allowed` by the "after" run itself. The example's `test/` folder, its `vitest.config.ts` and `src/` stay byte-identical, as `structure.md` requires.

### Committed output

`apps/viewer/public/demo/{before,after}/` each hold `mutation-report.json`, `verdict.json` and `history.jsonl`. They are generated by `npm run demo`, committed, and listed with the other generated files under "Never edit by hand". The viewer's own tests keep using fixtures (Requirement 2.6). The one test that reads the committed demo files (`test/demo/demo-files.test.ts`) checks structure only: three files per run, each valid for its schema, the "after" history has two lines with the first equal to the "before" line, `oath-7.4-negative-discount-allowed` is a survivor in "before", killed in "after" and in `newlyKilledIds` of the second record, and no file contains an absolute path. It asserts ids and names, not counts.

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: V1 — Deterministic creatures

For any species, seed and state, two calls to `creature(species, seed, state, mutant)` with the same arguments return byte-identical SVG strings.

**Validates: Requirements 5.2, 5.18**

### Property 2: V2 — Well-formed creatures

For any species, seed and state, including a missing file, line or glyph, `creature()` never throws, and its output parses as well-formed XML with exactly one root `<svg>` element that has the fixed `viewBox` and a `<title>` child, and every numeric coordinate attribute in the output is finite and lies inside the `viewBox` bounds (accounting for the 8% jitter bound).

**Validates: Requirements 5.4, 5.6, 5.15, 5.16**

*Scope note:* this property's XML parse also lets the test assert, for the same generated inputs, that the element-kind sequence (count and kind per Requirement 5.5's topology invariant) is identical across different seeds of the same species — folded in here rather than as a twelfth property, per the user's fixed V1–V11 list.

### Property 3: V3 — The glyph is present

For any mutant with a code change (a defined, non-empty `original` or `replacement`), the SVG `creature()` returns contains the escaped glyph text that `glyphFor(species, original, replacement)` computes for that species and change.

**Validates: Requirements 5.11, 5.14**

### Property 4: V4 — Species is total

For any string used as a mutator name, `speciesOf(mutatorName, isSpecMutant)` returns one of the seven `Species` values and never throws; for every mutator name listed in `bestiary.md`'s table, it returns the species of that row; and whenever `isSpecMutant` is `true`, it returns `"Oathbreaker"` regardless of the mutator name.

**Validates: Requirements 4.1, 4.2, 4.3**

### Property 5: V5 — State is total

For any `ReportStatus`, any `statusReason` string (or absence of one), and any presence or absence of a Verdict_File entry, `deriveState()` returns exactly one of the four `CreatureState` values or the literal `"not-counted"` — never a `CreatureState` value *and* `"not-counted"` for the same input, and never neither.

**Validates: Requirements 4.4, 4.5, 4.6, 4.7, 4.8, 4.9, 4.10, 4.12**

### Property 6: V6 — Counts are conserved

For any valid Run_Model, the Plain_View has exactly one row per `Mutant` in `RunModel.mutants`, and for every `CreatureState`, the count of mutants in that state in the Plain_View equals the count the Verdict_Screen headline shows for that state.

**Validates: Requirements 4.11, 6.1, 6.15, 6.16, 9.2, 9.8**

### Property 7: V7 — No false seal

For any Verdict_File whose coverage list contains a criterion with at least one `Survived` Spec_Mutant among its mutants, `computeCoverageView()` never reports that criterion's seal status as `"guarded"`.

**Validates: Requirements 6.3, 6.4**

### Property 8: V8 — Loading never crashes

For any text (valid JSON of any shape, JSON Lines with blank or malformed lines, an empty or whitespace-only string, or arbitrary characters) and any file name string, `recognise()` followed by `parseFile()` always returns a `Result` — either a successfully typed parsed file or a `LoadError` — and never throws. When the result is a `LoadError` for a History_File, it carries the file name and a 1-based line number that points at a non-empty line of the input.

**Validates: Requirements 1.6, 1.7, 1.8, 1.9, 1.12, 1.13, 1.14**

### Property 9: V9 — Hunt is ordered

For any non-empty array of `HistoryRecord`s (including records with equal `time` values), serialised as JSON Lines with arbitrary blank lines between records and either line ending, loading the text yields the same records, and the Hunt_Screen's timeline is sorted by `time` ascending, with records of equal `time` keeping their original relative order from the file, and the survivor count shown for each entry equals that record's `statusCounts.Survived`.

**Validates: Requirements 1.4, 1.12, 8.1, 8.3**

### Property 10: V10 — Sorting is a permutation

For any array of `PlainRow`s, any `ColumnId`, and any sort direction, `sortRows()` returns an array containing the same multiset of rows (by mutant id) as the input, and calling `sortRows()` again on the result with the same column and direction returns rows in the same order as the first sort.

**Validates: Requirements 9.3, 9.4, 9.5, 9.12, 9.13**

### Property 11: V11 — Escaping is safe

For any string used as a mutant's file path, glyph text, or id when building a creature, the SVG that `creature()` returns contains no unescaped occurrence of `&`, `<`, `>`, `"` or `'` originating from that string — every occurrence appears only inside its corresponding XML entity (`&amp;`, `&lt;`, `&gt;`, `&quot;`, `&#39;`).

**Validates: Requirements 5.14, 10.9, 12.9**

### Property 12: V12 — Sizing keeps the creature intact

For any species, seed, state and mutant, and for any size from the `CREATURE_SIZES` values, `withSize(creature(...), size)` is well-formed XML with one root `<svg>`, its root has `width` and `height` equal to `size`, removing those two attributes from it gives back exactly the string `creature()` returned, and `withSize` never throws, including for a string without a root `<svg>` start tag (returned unchanged).

**Validates: Requirements 13.18, 13.26**

## Amendment: Requirement 15 (defects on the public site) and Requirement 16 (browser tests)

This amendment adds the design for the two requirements added after the public site showed real
defects. It does not revisit any decision above, and it does not redesign a screen — the later
spec `bestiary-story` replaces the Landing, Verdict, Specimen and Hunt screens from approved
mockups. Everything here is additive: new files, new optional function parameters, and narrowly
scoped edits to non-sealed files (`ScreenFrame.tsx`, `PlainView.tsx`, `index.html`,
`tech.md`). No sealed test is edited.

### A1 — Requirement 15.1, 15.2: the 375 px overflow at `#/mutant/oath-7.4-negative-discount-allowed`

**Root cause.** `Specimen.tsx`'s change block renders the original and mutated source line inside
`.specimen__change > .specimen__line > pre` (`src/screens/Specimen.tsx`, the
`<pre data-line="original">`/`<pre data-line="mutated">` elements). `src/styles/screens.css`
gives `.specimen__change` `overflow-x: auto`, and `.specimen__line pre` is `white-space: pre;
overflow-wrap: normal` (correct, so the code does not wrap mid-token).

Measured in a real browser (build of commit `4a114d4`, route
`#/mutant/oath-7.4-negative-discount-allowed` opened from `#/demo/before`, viewport 375 px):

- The document scroll width is 485 px.
- `.specimen__details` is a grid. Its box is 328 px wide, but its one column is 469 px wide.
- The grid items are the `section.specimen__section` elements. Their computed `min-width` is
  `auto`, so the column cannot be narrower than the widest unbroken content, which is the `pre` of
  the code change (414 px).
- `.specimen__change` has `overflow-x: auto`, but its box is 467 px wide, so it never scrolls.
- With `.specimen__section { min-width: 0; }` added in the browser, the document scroll width is
  360 px, nothing is wider than the viewport, and `.specimen__change` scrolls inside its own box
  (326 px wide, 451 px of content).

The item that could not shrink is therefore a grid item, not a flex item. An earlier version of
this section named the flex ancestors `.specimen__line`, `.specimen__details` and
`.specimen__change`, which was the wrong element. The rules of task 16.1 stay in the style sheet
and are not enough alone. `.app > *, .grid > *, .flex > *` in `layout.css` sets `min-width: 0` for
`.app`/`.grid`/`.flex` children only, so it never reaches `section.specimen__section`. This is the
same class of bug Requirement 13's "flex child... gets `min-width: 0`" note already names for
`.app > *`, here on a grid item of the Specimen details.

**Fix (CSS only, no component change).** Task 16.1 added the rules below to `src/styles/screens.css`,
in the existing Specimen section (after `.specimen__line pre`, 13.15/13.16's block). Task 16.10 adds
`.specimen__section { min-width: 0; }`, the rule that makes the column shrink:

```css
.specimen__details,
.specimen__line,
.specimen__change {
  min-width: 0;
}
.specimen__change {
  overflow-x: auto; /* already present; restated so the rule group reads as one unit */
}
.specimen__line pre {
  max-width: 100%;
}
```

`min-width: 0` on `.specimen__section` lets the grid column shrink below the width of the `pre`,
and on the three ancestors lets each container shrink below its content's natural
width; `.specimen__change`'s existing `overflow-x: auto` then takes over and scrolls the `pre`
sideways inside its own box instead of widening the page. This matches Requirement 15.2 ("each
Code_Block ... SHALL NOT let the width of a Code_Block widen the document") directly: `Code_Block`
is defined in the requirements Glossary as "any block of preformatted code text", and
`.specimen__change`'s two `pre` elements are the only `Code_Block` instances rendered today — the
Specimen witness cards (`.specimen__card code`) hold `Inline_Code`-sized tokens, not blocks, so
they are addressed under A3/15.6 instead. No other screen renders a `pre` block as of this
amendment.

**Generalising past this one route.** The same pattern (`min-width: 0` on every flex or grid
item that contains a scrolling box, `overflow-x: auto` on the scrolling box, `max-width: 100%` on its
content) is the fix for 15.1's general claim ("every route ... no greater than the viewport
width"), not just the one cited route. A grep-based static check (new file,
`test/styles/overflow-containment.test.ts`) walks the parsed rules from
`test/styles/css-source.ts`'s `readStyleSheets`/`parseRules` and asserts: every selector that
appears as a `flex` or `grid` *container* in `screens.css` or `layout.css` whose children can hold
arbitrary loaded text (`.specimen`, `.specimen__change`, `.specimen__line`, `.specimen__details`,
`.seal__body`, `.who-killed`, `.verdict__seals`) has a matching `min-width: 0` rule either on
itself (as a child selector of its own parent) or is listed in a small allow-list of containers
that are already covered by `.app > *`/`.grid > *`/`.flex > *`. This is a static regression guard,
not a layout measurement; the actual pixel check at 375 px for the cited route and five others is
B1 (16.8), run in a browser.

### A2 — Requirement 15.3–15.5: the Oathbreaker glyph and the small-font rule, without changing sealed defaults

**Constraint.** `creature()` (`src/bestiary/creature.ts`), `glyphFor()` (`src/bestiary/glyph.ts`)
and `withSize()` (`src/bestiary/with-size.ts`) are exercised by sealed tests that fix their
*current* default behaviour byte for byte:

| Sealed test file | What it locks down | Why 15.3–15.5 would break it if the defaults changed |
| --- | --- | --- |
| `test/bestiary/creature.glyph.test.ts` (criterion id `5.11`) | `creature()`'s glyph for an Oathbreaker mutant is `glyphFor("Oathbreaker", original, replacement)` — the criterion-id regex match taken from the code text, not a separately-supplied id | Not broken. 15.3 applies only when the mutant carries a `requirement` id, and 15.4 keeps today's glyph (5.11, 5.15) for a Spec_Mutant without one. The test builds its mutants without `requirement`, and it calls `creature()` with four arguments, so no size floor applies. The new rule needs a new test file, not an edit of this one |
| `test/bestiary/glyph.test.ts`, `test/bestiary/creature.glyph.property.test.ts` | `glyphFor`'s pure contract: given `original`/`replacement` text, returns the per-species token or `"?"`; never takes a `requirement` id parameter | Not broken. `glyphFor` is not changed in signature, return type or behaviour. `creature()` keeps calling it for every case except an Oathbreaker with a `requirement` id (15.3) |
| `test/bestiary/escape.property.test.ts` | Every text value `creature()` writes is escaped, generated over arbitrary `original`/`replacement`/file strings only | Unaffected if the new input is also escaped the same way, but the test's generators do not cover a `requirement` field, so it would not catch a regression there — a new property test must |
| `test/bestiary/with-size.property.test.ts`, `test/bestiary/with-size.test.ts` | `withSize(svg, size)` sets `width`/`height` on the root `<svg>` and changes nothing else, for any string `creature()` can return today | Unaffected by 15.3 and 15.4 (no size change). The output without a glyph element (15.5) must still pass through `withSize` unchanged. The new property file R2 covers that case; the sealed file is not edited |
| `test/app/ScreenFrame*.test.tsx` | `ScreenFrame`'s header structure and nav, unrelated to creature sizing | Named here only because the "font size in px" computation in 15.5 depends on `CreatureSize`, which `ScreenFrame` does not touch — listed for completeness; this amendment does not need to touch `ScreenFrame` for A2 |
| `test/screens/verdict/SealGrid.design.test.tsx`, `test/screens/verdict/StraysStrip.design.test.tsx`, `test/screens/verdict/SpeciesLegend.design.test.tsx` | Assert a fixed glyph/creature count or shape for fixture mutants rendered at a specific `CreatureSize` | If any fixture mutant used by these tests is an Oathbreaker with a `requirement`, the glyph text they assert on changes under 15.3; checked below |
| `test/ui/creature-sizes.test.tsx` | Numeric `width`/`height` equal `CREATURE_SIZES[place]` for every rendered `<svg>` | Unaffected: the 15.5 size floor removes a child of the `<svg>`, not the `<svg>` itself or its size |
| `test/plain-view/columns.test.ts`, `test/screens/PlainView.test.tsx` | `PlainRow.stateLabel`/row shape, and the table's rendered `stateLabel` text | Not about glyphs; listed because A4 touches the same files — see that section, not here |

A scan of the fixture data used by `SealGrid.design.test.tsx`, `StraysStrip.design.test.tsx` and
`SpeciesLegend.design.test.tsx` (via `test/fixtures/load.ts` and the inline fixtures in
`test/screens/verdict/*.test.tsx`) found no Oathbreaker mutant among their survivors/strays whose
asserted glyph text is pinned to a value the code-text regex would produce; none of these three
files assert glyph *text* at all, only creature count, `data-seal`/`data-kind`, and size, so A2's
change is additive to their inputs and does not conflict. This was checked by reading each file's
fixture-building code, not by running the suite with a prototype change (no code is written in
this design phase).

**Decision: add one new optional field to `CreatureMutant` and one new optional parameter to
`creature()`, both defaulting to the current behaviour exactly.**

```ts
// bestiary/creature.ts — amended type, additive only
export type CreatureMutant = {
  file?: string | undefined;
  location?: { start: { line: number } } | undefined;
  original?: string | undefined;
  replacement?: string | undefined;
  /** 15.3: the Spec_Mutant's requirement id. Present only for a Spec_Mutant that has one. */
  requirement?: string | undefined;
};
```

`creature()`'s signature is unchanged (`creature(species, seed, state, mutant)`); the new field
rides on the existing `mutant` parameter, so no call site and no existing test that constructs a
`CreatureMutant` literal without `requirement` changes behaviour — `requirement` defaults to
`undefined`, and the function must special-case `undefined` to mean "fall back to the old
`glyphFor` call" to keep `creature.glyph.test.ts` passing unchanged.

Inside `creature()`, the glyph computation becomes (new logic, not sealed):

```ts
const glyphText =
  species === "Oathbreaker" && mutant.requirement !== undefined
    ? mutant.requirement // 15.3: the requirement id itself, verbatim
    : glyphFor(species, mutant.original, mutant.replacement) || "?"; // 5.11, 5.15, 15.4: as today
```

`glyphFor` has no `requirement` parameter and keeps its contract (it always returns a string,
pinned by `glyph.test.ts`). Routing the Oathbreaker case around `glyphFor`, only when
`requirement` is supplied, satisfies 15.3 without changing `glyphFor`. Every other species, and an
Oathbreaker without `requirement` (15.4), call `glyphFor` and produce the byte-identical output of
today, so the glyph is `?` when the code change is missing (5.15). That keeps
`creature.glyph.test.ts`, `creature.glyph.property.test.ts` and `escape.property.test.ts` green
unmodified. A Spec_Mutant without a `requirement` id never loses its glyph for this reason; the only
reason a glyph element disappears is the size floor below.

The `<text data-glyph="true" ...>` element is emitted unless the size floor of 15.5 applies:

```ts
const glyph = glyphTooSmall
  ? ""
  : `<text data-glyph="true" x="100" y="100" ...>${escapeXml(glyphText)}</text>`;
```

**15.5 — the 14px minimum applies to the glyph too.** The rendered font size, as 15.5 defines it,
is `(glyph font-size in viewBox units) * (CreatureSize in px) / (viewBox width in viewBox units)`.
The glyph's `font-size` attribute is the literal `14` (viewBox units, set in `creature.ts`'s glyph
template) and `VIEW_BOX.width` is `200` (`creature.config.ts`), so the rendered size in CSS pixels
is `14 * CreatureSize / 200 = 0.07 * CreatureSize`. Solving `0.07 * CreatureSize >= 14` gives
`CreatureSize >= 200`. Against the `CREATURE_SIZES` table (13.18): `sealDrawing` 64, `sealCreature`
56, `panelList` 48, `straysStrip` 56, `speciesLegend` 96, `huntEntry` 48, `specimenPlate` 320 — only
`specimenPlate` (320px) clears 200px; every other place renders the glyph below 14px today and
must suppress it under 15.5. This is the only reason a glyph element is omitted. `creature()` does
not know its own render size (`withSize` sets it after `creature()` returns), so `creature()` takes
the rendered size as an input. That keeps `creature` pure and self-contained: add one new optional
parameter.

```ts
// Additive: a 5th optional parameter. A call without it behaves exactly as today.
export function creature(
  species: Species,
  seed: string,
  state: CreatureState,
  mutant: CreatureMutant,
  renderSize?: number,
): string
```

Glyph emission becomes: `glyphTooSmall` is
`renderSize !== undefined && (14 * renderSize) / VIEW_BOX.width < 14` (i.e. `renderSize < 200`),
and the glyph element is omitted exactly then. When `renderSize` is omitted, the check is skipped,
so `creature()`'s output for every call that passes neither `requirement` nor a 5th argument is
unchanged. That keeps `creature.determinism.property.test.ts`,
`creature.well-formed.property.test.ts`, `creature.states.test.ts` and `creature.test.ts` green:
none of them pass a 5th argument.

I checked by reading the tests that no sealed test sees the floor through `Creature.tsx`: the only
tests that look for `data-glyph` are `creature.glyph.test.ts` and `escape.property.test.ts`, and both
call `creature()` directly with four arguments. No test under `test/**/*.tsx` mentions a glyph. If a
sealed test still fails once `Creature.tsx` passes the size, the task stops and reports the file and
the test name.

**Call-site migration (not sealed, so it is an ordinary edit, listed for completeness).**
`Creature.tsx` (`src/bestiary/Creature.tsx`) already knows its own `place: CreaturePlace` and
looks up `CREATURE_SIZES[place]` to call `withSize`; the same lookup is passed through as
`renderSize` to `creature()`:

```ts
// Creature.tsx, inside the render — additive, Creature.tsx is not sealed
withSize(creature(species, seed, state, mutant, CREATURE_SIZES[place]), CREATURE_SIZES[place])
```

`CreatureMutant.requirement` is populated by whichever call site builds the `mutant` object passed
to `<Creature>` — `Specimen.tsx`'s `view.mutant`, `CreatureLink.tsx`'s `mutant` prop, and the
`SealGrid`/`StraysStrip`/`SpeciesLegend` components that build a `CreatureMutant`-shaped value from
a `Mutant` (`src/loader/run-model.ts`'s `Mutant.requirement: CriterionId | undefined` already
holds exactly this value) — by adding `requirement: m.requirement` next to the existing
`file`/`original`/`replacement` fields at each construction site. This is a one-line, non-sealed
change per site; no new file is required for it, but it is listed here because the acceptance
criteria depend on it reaching `creature()`.

**New files for this behaviour (new tests only, sealed tests untouched):**

- `test/bestiary/creature.requirement-glyph.property.test.ts` — Property R2 (see the Correctness
  Properties addendum below).
- `test/bestiary/creature.requirement-glyph.test.ts` — example tests for 15.3 (an Oathbreaker with
  a `requirement` shows that id, verbatim and escaped, as the glyph, overriding whatever `glyphFor`
  would have found from the code text) and 15.4 (an Oathbreaker without `requirement`, and every
  other species, produce the same string as before: same glyph, `?` when the code change is
  missing).
- `test/bestiary/creature.glyph-size-floor.test.ts` — example tests for 15.5 at the boundary
  (`renderSize` 199 omits the glyph, 200 includes it, matching the `>= 200` derivation above), one
  test per non-`specimenPlate` place in `CREATURE_SIZES` showing the glyph is always absent at that
  size, and one test confirming `specimenPlate` (320) still shows it.

**Stop rule.** A2 needs no edit of a sealed test: 15.3 is gated by a new optional field, 15.4 keeps
today's output, and 15.5 is gated by a new optional parameter. If a sealed test still fails because
of the size floor, the task stops and reports the file and the test name. It does not edit the test
and does not change `glyphFor`.

### A3 — Requirement 15.6–15.8, 15.13: inline code in Criterion_Text

**New pure module: `src/text/inline-code.ts`** (no `react` import, mirrors the `loader`/`bestiary`
convention of keeping parsing separate from rendering).

```ts
export type TextPart = { kind: "text"; value: string } | { kind: "code"; value: string };

/** Splits `text` into plain-text and Inline_Code parts (15.6-15.8). Pure, never throws. */
export function splitInlineCode(text: string): TextPart[];

/** Inverse of splitInlineCode's concept, used only by the round-trip property (15.13):
 * joins the parts back into one string, wrapping every "code" part in one backtick on each side. */
export function joinInlineCode(parts: TextPart[]): string;
```

**Backtick_Run rule**, restating the requirements Glossary definition precisely as a regex: a
backtick, then one or more characters that are not a backtick (`content`), then the next backtick,
read left to right without overlap. Implemented as `/`([^`]+)`/g` applied to the raw text:

- Every match becomes one `{ kind: "code", value: content }` part.
- The text between matches (including before the first and after the last) becomes
  `{ kind: "text", value: ... }` parts, dropped when empty (start/end of string, or two adjacent
  Backtick_Runs with nothing between).
- A single backtick with no closing backtick before the end of the string, or a bare backtick
  adjacent to another bare backtick with empty content (`` `` ``, which the regex's `[^`]+`
  requires at least one non-backtick character to avoid matching, per "non-empty content" in the
  prompt's rule), is left as literal text — the regex does not match it, so it falls through to a
  `text` part unchanged. This is 15.7 ("IF a backtick ... does not belong to a Backtick_Run, THEN
  THE Viewer SHALL show that backtick as it is").
- No markdown or HTML inside either part is interpreted (15.8): `splitInlineCode` never calls
  anything that parses markup; the `text` parts are rendered as React text nodes (auto-escaped by
  JSX) and the `code` parts are rendered inside a `<code>` element as a text node, never via
  `dangerouslySetInnerHTML` — this keeps A3 outside the one `dangerouslySetInnerHTML` call site
  that Requirement 12.9's static check already restricts to `Creature.tsx`.

**React component: `src/text/InlineCode.tsx`** (the one `.tsx` file of this module; the plain
function stays in `inline-code.ts` with no `react` import, matching the `router/` precedent of
`parseHashRoute` versus `useHashRoute`):

```tsx
export function CriterionText({ text }: { text: string }) {
  return (
    <>
      {splitInlineCode(text).map((part, i) =>
        part.kind === "code" ? (
          // biome-ignore lint/suspicious/noArrayIndexKey: parts are never reordered after a render
          <code key={i}>{part.value}</code>
        ) : (
          <span key={i}>{part.value}</span>
        ),
      )}
    </>
  );
}
```

**Every place that shows a Criterion_Text must use `<CriterionText>` instead of interpolating the
raw string.** Found by searching the component tree for every read of a `CriterionCoverage.text` or
a `Criterion.text`-shaped value:

| File | Current code | Change |
| --- | --- | --- |
| `src/screens/verdict/SealGrid.tsx` (`.seal__text`) | `{entry.text === undefined ? null : <p className="seal__text">{entry.text}</p>}` | `<p className="seal__text"><CriterionText text={entry.text} /></p>` |
| `src/screens/verdict/SealGrid.tsx` (`.seal__reason`, skipped Criterion) | `<p className="seal__reason">{entry.reason}</p>` in the `skipped` case of `SealBody` | `<p className="seal__reason"><CriterionText text={entry.reason} /></p>` |
| `src/screens/Specimen.tsx` | `<blockquote className="specimen__promise">{criterion.text}</blockquote>` | `<blockquote className="specimen__promise"><CriterionText text={criterion.text} /></blockquote>` |

The Criterion_Text glossary term includes the reason of a skipped Criterion, so `.seal__reason` of
the `skipped` case uses `CriterionText` too. The `unrecognised` case of `SealBody` also writes
`.seal__reason`, but it shows `entry.rawStatus`, a status string and not a Criterion_Text, so it
stays plain text. These are the only three read sites: `src/bestiary/coverage.ts`'s `SealEntry.text` feeds only
`SealGrid.tsx` (confirmed by `grep` over `src/` — no other component imports `coverage.ts`'s
`SealEntry` type or `computeCoverageView`), and `src/screens/specimen/specimen-view.ts`'s
`SpecimenView.criterion.text` feeds only `Specimen.tsx`. The Hunt_Screen and Plain_View show no
Criterion_Text (Plain_View shows the `requirement` *id* only, per `plain-view/columns.ts`'s
`requirement: CriterionId | undefined` column), so they are out of scope for A3. Both edits are to
non-sealed files (neither appears in the sealed-test table of A2, and no existing test asserts the
literal DOM shape of `.seal__text` or `.specimen__promise` beyond `.textContent`, which is
unchanged by wrapping the same characters in `<span>`/`<code>` — checked against
`test/screens/verdict/SealGrid.test.tsx` and `test/screens/Specimen.test.tsx`, which both read
`.textContent`, not child element structure).

**Styling.** `<code>` inside `.seal__text` and `.specimen__promise` inherits the existing
`code { font-family: var(--font-data); ... }` rule from `base.css`; no new CSS is required for
15.6 itself. `.specimen__promise code` and `.seal__text code` may want a visually distinct
background in the later `bestiary-story` redesign; this amendment adds none, since it would be
decorative, not required by 15.6–15.8, and `bestiary-story` is explicitly where the screen look is
revisited.

### A4 — Requirement 15.9–15.11: Plain view state cell, no-break status words, current-page nav

**15.9 — state cell with `<details>`, `stateLabel` unchanged.** `PlainRow.stateLabel` (
`plain-view/columns.ts`) stays exactly the string it is today (`"killed by ${tests.join(", ")}"`
or `"killed"`), because `test/plain-view/columns.test.ts` and `test/plain-view/sort.test.ts` /
`sort.permutation.property.test.ts` assert this field's value and shape directly (shown in the
sealed-test table's last row in A2). 15.9 asks for a *different* rendering ("killed by N tests",
with the N names inside a closed `<details>`) only in the **table cell**, not in the row data
model. The fix is entirely inside `PlainView.tsx` (not sealed — it is a screen component, and
`test/screens/PlainView.test.tsx`/`PlainView.design.test.tsx` are checked below for conflicts),
reading the killing-test names from the same place `columns.ts` already reads them
(`m.verdictEntry?.killingTests`), independently of `stateLabel`.

New pure helper, `src/plain-view/state-cell.ts` (keeps `PlainView.tsx` itself thin and testable
without rendering):

```ts
export type StateCellView =
  | { kind: "plain"; text: string } // every state except killed-with-names
  | { kind: "killed-count"; count: number; names: string[] }; // 15.9

/** Pure: derives the Plain_View state-cell shape from a row's state and killing tests. */
export function stateCellView(row: PlainRow, killingTests: string[] | undefined): StateCellView;
```

`PlainView.tsx`'s row-building already has `run.mutants` available via `buildRows`'s input; the
component change passes `m.verdictEntry?.killingTests` alongside the existing `r` (`PlainRow`) when
rendering each cell — an edit local to the `rows.map` callback in `PlainView.tsx`, not to
`buildRows` or `PlainRow` itself. Checked against `test/screens/PlainView.test.tsx`: its existing
assertions read `within(row).getByText("not counted")` (line 154) and the four `count-*` test ids
(lines 166–170), none of which depend on the state-cell's internal markup, so adding a `<details>`
wrapper around the test names when `stateCellView` is `"killed-count"` does not conflict. No killed
row in the current fixture (`test/fixtures/load.ts`'s model, or the inline fixture in
`PlainView.test.tsx`) is asserted against literal "killed by" text in a way that a `<details>`
wrapper would break — the only "killed" assertion found is the `count-killed` *count*, not cell
text.

```tsx
// PlainView.tsx, inside the row map — replaces the `<td>{r.stateLabel}</td>` cell only
<td>
  {(() => {
    const view = stateCellView(r, mutantKillingTests.get(r.mutantId));
    if (view.kind === "plain") return view.text;
    return (
      <details>
        <summary>{`killed by ${view.count} test${view.count === 1 ? "" : "s"}`}</summary>
        <ul>
          {view.names.map((name) => (
            <li key={name}>{name}</li>
          ))}
        </ul>
      </details>
    );
  })()}
</td>
```

**15.10 — no-break status words.** New rule in `screens.css`'s existing `.table-scroll` block
(`test/styles/layout-rules.test.ts` and `class-rules.test.ts` already scan this file; the new rule
uses only existing selectors, so neither static check needs a change):

```css
.table-scroll td {
  white-space: nowrap;
}
```

This is broader than "the Status column and every column that holds a status word" as literally
read, but every `PlainRow` column value (mutant id, species, state label, status, requirement id,
`file:line`, kill class) is itself a short token or a `code`-like string with no natural break
point that would help readability, and `.table-scroll` already scrolls horizontally
(`.table-scroll { overflow-x: auto }` in `layout.css`), so `nowrap` on every cell is consistent with
Requirement 9's existing design ("no sideways page scroll; the table scrolls in its own
container") and avoids a column-by-column selector list that would need updating whenever a column
is added. The file-and-line column's value (`${r.file}:${r.line}`) is the only column with
potentially long content; it already relies on `.table-scroll`'s own scrollbar once `nowrap` is
in effect, which is the same containment pattern as A1.

**15.11 — Plain view's own nav entry as current page.** `ScreenFrame.tsx` (`src/app/ScreenFrame.tsx`)
already renders the entry as the requirement states it:

```tsx
<a href="#/plain" aria-current={screen === "plain" ? "page" : undefined}>
  {SCREEN_NAMES.plain}
</a>
```

I confirmed this by reading the file: the entry is a link to `#/plain` on every screen, and it has
`aria-current="page"` while `screen === "plain"`. No component change is needed. What is missing is
a visible cue other than colour. Today the current entry looks like every other link, because
`base.css` gives all links the amber colour and the default underline, and `a:hover` changes only
the colour.

The fix is one CSS rule, next to `.page__nav` in `src/styles/layout.css`, using tokens and no
literal colour:

```css
.page__nav a[aria-current="page"] {
  color: var(--bone);
  font-weight: 700;
  text-decoration-thickness: 3px;
  text-underline-offset: 0.3em;
}
```

Two cues other than colour mark the current page: a bold weight (JetBrains Mono 700 is already
bundled by `fonts.ts`) and a thicker underline set lower than the underline of other links. The
`--bone` colour is a third cue, but the requirement does not rely on it. The rule is checked
statically in a new file, `test/app/ScreenFrame.current-page.test.tsx`, which renders `ScreenFrame`
with `screen="plain"` and asserts that the entry named "Plain view" is a link with
`href="#/plain"` and `aria-current="page"`, that no other nav entry has `aria-current`, and that the
style sheet holds the rule above with a `font-weight` of 600 or more and a `text-decoration-thickness`
(jsdom does not compute layout, so the test reads the rule, as `test/styles/` tests already do). On
every other screen the same test asserts a link to `#/plain` without `aria-current`.

**No sealed test breaks.** `test/app/ScreenFrame.test.tsx` (`9.1 %s shows a visible link to the
Plain_View`), `test/app/ScreenFrame.design.test.tsx` (`13.19 the nav links are separate elements`)
and `test/ui/cross-cutting.test.tsx` (`9.1 every screen links to the Plain view`) all expect a link to
`#/plain` on every screen, `plain` included. The entry stays a link on every screen, so all three pass
unchanged. A new element type for the current entry, which an earlier version of this design
proposed, is not used. It would have broken those tests, and 15.11 does not ask for it. A5 and the
traceability table list the new test file only.

### A5 — Requirement 15.12: SVG favicon

**New source file:** `apps/viewer/src/assets/favicon.svg`, not a file under `public/`. It is a built
asset: `index.html` references it as `/src/assets/favicon.svg`, and Vite emits it under `assets/`
with a content hash, so the built reference starts with `/trick-or-test/assets/` (the rule of 12.3
that forbids a `/trick-or-test/` reference outside `assets/` stays unchanged). Vite inlines small
files as `data:` URIs by default, which would break 12.3 and 12.11 (the SVG namespace holds
`http://`), so `vite.config.ts` sets `build.assetsInlineLimit` to a function that returns `false`
for the favicon file and `undefined` for every other file. Content: a small `<svg
xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">` using only `bestiary.md`'s six colour
token values as literal hex (a favicon file is static markup, not a place `creature()` runs, so it
cannot reference a CSS custom property — browsers do not evaluate CSS variables inside a
standalone `.svg` resource loaded via `<link rel="icon">`). A plausible mark: a single `--ink`
background square and a `--bone` creature-eye motif (two filled circles), matching the "Species
(body shape)" vocabulary loosely without implying a specific species. The exact path data is an
implementation choice for the implementing task, not fixed by this design, as long as it uses only
listed token values and no gradient/filter/glow (12.13's ban already covers this file by
extension, and 15.12 repeats it implicitly by requiring token colours only). The file now holds
the small cut of the logo, The Survivor, on an ink tile: the same bytes as
`docs/brand/favicon.svg` (ink, mist and bone only, `viewBox="16 16 224 224"`).

**`index.html` change** (one line added inside `<head>`, after the existing `<title>`):

```html
<link rel="icon" type="image/svg+xml" href="/src/assets/favicon.svg" />
```

The href is a source path, like the existing `<script type="module" src="/src/main.tsx">`. Vite
rewrites it at build time to `/trick-or-test/assets/favicon-<hash>.svg` and copies the file there.

**B4 interplay (16.11).** B4's static colour-literal scanner reads every `.css`, `.ts` and `.tsx`
file under `apps/viewer/src/` (see Part B below). `favicon.svg` sits under `src/assets/` but is not
one of those extensions, so the scanner never reads it. No exemption is written for it.
Its colours are tied to the tokens by its own test, `test/static/favicon.test.ts`.

**New test:** `test/static/favicon.test.ts` — asserts `src/assets/favicon.svg` exists, parses as
well-formed XML with one root `<svg>`, contains no `linearGradient`/`radialGradient`/`filter`
element and no `url(#...)` reference, and that every hex colour literal in it is one of the six
`bestiary.md` token values (reusing the same token-value list `test/styles/tokens.test.ts` already
hardcodes, imported rather than duplicated — see Correctness Properties addendum). A second test
in the new `test/build/favicon-output.test.ts` (the existing `test/build/build-output.test.ts` is
committed, so it is sealed and stays unchanged) builds the viewer with real Vite into a directory
under `.trickortest/` and asserts that the built `index.html` has exactly one
`<link rel="icon" type="image/svg+xml">`, that its `href` starts with `/trick-or-test/assets/` and
ends with `.svg`, that the output holds that file with the same bytes as the source, and that the
built `index.html` holds no `data:` URI — satisfying 15.12's "no request that
fails" by construction once both checks pass (the browser-level confirmation that the favicon
request actually returns 200 is covered by B5, 16.12, which collects responses ≥ 400 on every
route and fetches the icon link's `href` directly).

## Part B — Browser tests (Requirement 16)

### Playwright configuration

**New file:** `apps/viewer/playwright.config.ts`.

```ts
import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  reporter: "list",
  use: { baseURL: "http://127.0.0.1:4173" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command:
      "npm run preview -w trick-or-test-viewer -- --host 127.0.0.1 --port 4173 --strictPort",
    url: "http://127.0.0.1:4173",
    reuseExistingServer: false,
    timeout: 180_000,
  },
});
```

**Port, host and reuse (accepted decision, 16.4).** Playwright's `webServer` cannot pick a free
port at config-evaluation time: `url` must be known when the config is read, and Playwright has no
"ask the OS for a port" hook. The design therefore fixes port `4173` and states three rules.

- `reuseExistingServer` is `false` always, locally and in CI. A server left over from an earlier
  session may serve an old build, and a test run against it would pass or fail for the wrong
  reason. 16.4 says the suite never reuses a server on that port, so no `!process.env.CI`
  condition exists. When something already listens on 4173, Playwright reports that the port is in
  use and the run stops. The developer stops the old server and runs again.
- The command passes `--host 127.0.0.1 --port 4173 --strictPort`. Without `--host`, `vite preview`
  listens on `localhost`, which can resolve to `::1` only, while `url` names `127.0.0.1`, so
  Playwright would poll an address nobody listens on. `--strictPort` makes a busy port a hard error
  instead of a silent move to 4174.
- `timeout` is 180 seconds, because the `preview` script builds the engine, type-checks and builds
  the viewer before it starts to listen. The earlier 60-second value was too short for a cold
  checkout.

`webServer.command` does not build the viewer or the engine itself. `npm run preview -w
trick-or-test-viewer` does (`npm run build -w trick-or-test && vite preview`), and `vite preview`
serves the `dist/` that `npm run build -w trick-or-test-viewer` wrote. The `test:browser` script
below builds the viewer first, so the preview serves a fresh build (see that section for the exact
chain).

### Project layout

```text
apps/viewer/
  playwright.config.ts
  tsconfig.e2e.json
  e2e/
    fixtures/
      prime-fixture.ts        # pure: builds the Mutation_Report + Verdict_File JSON for B3
    helpers/
      routes.ts               # pure: reads verdict.json to build the route list for 16.8
      collectors.ts           # attaches console/pageerror/requestfailed/response listeners
      origin-guard.ts         # asserts every request's origin matches the preview server's origin
    overflow.e2e.ts           # 16.8 (B1)
    reduced-motion.e2e.ts     # 16.9 (B2)
    prime-fixture.e2e.ts      # 16.10 (B3)
    console-and-network.e2e.ts # 16.12 (B5)
    screenshots.e2e.ts        # 16.13 (B6)
```

Test files use the `.e2e.ts` suffix, not `.test.ts` or `.property.test.ts`, so Vitest's
`include: ["test/**/*.test.{ts,tsx}"]` (`vitest.config.ts`) never picks them up by accident, and
they live under `e2e/`, outside `test/`, matching `structure.md`'s "Tests live in each workspace's
`test/` folder" convention being deliberately not followed here because these are not Vitest tests
— Playwright's own `testDir: "./e2e"` in `playwright.config.ts` is the only thing that discovers
them. `apps/viewer/tsconfig.json`'s `include` (`["src", "test", "vite.config.ts",
"vitest.config.ts"]`) does not list `e2e`, and Playwright does not type-check the files it runs, so a
**second** viewer-local tsconfig is added:

```json
{
  "$schema": "https://json.schemastore.org/tsconfig",
  "extends": "../../tsconfig.base.json",
  "compilerOptions": {
    "strict": true,
    "module": "esnext",
    "moduleResolution": "bundler",
    "lib": ["es2024", "dom"],
    "noEmit": true,
    "types": ["node"]
  },
  "include": ["e2e", "playwright.config.ts"]
}
```

`dom` stays in `lib` because the code passed to `page.evaluate` reads `document`. The file is not
listed in the references of the root `tsconfig.json` and not in `apps/viewer/tsconfig.json`, so
`npm run typecheck` and `npm run check` never read it, and a type error under `e2e/` never fails
`npm run check` (16.2). The `test:browser` script runs `tsc -p tsconfig.e2e.json --noEmit` before
`playwright test`, so a type error in the Browser_Suite fails `npm run test:browser`.
`biome.json`'s `files.includes` already covers `apps/viewer/e2e/**` (no exclusion glob matches it),
so Biome's lint and format rules still apply to `e2e/` under the existing `npm run lint`. Lint has
no dependency on a browser, so that check is not excluded from `npm run check`.

### Fixtures: the prime-count run (16.10, B3)

**New file:** `apps/viewer/e2e/fixtures/prime-fixture.ts` — a pure function,
`buildPrimeFixture(): { report: string; verdict: string }`, returning the two file contents (as
JSON strings, ready to hand to Playwright's file-chooser API) for a synthetic Mutation_Report and
Verdict_File whose counts are exactly the seven numbers 16.10 specifies: 7 guarded criteria, 3
unguarded, 5 skipped, 2 unattacked, 11 surviving mechanical mutants (no `requirement`), 13 killed
mechanical mutants. This fixture is **not** a committed generated report (unlike
`apps/viewer/public/demo/`, which `npm run demo` produces by running the real engine) — it is
hand-built data describing a shape, the same category as `apps/viewer/test/fixtures/report.json`,
just assembled programmatically instead of hand-typed JSON, because the counts must add up exactly
and a generator function makes that arithmetic checkable in one place rather than by hand-counting
array literal entries. `prime-fixture.ts` has no `react` import and no dependency on `@playwright/test`,
so it could be unit-tested under Vitest too, but this design does not add that test: its only
consumer is `e2e/prime-fixture.e2e.ts`, and the arithmetic it must get right (the seven counts) is
exactly what that Playwright test's own assertions re-derive and check against the live page,
which is the real test of "the fixture is right." The Browser_Suite loads it through the real file
picker (`DropZone.tsx`'s hidden `<input type="file">`), using Playwright's
`page.setInputFiles` with in-memory `Buffer` content built from `buildPrimeFixture()` — no temp
file written to disk, keeping the fixture inside the test process per the "scratch files stay
inside the repository" rule (there is no scratch file at all here).

### Route list helper (16.8)

**New file:** `apps/viewer/e2e/helpers/routes.ts` — `buildRouteList(verdictJson: unknown):
string[]`, a pure function reading the parsed `before/verdict.json` (the same shape
`verdictSchema` from `trick-or-test/report` parses) to find "the first" surviving mutant id and
the first killed mutant id, in file order, per 16.8's "each id is the first one of its outcome ...
in the order of that file." It returns the fixed six routes
(`#/`, `#/demo/before`, `#/demo/after`, `#/verdict`, `#/hunt`, `#/plain`), then
`#/mutant/<survivingId>` and `#/mutant/<killedId>`, then the named route
`#/mutant/oath-7.4-negative-discount-allowed`: nine routes, matching 16.8's list. The helper holds
the named id as one constant, `NAMED_MUTANT_ID`. When `NAMED_MUTANT_ID` equals the first surviving
id (it is a survivor in the `before` run, so it may be the first one), the helper lists the named
route once and returns eight routes. The helper builds the list in a `Set`-like order-preserving
way, so a duplicate can never appear, and it does not read the named id from the page.
`overflow.e2e.ts`, `reduced-motion.e2e.ts`, `console-and-network.e2e.ts` and `screenshots.e2e.ts`
all import this one helper so the route list is defined once. `overflow.e2e.ts` also asserts
that `new Set(routes).size === routes.length` and that the named route is in the list, so the
dedupe rule and the named route are both checked in every run.

### Request-origin guard (16.4)

**New file:** `apps/viewer/e2e/helpers/origin-guard.ts` — `installOriginGuard(page: Page,
allowedOrigin: string): void`, attached to `page.on("request", ...)` before navigation; for every
request whose URL origin is not `allowedOrigin` (the preview server's own origin,
`http://127.0.0.1:4173`), it records a violation and the test that installed the guard asserts the
violation list is empty at the end (`expect(violations).toEqual([])`), rather than failing
synchronously inside the event handler (Playwright event handlers that throw do not reliably fail
the test), matching 16.4's "SHALL fail the test that made it."

### Console/page-error/request-failure/response≥400 collectors (16.12, B5)

**New file:** `apps/viewer/e2e/helpers/collectors.ts` — `installCollectors(page: Page)` returns
`{ consoleErrors: string[]; pageErrors: string[]; requestFailures: string[]; badResponses: {
url: string; status: number }[] }`, wired to `page.on("console", ...)` (filtering `msg.type() ===
"error"`), `page.on("pageerror", ...)`, `page.on("requestfailed", ...)` and `page.on("response",
...)` (filtering `response.status() >= 400`). `console-and-network.e2e.ts` iterates
`buildRouteList`'s routes at both widths (375, 1280), navigates, waits for network idle, and
asserts all four arrays are empty per route — 16.12 (B5). It iterates every route that
`buildRouteList` returns (eight or nine, see the route list helper).

Two further assertions close gaps that the status check cannot see. `collectors.ts` is not edited;
the recorder for (a) lives in a new file.

- **(a) No `text/html` for a non-document request.** **New file:**
  `apps/viewer/e2e/helpers/fallback-guard.ts` records every response whose
  `response.request().resourceType() !== "document"` and whose `content-type` header starts with
  `text/html`, with its status and URL. The test asserts the list is empty, and the failure message
  names each URL. Reason: `vite preview` answers a missing file under the base path with the index
  page and status 200 (measured: `404 text/plain /favicon.ico`, `200 text/html
  /trick-or-test/nope.png`, `200 text/html /trick-or-test/assets/nope.svg`), so a wrong path to an
  image, font, script or style sheet passes the status check. GitHub Pages returns 404 for the same
  request.
- **(b) The icon link.** The test counts `link[rel="icon"]` and expects exactly 1, then fetches the
  resolved `href` (for example with `page.request.get`) and expects status 200 and a `content-type`
  that starts with `image/`. Reason: headless Chromium under Playwright makes no request for
  `/favicon.ico` (measured in two runs), so removing the icon link leaves no failing response for
  the collectors to see.

### Reduced-motion emulation and `getAnimations` (16.9, B2)

`reduced-motion.e2e.ts` uses Playwright's `page.emulateMedia({ reducedMotion: "reduce" })` before
navigation (this is the standard Playwright API for `prefers-reduced-motion`, matching the CSS
media query already present in `src/styles/motion.css`), then for each route of the list at both
widths calls `page.evaluate(() => document.getAnimations().map(a => a.playState))` and asserts no
entry is `"running"`, plus `page.evaluate(() => [...document.querySelectorAll("*")].some(el =>
parseFloat(getComputedStyle(el).transitionDuration) > 0))` is `false`. This directly exercises the
`@media (prefers-reduced-motion: reduce) { *, *::before, *::after { animation: none !important;
transition: none !important; } }` rule already in `motion.css`, and the Specimen eye-tracking
`runtime-style`-marked computed style, which 10.7/10.9's existing behaviour already disables under
reduced motion (`use-reduced-motion.ts`, `use-eye-tracking.ts` — unchanged by this amendment).

### Screenshots (16.13, B6)

`screenshots.e2e.ts` writes one `page.screenshot({ fullPage: true })` per route of the list (eight
or nine) per width (two) — 16 or 18 files — into `apps/viewer/e2e-screenshots/`, a new directory. **Git-ignored**: add
`apps/viewer/e2e-screenshots/` to the root `.gitignore` (next to the existing `coverage/`,
`.stryker-tmp/` entries), and also add Playwright's own default `test-results/`/
`playwright-report/` output directories (`apps/viewer/test-results/`,
`apps/viewer/playwright-report/`) to the same `.gitignore` block, since the config above does not
override Playwright's default output locations. No pixel comparison is performed in this file — it
only writes files and asserts the write succeeded (file exists, non-zero size) — a human compares
the images to the approved mockups outside the test run, per 16.13's own text.

### `test:browser` script, exclusion from `npm run check`

**`apps/viewer/package.json` addition:**

```json
"scripts": {
  "test:browser": "npm run build && tsc -p tsconfig.e2e.json --noEmit && playwright test"
}
```

The chain is: `npm run build` (the viewer script, which builds the engine, type-checks the viewer and
runs `vite build`, so `dist/` is fresh) → `tsc -p tsconfig.e2e.json --noEmit` (Playwright does not
type-check, so this step does) → `playwright test`, whose `webServer` step runs the `preview`
script (`npm run build -w trick-or-test && vite preview`, read from `package.json`) and serves that
`dist/`. The second engine build in `preview` is incremental and harmless. The script starts with
the viewer `build`, which itself starts with `npm run build -w trick-or-test`, so a fresh checkout
works (12.15). `test/package.test.ts` inspects only `dev`, `build`, `preview` and `test` by name, so
adding `test:browser` does not affect it.

**Exclusion from `npm run check` (16.2):** `npm run check` is `lint && typecheck && test` at the
root; none of those three commands reference `playwright` or `e2e/` once `tsconfig.e2e.json` is
deliberately left out of the root `tsconfig.json`'s project references (chosen above), and
`vitest.config.ts`'s root `projects` glob only picks up `apps/*`'s Vitest config (`vitest.config.ts`
in each workspace), never `playwright.config.ts`. No `exclude` needs to be added anywhere for this
to hold; the exclusion is structural (different config file, different test runner, different
file extension), not a glob carve-out. A new test,
`test/static/no-playwright-in-check.test.ts`, asserts this holds mechanically: it reads the root
`package.json`'s `check` script and the root `vitest.config.ts`'s `projects`, and fails if either
ever comes to mention `playwright` or `e2e`.

### tsc/Biome configuration recap

- `apps/viewer/tsconfig.e2e.json`: new file, as above. Not referenced from the root
  `tsconfig.json`.
- `apps/viewer/tsconfig.json`: unchanged. `e2e/` stays outside its `include`.
- `biome.json`: unchanged. `apps/viewer/e2e/**` is already covered by the default `files.includes:
  ["**", ...]` pattern (no new exclusion is needed, and none should be added — Biome formatting
  and lint should apply to the Browser_Suite's own source).

### Static B4 test: colour-literal scanner

**New file:** `apps/viewer/test/styles/no-raw-colour.test.ts` (an ordinary Vitest test, part of
`npm run check`, 16.11). It reads every `.css`, `.ts` and `.tsx` file under `apps/viewer/src/`, with
the helpers of `test/styles/css-source.ts` (`listFiles`), and reports each colour literal it finds.

**The rule covers `.ts` files, and `creature.config.ts` is one of them.** An earlier version of this
design said that `bestiary/creature.config.ts` holds no hexadecimal literal. That is wrong: lines 7
to 14 of the file define `COLOR_TOKENS` with six hexadecimal colours (`ink: "#0C0E12"`, `bone`,
`amber`, `verdigris`, `mist`, `ember`), and `LIT_EYE_COLOR` reads from it. The scanner therefore
reads `.ts` files, and 16.11 names two exceptions only: the file `src/styles/tokens.css`, and the
`COLOR_TOKENS` object of `src/bestiary/creature.config.ts`. The committed test "5.12 the colour
tokens equal the values in bestiary.md" ties the values of that object to the tokens, so a wrong
colour there is caught by that test and not by this one.

**How the scanner finds the span of `COLOR_TOKENS`.** For `creature.config.ts` only, the scanner
locates the declaration with `/export const COLOR_TOKENS\b[^=]*=\s*\{/`, then walks forward from
the opening brace counting `{` and `}` until the matching closing brace. It replaces every
character of that span with a space, keeping newlines, so line numbers of later findings stay
right, and scans the rest of the file. Three guards keep the exemption from growing silently:

1. The declaration must be found exactly once. If the scanner finds zero or two, the test fails with
   the message that the exempt object moved, so a rename cannot turn the exemption into a free pass
   for the whole file.
2. The span must match `^\{\s*(?:[a-z]+:\s*"#[0-9A-Fa-f]{6}",?\s*){6}\}$`: exactly six entries of a
   name and a six-digit hexadecimal colour. A seventh entry, or a different kind of value, fails the
   test.
3. The scan of `tokens.css` is skipped by file path (`src/styles/tokens.css`), and no other file is
   skipped.

**What counts as a colour literal.** Two groups, with different places to look, so ordinary words do
not trigger the rule.

- *Anywhere in the file:* a hexadecimal colour (`/(?<![\w&])#[0-9A-Fa-f]{3,8}\b/`, which does not
  match a route such as `#/plain` or an entity such as `&#39;`) and the colour functions `rgb`,
  `rgba`, `hsl`, `hsla`, `hwb`, `lab`, `lch`, `oklab`, `oklch` and `color`
  (`/(?<![\w.$-])(?:rgb|rgba|hsl|hsla|hwb|lab|lch|oklab|oklch|color)\(/i`, which does not match
  `label(` or `props.color(`).
- *Only where a colour value can stand:* a named colour of the CSS Color Module Level 4 (the full
  list of about 148 names, written out in the test, not a partial one; `transparent`, `currentColor`
  and `inherit` are allowed and are not in the list). Such a value stands in three places, and the
  scanner extracts those values first and tests the names against them:
  1. In a `.css` file, the value of a declaration: the text after the colon of `property: value`
     up to the next `;` or `}`, with comments and quoted strings removed first.
  2. In a `.ts` or `.tsx` file, the value of a style property: a string literal on the right of a
     property named like a CSS colour property (`color`, `background`, `backgroundColor`,
     `borderColor`, `outlineColor`, `fill`, `stroke`, `caretColor`, `accentColor`, and the other
     `*Color` properties), as in `style={{ color: "red" }}`.
  3. An SVG paint attribute with a literal value, in JSX or in SVG markup written inside a string:
     `fill`, `stroke`, `stop-color`, `flood-color` and `lighting-color`, as in `fill="red"`.

  A word such as `green` in a sentence, a test name, a comment, an `aria-label` or a species
  description is not in one of these three places, so it is not reported.

The scanner returns a list of findings (file, line, text), and the test asserts that the list is
empty. If the scan finds a literal in existing sources, the matching task moves the value into
`tokens.css` as a token and uses `var(...)`.

**Self-check (16.11: "the rule can fail"):** the scan logic is a pure function,
`findColourLiterals(fileName, text)`, so the test can call it on sample text:

```ts
it("16.11 the scanner reports a literal colour in sample texts (B4)", () => {
  expect(findColourLiterals("a.css", ".x { color: #ff00ff; }")).toHaveLength(1);
  expect(findColourLiterals("a.css", ".x { color: red; }")).toHaveLength(1);
  expect(findColourLiterals("a.tsx", '<path fill="red" />')).toHaveLength(1); // SVG paint attribute
  expect(findColourLiterals("a.tsx", "const a = { color: 'rgb(0 0 0)' };")).toHaveLength(1);
});

it("16.11 the scanner leaves tokens, allowed keywords and ordinary words alone (B4)", () => {
  expect(findColourLiterals("a.css", ".x { color: var(--bone); }")).toEqual([]);
  expect(findColourLiterals("a.css", ".x { color: transparent; }")).toEqual([]);
  expect(findColourLiterals("a.css", ".x { fill: currentColor; color: inherit; }")).toEqual([]);
  // Text of a component: the word is not in a place where a colour value stands.
  expect(findColourLiterals("a.tsx", "<p>All tests are green</p>")).toEqual([]);
  expect(findColourLiterals("a.tsx", '<a href="#/plain">Plain view</a>')).toEqual([]);
});

it("16.11 the exempt COLOR_TOKENS span is found once and holds six hex entries (B4)", () => {
  // A sample config with two declarations, and one with a seventh entry, must fail the guards.
});
```

### B3 number-allowlist algorithm

**The rule (16.10).** Every number in the visible text of the Verdict_Screen and the Plain_View
must be one of: a count the fixture holds, a sum that a formula of this spec gives, a line number of
the fixture, a criterion id of the fixture, or a metadata value that the fixture sets. The
allow-list is built only from the fixture file contents and from the formulas below. It is never
built from the text of the page, so a wrong number on the page cannot make itself allowed.

**Tokens.** A number is a token matched by `\d+(?:[.\-]\d+)*`, so a dotted criterion id such as
`7.4`, a version such as `26.1.2` and a date such as `2026-01-02` are each one token, never two
numbers. Digits inside a longer word (for example in a mutant id or a test name) are handled by
masking, below, not by this pattern.

**Masking.** The test reads the *visible* text with `page.innerText("body")` (not `textContent`,
which also holds the `<title>` of each creature SVG and the content of closed `details`
elements, neither of which the user sees). From the fixture it builds a list of literal strings
that may contain digits: mutant ids, `file:line` strings, killing-test names, criterion texts,
skip reasons and file paths. It removes each occurrence from the visible text, longest string
first, and scans what is left with the token pattern. A mutant id such as `oath-7.4-x` is therefore
checked as a whole, and its digits are not read as numbers.

**The values with digits that the two screens show.** Read from `Verdict.tsx`, `Headline.tsx`,
`SealGrid.tsx`, `WhoKilledPanel.tsx`, `StraysStrip.tsx`, `SpeciesLegend.tsx`, `PlainView.tsx`,
`columns.ts` and `screen-title.ts`.

| Where | Value | Source in the fixture or in a formula |
| --- | --- | --- |
| Verdict `<h1>` | N in "N monsters disagree" | Formula 13.6 and 6.1: surviving Spec_Mutants. Fixture: 3 |
| Verdict headline | surviving, killed Spec_Mutants | Formula 6.1. Fixture: 3 and 7 (one Spec_Mutant per Criterion that is guarded or unguarded) |
| Verdict headline | guarded, unguarded Criteria | Fixture counts: 7 and 3 |
| Verdict seal | criterion id (`<h3>`) | Fixture criterion ids |
| Verdict seal | digits in the criterion text and in the skip reason | Fixture strings, masked. The fixture writes texts without digits except where a test needs one |
| Verdict run bar | `engine`, `stryker`, `vitest`, `typescript`, `node` versions | Fixture metadata: the fixture sets `1.2.3`, `4.5.6`, `7.8.9`, `5.0.0` and `26.0.0`, each easy to recognise and none equal to a count. Each is one token |
| Verdict run bar | `date` (the `YYYY-MM-DD` part of `metadata.timestamp`) | Fixture metadata: `2026-01-02`. Only the date is shown, never the time of day |
| Verdict who-killed panel | the four group counts | Formula 6.8 and 6.15: killed counted Mutants by Kill_Class. The fixture puts all 20 killed Mutants (13 mechanical + 7 spec) in `examples-only`, so the groups show 20, 0, 0, 0, and the sum of the four is 20 |
| Verdict strays strip | "N more" | Formula 6.11: strays minus 60. The fixture has 24 strays, so the line is absent. If the fixture grows, the test computes `max(0, strays - 60)` |
| Verdict species legend | count per Species | Formula 6.12: counted Mutants per Species. The fixture gives every mechanical mutant the mutator `EqualityOperator`, so Borderling shows 24 (11 + 13) and Oathbreaker shows 10 (3 + 7) |
| Plain `dd` state counts | survived, killed, no test runs, ghost, not counted | Formula 9.8, equal to the Verdict counts. Fixture: 14 (11 + 3), 20, 0, 0, 0 |
| Plain table | `file:line` | Fixture file path and line number, masked as one string |
| Plain table | criterion id column | Fixture criterion ids |
| Plain table | mutant id, species, status | Fixture mutant ids, masked. Species and status words have no digits |
| Plain table | "killed by N tests" in the state cell | Formula 15.9: the number of killing test names. The fixture gives each killed Mutant one test, so every cell reads "killed by 1 test" |
| Plain table | killing-test names | Inside a closed `details`, so `innerText` omits them. When a test opens one, they are fixture strings, masked |

Values the screens do **not** show, so no allow entry exists for them: the time of day of the run,
the commit (the Hunt_Screen shows it, and B3 does not cover that screen), durations, percentages
(the width of a who-killed bar is a `style` value, not text), the test count (Requirement 13.9
lists it, but `runFacts` in `Verdict.tsx` does not show it and `RunMetadata` holds no such field),
and the seed. If a later task makes one of them visible, it adds a row to this table with its
source in the same commit, and the test then fails until it does.

**Steps.**

1. `buildPrimeFixture()` returns the two files and, next to them, a plain object `expected` that
   holds the counts, the line numbers, the criterion ids, the metadata strings and the list of masked
   strings. The test builds the number allow-list from `expected` and from the formulas above,
   computing each formula from the fixture data with the test's own small functions, not from the
   page.
2. The test loads the files through the file picker, reads `innerText` of `body` on `#/verdict`, and
   then on `#/plain`, masks, tokenises, and asserts that every token is in the allow-list.
3. **Self-check.** Before the real assertion, the test appends a text node holding `424242` to
   `document.body` with `page.evaluate`, runs the same check, asserts that it reports exactly
   `424242`, and removes the node with `page.evaluate` (a reload would discard the loaded Run,
   Requirement 11.8), so the sentinel never reaches the real assertion. A second self-check
   appends the number `8`, which looks like a plausible count but is not a fixture value, and
   asserts that it is reported too, so the check also catches a small number.

### CI job

**New job added to `.github/workflows/ci.yml`**, alongside the existing `guard`, `quality` and
`workflows` jobs. Pinned action SHAs are reused from the actions **already pinned in this file**
(`actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1` # v7.0.1 and
`actions/setup-node@949feb2413d6458794dcd2491c4babbbce0c15c1` # v7.1.0, both confirmed present in
the current workflow). **`actions/upload-artifact` is not pinned anywhere in the current
`ci.yml` or `pages.yml`** — `pages.yml` uses `actions/upload-pages-artifact` (a different action,
already pinned to `fc324d3547104276b827a68afc52ff2a11cc49c9` # v5.0.0), not the general-purpose
`actions/upload-artifact` this job needs for the screenshots. **The commit SHA for
`actions/upload-artifact` must therefore be resolved and verified at task-implementation time**
(for example with `gh api repos/actions/upload-artifact/releases/latest` or by checking the
action's releases page for its current major version tag, then resolving that tag to a commit
SHA) — this design does not invent one. The rule for the task: take the newest release of
`actions/upload-artifact` that is at least 14 days old on the day the task runs (the same age rule
as criterion 12.4 for dependencies), resolve its tag to the commit SHA, check that the SHA exists
in the repository of the action, and write the SHA with the version in a comment, as the other
pinned actions in `ci.yml` do. If the lookup is not possible, the task stops and reports it. Job
sketch (the SHA of upload-artifact is a placeholder that the task fills in and verifies):

```yaml
  browser:
    name: Browser tests
    runs-on: ubuntu-latest
    timeout-minutes: 20
    steps:
      - name: Check out
        uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
        with:
          persist-credentials: false

      - name: Set up Node.js
        uses: actions/setup-node@949feb2413d6458794dcd2491c4babbbce0c15c1 # v7.1.0
        with:
          node-version: "26"
          cache: npm

      - name: Install dependencies
        run: npm ci

      - name: Install Chromium
        run: npx playwright install --with-deps chromium

      - name: Run the Browser_Suite
        run: npm run test:browser -w trick-or-test-viewer

      - name: Upload Reference_Screenshots
        if: always()
        uses: actions/upload-artifact@<RESOLVE_AND_VERIFY_SHA> # vN.N.N, newest release at least 14 days old
        with:
          name: reference-screenshots
          path: apps/viewer/e2e-screenshots/
          retention-days: 14
```

Per 16.5, this job runs on Node.js 26 only (a single `node-version: "26"`, not the `quality` job's
`["22", "24", "26"]` matrix — the Browser_Suite's point is to catch browser-level defects, not to
re-verify Node-version compatibility, which `quality` already does). `npx playwright install
--with-deps chromium` is the exact command 16.5 and 16.1 specify.

**`--with-deps` and sudo on CI.** `playwright install --with-deps` runs the distro package manager
(`apt-get` on Ubuntu) to install Chromium's OS-level dependencies (fonts, codecs, GTK libraries),
which needs root. GitHub-hosted `ubuntu-latest` runners provide passwordless `sudo` for the
runner user, and Playwright's installer invokes `sudo apt-get` internally when it detects it is
not already root — this is documented Playwright behaviour on GitHub-hosted runners and needs no
extra `permissions:` or job-level `sudo` configuration beyond what `ubuntu-latest` already grants.
This only becomes a problem on a **self-hosted** runner without passwordless sudo, which is out of
scope here since the existing `ci.yml` only targets `ubuntu-latest`.

**Version 1.65.1 existence, verified read-only.** `npm view @playwright/test@1.65.1 version
time.modified engines` was run against the live npm registry: it resolves to version `1.65.1`,
published (per the registry's `time` map) `2026-11-13T21:12:37.610Z`, with `engines.node:
">=20"` — compatible with Node 22/24/26 as `tech.md` requires, and more than 14 days before any
date in late November/December 2026 that this amendment would be committed, satisfying 16.1's "more
than 14 days before it is added" and matching the "13 November 2026" publish date 16.1 itself
states (the registry's `time.modified` of `2026-11-13` for this exact version is consistent with
that date). This confirms 16.1's version pin is real and resolvable; no further action is needed
for that criterion in this amendment beyond recording the verification.

### Seen-to-fail checks (manual red-green)

A browser check that has never failed proves little. Two checks get a manual red-green step, run
once by the task that writes them, after the fix tasks have landed. The fix tasks come first: task
16.1 and 16.10 (the overflow rules of A1) and task 16.9 (the favicon of A5). Each red-green step edits files
with the file editing tools only, never with a shell command. The summary of the task quotes the
failing line of the test output, so a reader sees that the check failed for the right reason.

**B1, task 17.3 (`e2e/overflow.e2e.ts`).**

1. With the fixes of tasks 16.1 and 16.10 in place, run `npm run test:browser -w trick-or-test-viewer --
   e2e/overflow.e2e.ts` and see it pass.
2. Open `apps/viewer/src/styles/screens.css` and remove the rule added by task 16.10
   (`.specimen__section { min-width: 0 }`) and nothing else. The rules of task 16.1 may stay in place.
3. Run the same command. The test for the route `#/mutant/oath-7.4-negative-discount-allowed` at
   375 by 812 must fail on the width assertion, with `scrollWidth` greater than 375 (measured by
   hand as 485, so expect a value near it). Quote that
   line (the test name, the received width and the expected 375) in the task summary. If the test
   does not fail, the assertion is too weak or the route does not render the long line: stop and
   report, and do not go on.
4. Restore `screens.css` with the file editing tools, to the exact content of step 1.
5. Run `git diff -- apps/viewer/src/styles/screens.css`. Against the state of step 1 the diff must
   be empty. Run the test again and see it pass.

**B5, task 17.7 (`e2e/console-and-network.e2e.ts`), favicon.**

Two measurements shape this check. Headless Chromium under Playwright makes no request for
`/favicon.ico`, so removing the icon link produces no failing response. And `vite preview` answers a
missing file under the base path with the index page: `404 text/plain /favicon.ico`, `200 text/html
/trick-or-test/nope.png`, `200 text/html /trick-or-test/assets/nope.svg`. The check therefore has two
red steps, one for assertion (b) and one for assertion (a).

*Red step A (the icon link).*

1. With the favicon of task 16.9 in place, run `npm run test:browser -w trick-or-test-viewer --
   e2e/console-and-network.e2e.ts` and see it pass.
2. Remove the one `<link rel="icon" …>` line from `apps/viewer/index.html` and nothing else.
3. Run the same command. The test must fail on assertion (b), the count or the fetch of the icon
   link. Quote the failing line in the task summary.
4. Put the line back with the file editing tools. `git diff --stat -- apps/viewer/index.html` must
   be empty.

*Red step B (a missing file behind the index fallback).*

1. Add the line `<link rel="preload" as="image" href="/trick-or-test/missing-on-purpose.png" />`
   below the icon link in `apps/viewer/index.html`.
2. Run the same command. The test must fail on assertion (a) and name `missing-on-purpose.png`.
   Quote the failing line, and say whether the status check (responses with status 400 or more)
   reported the file; it is expected not to, because the preview server answers 200.
3. Remove the line. `git diff --stat -- apps/viewer/index.html` must be empty.

The red-green steps belong to tasks 17.3 and 17.7, not to separate tasks, so each task is still one
commit. Neither step leaves an edit behind: the commit holds the new e2e files and nothing in
`screens.css` or `index.html` beyond what the fix tasks added.

### `tech.md` row and ADR

**`tech.md` commands table** gets one new row (16.2's own text requires this, naming the exact
script and workspace):

| Command | What it does |
| --- | --- |
| `npm run test:browser -w trick-or-test-viewer` | Builds the engine and the viewer, then runs the Playwright Browser_Suite against the production build in Chromium. Not part of `npm run check`; needs Chromium installed (`npx playwright install --with-deps chromium`) |

**New ADR**, next free number after `0005-functional-core-imperative-shell.md`:
`docs/decisions/0006-playwright-for-browser-level-viewer-checks.md`, MADR 4 format (context:
jsdom cannot measure real layout, real `getAnimations()` state, or real network requests, which
Requirement 15's defects were only found by opening the built viewer by hand; options considered:
Playwright, Cypress, Puppeteer-plus-hand-rolled-assertions, continuing with manual checks only;
outcome: Playwright, Chromium only, confined to `e2e/` and excluded from `npm run check` because it
needs a downloaded browser the other checks do not). This ADR is required because `tech.md` fixes
the test stack (Vitest only) and 16.3 explicitly requires a decision record for introducing a
second test runner.

### Note for the later spec

No component or task is added here for the two checks the Requirement 16 "Notes" section reserves
for `bestiary-story`: the Landing_Screen's finding-the-screen-at-a-glance check at 1280×800 and
375×812, and the species-silhouette-distinctness-at-12×12 check. This design leaves both
unimplemented, as instructed, so that `bestiary-story`'s own design document is the place that adds
them once the screens it redesigns exist.

## Correctness Properties addendum (Requirements 15 and 16)

The property numbering continues from V12 as R-numbers for the two new properties of
Requirement 15: R1 for the backtick round trip and R2 for the glyph size floor. Its other criteria
are examples or static/browser checks, not properties over a wide input space; see the traceability
table below for the testability call on each criterion.

### Property R1: 15.13 — Backtick splitting round-trips

For any text, splitting it into parts with `splitInlineCode` and rejoining those parts with
`joinInlineCode` (wrapping every `code` part in one backtick on each side) returns the original
text.

**Validates: Requirements 15.13**

`splitInlineCode` is a pure function over an unbounded string input space with an explicit round trip
that the requirement itself states, which is the profile the PBT guidance favours.

### Property R2: 15.5 — Glyph presence follows the size floor

For any species, seed, state, mutant (including a missing file, line, original or replacement),
`requirement` (including `undefined`) and `renderSize` (including `undefined` and values on both
sides of 200), `creature()` does not throw and returns well-formed XML with exactly one root
`<svg>`. The output holds a `data-glyph` element if and only if `renderSize` is `undefined` or
`renderSize` is at least 200, which is the point where `14 * renderSize / VIEW_BOX.width` reaches 14
CSS pixels. When the glyph is present, its text is the escaped `requirement` for an Oathbreaker
with a `requirement` (15.3), and otherwise the text that `creature()` returns today for the same
arguments (15.4, 5.11, 5.15). Without a `requirement` and without `renderSize`, the output equals
the output of the four-argument call byte for byte.

**Validates: Requirements 15.3, 15.4, 15.5**

The glyph never disappears for a Spec_Mutant without a `requirement` id; the size floor is the only
rule that removes it. R2 does not replace V1 to V3 and V11, which stay as they are in sealed files.

The two R properties are the only property tests that Requirement 15 adds. Every other new
criterion is a fixed example (15.6 to 15.12, a CSS or layout fact, a one-shot build or config
check) or a browser-level measurement (16.8 to 16.13) that varies with the environment (viewport,
animation state, network) and not with a generated data input. 16.8 covers a fixed list of routes
and two widths, so it is a parameterised example test (`it.each`), not PBT, in line with the
Testing Strategy's rule that DOM-measurement checks stay as unit, example or browser tests.

### Requirements-to-design traceability (15.x, 16.x)

| Criterion | Design section | New test file(s) |
| --- | --- | --- |
| 15.1 | A1 | `test/styles/overflow-containment.test.ts`; `test/styles/specimen-section-shrink.test.ts`; `e2e/overflow.e2e.ts` (16.8/B1) |
| 15.2 | A1 | `test/styles/overflow-containment.test.ts`; `test/styles/specimen-section-shrink.test.ts`; `e2e/overflow.e2e.ts` (16.8/B1) |
| 15.3 | A2 | `test/bestiary/creature.requirement-glyph.test.ts`, `test/bestiary/creature.requirement-glyph.property.test.ts` (R2) |
| 15.4 | A2 | `test/bestiary/creature.requirement-glyph.test.ts` (output unchanged without `requirement`), `test/bestiary/creature.requirement-glyph.property.test.ts` (R2) |
| 15.5 | A2 | `test/bestiary/creature.glyph-size-floor.test.ts`, `test/bestiary/creature.requirement-glyph.property.test.ts` (R2) |
| 15.6 | A3 (three call sites: `.seal__text`, `.seal__reason` of a skipped Criterion, `.specimen__promise`) | `test/text/inline-code.test.ts`, `test/text/InlineCode.test.tsx`, `test/screens/criterion-text.test.tsx` |
| 15.7 | A3 | `test/text/inline-code.test.ts` |
| 15.8 | A3 | `test/text/inline-code.test.ts`, `test/text/InlineCode.test.tsx` |
| 15.9 | A4 | `test/plain-view/state-cell.test.ts`, `test/screens/PlainView.killed-details.test.tsx` |
| 15.10 | A4 | `test/styles/layout-rules.test.ts` (extended — not sealed, see note below) |
| 15.11 | A4 (one CSS rule, no component change) | `test/app/ScreenFrame.current-page.test.tsx` (new). The three sealed tests that expect a link to `#/plain` on every screen pass unchanged |
| 15.12 | A5 | `test/static/favicon.test.ts`; `test/build/build-output.test.ts` (extended — not sealed) |
| 15.13 | Property R1 | `test/text/inline-code.property.test.ts` |
| 16.1 | Part B, "`test:browser` script" / CI job | `test/package.test.ts` is sealed and needs no new assertion; the exact version pin is a `package.json` fact checked by the existing 12.4 test once `@playwright/test` is added as a devDependency |
| 16.2 | Part B, "Exclusion from `npm run check`" | `test/static/no-playwright-in-check.test.ts` |
| 16.3 | Part B, "`tech.md` row and ADR" | none (a documentation criterion; checked by review, not a test) |
| 16.4 | Part B, "Playwright configuration" (port, host, `reuseExistingServer: false`, timeout) and "Request-origin guard" | `playwright.config.ts`; `e2e/helpers/origin-guard.ts`, exercised inside every `.e2e.ts` file that navigates |
| 16.5 | Part B, "CI job" (the `upload-artifact` SHA is resolved at task time: newest release at least 14 days old, version in a comment) | none (CI YAML; no unit test covers workflow YAML content in this repository today) |
| 16.6 | Part B, project layout / fixtures | `test/static/no-absolute-paths-in-e2e.test.ts` (new — scans `e2e/`, `playwright.config.ts` and `tsconfig.e2e.json` for absolute paths other than `/proj`/`/srv`) |
| 16.7 | Part B, project layout | code-review convention, restated in each `.e2e.ts` file's test names; no separate test file (a test-naming rule cannot test itself meaningfully beyond what `grep` over `e2e/*.e2e.ts` could do — left as a lint-by-reading item, consistent with how `no-fake-tests.md`'s own naming rule has no dedicated checker today) |
| 16.8 | Part B, "Route list helper" (eight or nine routes, the named route once) and "Seen-to-fail checks" | `e2e/overflow.e2e.ts` |
| 16.9 | Part B, "Reduced-motion emulation" | `e2e/reduced-motion.e2e.ts` |
| 16.10 | Part B, "Fixtures" / "B3 number-allowlist algorithm" (token rule, masking, table of every value with digits) | `e2e/prime-fixture.e2e.ts` |
| 16.11 | Part B, "Static B4 test" (`.css`, `.ts`, `.tsx`; exempt `tokens.css` and the `COLOR_TOKENS` span) | `test/styles/no-raw-colour.test.ts` |
| 16.12 | Part B, "collectors" and "Seen-to-fail checks" (favicon) | `e2e/console-and-network.e2e.ts` |
| 16.13 | Part B, "Screenshots" | `e2e/screenshots.e2e.ts` |

15.10's extension to `test/styles/layout-rules.test.ts` and 15.12's extension to
`test/build/build-output.test.ts` are listed as "extended, not sealed" because both files already
exist and are not on the sealed-test list surfaced during the requirements phase (A2's table above
is the complete list of sealed tests this amendment interacts with); they may be edited directly,
unlike the sealed files in A2's table.

## Error Handling

- **Parsing boundary.** Every file read from disk or network is untrusted JSON. `loader/parse.ts` never calls a schema's `.parse()` — only `.safeParse()` — and converts a failed parse into a `LoadError` naming the file and, for schema failures, up to 10 field paths plus a count of any remaining failures (Requirement 1.8). A `JSON.parse` syntax error becomes a `LoadError` naming the file and the parse failure (Requirement 1.7). Neither path ever throws past `loader/parse.ts`; `App.tsx` therefore does not need a top-level error boundary to stay usable, though one is added anyway as defense in depth for a programming bug, per Requirement 12.14 ("no untrusted file crashes the Viewer").
- **History_File lines.** A non-empty line that is not valid JSON, or that fails `historyRecordSchema`, rejects the whole file with a `LoadError` that holds the file name, the 1-based `line`, and the parse failure or up to 10 field paths. A file with zero non-empty lines gets a `LoadError` that states the file is empty. In both cases the previous Run_Model is kept (Requirements 1.13, 1.14).
- **Oversized files.** `loader/file-reader.ts` checks `File.size > 52_428_800` before calling `FileReader.readAsText`, so an oversized file is rejected without its content ever being read into memory (Requirement 1.11).
- **Demo fetch failures.** `fetchDemoRun` wraps each `fetch()` in a 10-second `AbortController` timeout; a network failure, non-2xx response, or timeout all produce the same `LoadError` shape naming the failing file, and `App.tsx` keeps rendering the Landing_Screen with both demo links still enabled (Requirement 2.3). A fetched-but-unparseable file goes through the same `parseFile` path as a locally opened file (Requirement 2.4).
- **Unknown mutant id in a route.** `Specimen.tsx` checks `runModel.mutants` for the requested id; a miss renders the "not found" message with a link back to the Verdict_Screen and leaves the `RunModel` untouched (Requirement 11.5), rather than routing through the error-message path used for load failures.
- **Unrecognised report status, coverage status, or species mapping miss.** These are modeled as total functions (`deriveState`, `computeCoverageView`, `speciesOf`) that return a defined "fallback" value (`"not-counted"`, an "unrecognised" coverage display, `"Unclassified"`) rather than ever throwing — this is why V4, V5 and the coverage-status handling in Requirement 6.7 are expressed as *totality* properties, not error paths.
- **SVG insertion.** `Creature.tsx` is the only component that calls `dangerouslySetInnerHTML`, and the only value it is ever given is the return value of `creature()` from the same render — never a raw file, verdict, or history value, and never string-concatenated with one. `creature()` escapes every text value it receives before writing it into the markup it returns (glyph, file path, title), so by the time `Creature.tsx` inserts the string, no loaded-file content can appear as unescaped markup. This is checked statically (one `grep`-style test asserting `dangerouslySetInnerHTML` appears in exactly one file and only wraps a call to `creature()`) and dynamically (Property V11).
- **Font load failure.** Fonts are declared by the `@fontsource` CSS (see "Fonts") and a `font-family` stack (`"IM Fell English", Georgia, serif` / `"JetBrains Mono", ui-monospace, monospace`) so a failed font fetch falls back within the same family type automatically — no JS error path needed (Requirement 10.12).

## Testing Strategy

**Vitest project.** `apps/viewer` adds its own Vitest config (`apps/viewer/vitest.config.ts`) with `test.name: "viewer"`, picked up by the root `vitest.config.ts`'s `projects: ["apps/*", ...]` glob, so `npm test` and `npm run check` run it automatically (Requirement 12.6). It uses `jsdom` as the test environment (needed for the handful of React/DOM tests; pure-function tests do not need it but sharing one environment keeps the config small) and a `setupFiles` entry mirroring the engine's: `fc.configureGlobal({ seed: <fixed>, numRuns: 100 })` (Requirement 12.10, `tech.md`'s "never pass an ad-hoc seed to `fc.assert`").

**Test naming and file conventions**, following `tech.md`:
- Example tests: `*.test.ts(x)`, named `it("<criterion id> <description>", ...)`, e.g. `it("1.7 invalid JSON names the file and the parse failure", ...)`.
- Property tests: `*.property.test.ts`, one file per module under test (e.g. `creature.determinism.property.test.ts`, `creature.well-formed.property.test.ts`, `species.property.test.ts`, `state.property.test.ts`, `counts.property.test.ts`, `coverage.no-false-seal.property.test.ts`, `loader.never-throws.property.test.ts`, `hunt.order.property.test.ts`, `sort.permutation.property.test.ts`, `escape.property.test.ts`), each tagged in a header comment: `// Feature: bestiary-viewer, Property V<n>: <property text>`.
- Each property test uses exactly one `fc.assert(fc.property(...))` call implementing its design property, at the shared `numRuns: 100` minimum (Requirement 12.10).

**Unit tests** cover what properties don't: the specific rendering/accessibility examples (focus ring, `aria-sort`, tab order), the fixed set of concrete demo-link labels and error message copy (field-notes voice checks), the 50 MB boundary example, the Specimen_Screen's "not found" message, the three screen-level "N creatures, up to 60/50" truncation examples, the History_File examples (blank line, CRLF, trailing newline, bad line number, empty file, single-line report that is not history), a check that the `dev`, `build`, `preview` and `test` scripts in `apps/viewer/package.json` each start with `npm run build -w trick-or-test` (Requirement 12.15), a check that the dependencies on the two `@fontsource` packages are exact versions and that no `apps/viewer/public/fonts/` directory exists (Requirement 12.16), a check that `FontLicences` renders the text "SIL Open Font License" for both fonts, and the `module boundary` check that no file under `loader/`, `bestiary/`, `plain-view/`, or `router/` (excluding `.tsx` files) imports `react`.

**Fixtures.** `apps/viewer/test/fixtures/` holds small, hand-written Mutation_Report and Verdict_File JSON files and a `history.jsonl` History_File (one record per line, plus variants with a blank line, a CRLF ending, a bad line and an empty file) exercising the join and derivation logic, used until `apps/viewer/public/demo/` exists. `apps/viewer/public/demo/` itself is produced by `npm run demo`, which calls the engine's `measure` command, and is never hand-edited (`structure.md`); no test asserts on its counts, and the viewer's own tests do not depend on its presence (Requirement 2.6) — `fetchDemoRun`'s tests mock `fetch` against the fixtures instead. The single exception is the structural test of Requirement 14.11 (`test/demo/demo-files.test.ts`), which reads the committed files and checks names, ids and the absence of absolute paths.

**Requirements 13 and 14.** The visual checks are the four files described under "Static and DOM checks" and property V12 (`test/bestiary/with-size.property.test.ts`). The demo script has its own tests under `scripts/`: `scripts/demo.test.ts` checks `planDemo` (step order, relative paths, output directories, the history copy before the "after" measure, the exclusions of the copy, removal of the copy, no step writes a report file) without running the engine. The full demo run is slow (two engine runs) and is done once, by hand, in task 14.3.

**Property-based testing is appropriate here**: the modules under test (`creature`, `speciesOf`, `deriveState`, `computeHeadlineCounts`/`computeCoverageView`, the loader's recognise/parse pipeline, the hunt timeline builder, `sortRows`, `escapeXml`) are all pure functions over a large, structured input space (arbitrary mutant data, arbitrary malformed JSON, arbitrary sort columns), exactly the profile PBT is suited to. Library: **fast-check**, already a dependency pattern established in `packages/engine` (`devDependencies.fast-check`); `apps/viewer` adds the same dependency, pinned exact per Requirement 12.4. No PBT is used for anything DOM-measurement-related (focus rings, computed font size, scroll width) or for the Vite/GitHub Pages build configuration itself — those stay as unit/example tests and build-config assertions, consistent with "PBT is not appropriate for UI rendering/layout or configuration validation."

**Requirements 15 and 16 addendum.** `src/text/inline-code.ts`'s `splitInlineCode` joins the same
pure-function-over-a-large-input-space profile (Property R1, above) and gets one fast-check test,
`test/text/inline-code.property.test.ts`, at the shared `numRuns: 100` minimum. `creature()`'s two
new optional inputs (A2) are covered by a new property file,
`test/bestiary/creature.requirement-glyph.property.test.ts` (Property R2), which generates
arbitrary `requirement` strings (including `undefined`) and arbitrary `renderSize` values
(including `undefined` and values on both sides of the 200 px floor) and asserts well-formed XML
with one root `<svg>`, the glyph rule of R2, and that a call without the new inputs equals the
four-argument output. The sealed property files keep their generators and are not edited. The
Browser_Suite (Part B) runs no property-based test: 16.8 to 16.13 vary over a fixed, small
enumeration (the route list, two widths) supplied by `buildRouteList`, not a generated input space,
so each is an `it.each` parameterised example test inside Playwright.
The static colour scanner (16.11) has its own example self-checks on sample texts.
