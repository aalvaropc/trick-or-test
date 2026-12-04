---
inclusion: fileMatch
fileMatchPattern: ["apps/viewer/**"]
---

# Bestiary: the visual system of the viewer

The viewer looks like a naturalist's field book of monsters: ink engravings on a near-black page. It is a data display first. **Every visual trait encodes a fact about a mutant. If a trait encodes nothing, remove it.**

## What each channel encodes

| Channel                      | Encodes                                                              |
| ---------------------------- | -------------------------------------------------------------------- |
| Species (body shape)         | The type of mutation                                                 |
| State (eyes, bones, mist)    | The test outcome                                                     |
| The glyph inside the body    | The exact code change, for example `>=` to `>`                       |
| The seal on a requirement    | Requirement coverage                                                 |
| Colour                       | Reinforces state. Always paired with a shape and a text label        |
| Seed (the mutant id)         | Only the id of the hatch pattern. Never meaning                      |

## Species

| Species      | Mutators (`mutatorName`)                                                      | Body                                                                 | Glyph shown                                  |
| ------------ | ----------------------------------------------------------------------------- | -------------------------------------------------------------------- | -------------------------------------------- |
| Borderling   | EqualityOperator                                                              | A crab, wide and low on a dashed line, one claw across it            | The comparison operator                      |
| Miscount     | ArithmeticOperator, UpdateOperator, UnaryOperator, AssignmentOperator         | A rising chain of five beads, one eye larger                         | The arithmetic operator                      |
| Two-Face     | ConditionalExpression, LogicalOperator, BooleanLiteral                        | Two faces looking opposite ways                                      | `&&`, `\|\|`, `true` or `false`              |
| Hollow       | BlockStatement, ArrayDeclaration, ObjectLiteral, StringLiteral, ArrowFunction | An outline with an empty ribcage                                     | `{}`, `[]` or `""`                           |
| Impostor     | MethodExpression, Regex, OptionalChaining                                     | A disc on two legs with a dashed twin behind it                      | The swapped call, for example `min` to `max` |
| Oathbreaker  | Spec mutants                                                                  | Carries a torn scroll                                                | The criterion id, for example `4.3`          |
| Unclassified | Any other name                                                                | An egg cracked open                                                  | `?`                                          |

The mapping lives in one table in code. Unknown names map to Unclassified and never throw. Check the names against a real report before relying on them.

## States

| State       | Report status       | Drawn as                                                   | Label                    |
| ----------- | ------------------- | ---------------------------------------------------------- | ------------------------ |
| Survivor    | `Survived`          | Full ink, lit eyes, sitting on its line of code            | "survived"               |
| Killed      | `Killed`, `Timeout` | Its skeleton in the same place, thin bone stroke, no eyes, the killing test named underneath | "killed by <test>"       |
| In the dark | `NoCoverage`        | A solid mist shape, no eyes                                | "no test runs this code" |
| Ghost       | `Ghost`             | An outline dotted in mist, no fill, no opacity             | "ghost, not counted"     |

Any other status is not drawn. It is listed in the plain view as "not counted".

## Seals

| Seal    | Meaning    | Drawn as                                        | Label            |
| ------- | ---------- | ----------------------------------------------- | ---------------- |
| Closed  | Guarded    | Whole wax seal, verdigris                       | "guarded"        |
| Cracked | Unguarded  | Broken seal, ember, its survivors perched on it | "unguarded"      |
| Empty   | Unattacked | Dashed ring, mist                               | "no mutant bred" |

## Colour tokens

| Token         | Value     | Use                    | Contrast on ink |
| ------------- | --------- | ---------------------- | --------------- |
| `--ink`       | `#0C0E12` | Page background        |                 |
| `--bone`      | `#E9E2D0` | Text and strokes       | 14.95           |
| `--amber`     | `#F2B544` | The Lock_Log "blocked" label, nothing else | 10.55           |
| `--verdigris` | `#4CC38A` | Guarded                | 8.72            |
| `--mist`      | `#7A8699` | Ghosts, secondary text | 5.24            |
| `--ember`     | `#E5484D` | Survivors, unguarded   | 4.94            |

- Every colour passes 4.5:1 on ink. Mist is the dimmest text allowed.
- Ember on bone is only 3.03:1. Never put ember text on a bone background.
- No orange-and-purple Halloween palette. No gradients, glows or drop shadows. Depth comes from hatching.

## Type

- Display: IM Fell English, for titles, species names and the headline.
- Data and code: JetBrains Mono, with tabular figures for numbers people compare.
- Running prose of the Landing_Screen: IBM Plex Sans, at weights 400 and 600.
- All three are SIL OFL 1.1 and are self-hosted in the app. No font CDN.
- Minimum size 14px.

## Drawing rules

- `creature(species, seed, state)` returns an SVG string. It is pure and deterministic: the same arguments give identical output. No `Math.random()` and no dates.
- The drawing is made of layers at three levels: L, M and S. The render size picks the level: 200 or more, 80 to 199, under 80.
- Fixed `viewBox`. Each species has one drawing. There is no jitter and no opacity.
- There are four states.
  - Survived: lit eyes, full ink.
  - Killed: the skeleton of the same species in the same place, thin bone stroke, no eyes.
  - In the dark: a solid mist shape, no eyes.
  - Ghost: an outline dotted in mist, no fill, no opacity.
- The eyes are ember: a ring with a pupil. When closed, they are lids.
- The seed decides only the id of the hatch pattern. It never changes the shape and never carries meaning.
- The glyph rule is unchanged: the glyph inside the body shows the exact code change.
- A species is recognisable at every level and in every state.
- Each SVG has `role="img"` and a `<title>`: "<Species>, <state>: <file>:<line>".
- Eyes follow the pointer on the Specimen screen, and on the Landing plate only on the Step Unnoticed, where the eyes are lit. (Edited by landing-eyes 2.1: the rule said "Eyes follow the pointer only on the Specimen screen.")
- When a creature dies, its strokes erase down to bones in 600ms or less. One animation at a time.

## Motion and accessibility

- With `prefers-reduced-motion`, there is no animation: final states only.
- Everything is reachable by keyboard, with a visible focus ring.
- Never colour alone: each state has a shape and a text label.
- The plain view shows exactly the same counts as the bestiary view.

## Voice

Field notes: short, factual, dry. "Survived 47 tests." Say "bugs these tests would never notice", never "bugs in your code". No exclamation marks. Every number comes from the loaded report.

## Do not use

Emoji as icons, stock illustrations, bitmap monsters, cute mascots, jump scares, sound without a visible toggle, decorative cobwebs, pumpkins or bats.
