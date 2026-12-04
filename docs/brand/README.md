# Brand files

The mark is **The Survivor**: a low dome, half sunk below a line of code, with two lidded ember eyes. It is a mutant that the tests let through. Colours are the bestiary tokens of `.kiro/steering/bestiary.md`: ink `#0C0E12`, bone `#E9E2D0`, mist `#7A8699` and ember `#E5484D`.

| File | What it is |
| --- | --- |
| `mark-dark.svg` | The mark in colour, for dark backgrounds |
| `mark-light.svg` | The mark in colour, for light backgrounds |
| `mark-mono-bone.svg` | The mark in one colour, bone, for dark backgrounds |
| `mark-mono-ink.svg` | The mark in one colour, ink, for light backgrounds |
| `mark-small-dark.svg` | The small cut, for 16 to 32 px: framed tighter, with bigger gaps and no pupils |
| `lockup-dark.svg` | The mark with the name, for dark backgrounds |
| `lockup-light.svg` | The mark with the name, for light backgrounds |
| `favicon.svg` | The small cut on an ink tile. The viewer shows it while no Run is on screen. The same bytes as `apps/viewer/src/assets/favicon.svg` |
| `favicon-survivor.svg` | The small cut on an ink tile with lit ember eyes. The viewer shows it while the Run on screen has at least one unguarded promise. The same bytes as `apps/viewer/src/assets/favicon-survivor.svg` |
| `favicon-bones.svg` | The mark drawn hollow in bone, with empty eye sockets. The viewer shows it while every promise of the Run on screen is guarded. The same bytes as `apps/viewer/src/assets/favicon-bones.svg` |
| `social-preview.svg` | The GitHub social preview, 1280 × 640, with the line "bugs these tests would never notice" |
| `social-preview.png` | `social-preview.svg` rendered at 1280 × 640, for the repository settings. The same bytes as `apps/viewer/public/social-preview.png`, which the site serves at its root for its link preview |
| `devpost-thumbnail.png` | `lockup-dark.svg` on ink, 1200 × 800 (3:2), for Devpost |

The two PNGs were rendered from the SVGs with the repository's Playwright Chromium.

## Fonts

The name is set in IM Fell English (roman and italic) and the line of the social preview in JetBrains Mono. Both fonts are licensed under the SIL Open Font License 1.1, the same fonts the viewer ships. In these files every letter is converted to paths: the SVGs hold no text and load no font.

The copyright notice and the licence text of each font the viewer ships are in [`apps/viewer/public/font-licenses.txt`](../../apps/viewer/public/font-licenses.txt), published with the site at <https://aalvaropc.github.io/trick-or-test/font-licenses.txt>.
