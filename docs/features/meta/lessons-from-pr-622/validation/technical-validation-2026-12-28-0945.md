# Technical validation — Large text is a share of the screen, in the nine applications

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (kaizen, by design)
- Branch: claude/lessons-from-pr-622
- Base: be81236dc7d1cd0cacf7ad6ad64d72c640649ed9
- Run at: 2026-12-28T09:42:28Z
- Round: 2
- Reviewed: af093ad02f9652da12516145e8c1d26294a3ce64
- Touched workspaces: @borso-app/last-loop-lepin

This is round 2 of [`technical-validation-2026-12-28-0830.md`](technical-validation-2026-12-28-0830.md), which failed on one row. It reads only `b5f052b2b14fbbba3b20c2c851b20f7a416c56a5..HEAD`: one fix commit, `e7cc751e8`, and one commit of reports. The other rows stand in the earlier reports. The commits dismiss no finding. 2 use cases routed to /visual-validation (the two sentences of behaviour 14); out of scope for category D. The walk of last-loop-lepin is the visual validator's, as the brief says, so I did not run it. My browser checks used a build of this commit, the answer server of the walk and my own scripts.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 14, commit `e7cc751e8` | "leading-tight takes half a pixel more", so that a tail of Big Shoulders Black stays off the accent below | apps/last-loop-lepin/site/src/styles/tokens.css:23 | `--leading-tight: calc(1.2em + 1.5px);`. I drew 58,320 pairs of letters (tails over accented capitals), in the four fonts, at six pixel ratios, with each token. With 1 px, « y » over « È » or « Î » touches at a ratio of 1, as the commit says. With 1.5 px, no pair touches except those with « Å » (see Notes) | PASS |
| A02 | Commit `e7cc751e8` | "A row with a typed name has a margin above and below", so a name stays off the border and the row line | ArchivedEditionCard.tsx:78, StationListEditor.tsx:56, OrganiserListEditor.tsx:55, TeamRoster.tsx:47 (`py-1`), BibKeypad.tsx:104 (`py-0.5`) | I put five accented names in the answers and opened every visit of the walk with usual data, three times, on the six sizes: 438 openings, 2,921 names measured in real pixels at a ratio of 2. No name touches the border or row line around it, and no two lines of a name touch. The same script on the build of `b5f052b2b` finds the contacts of the last visual report, in the archives, the stations and the keypad | PASS |
| A03 | 7 | The new line height and margins make no text wider than its box | the nine changed files | The shared `LAYOUT_SCAN` prints nothing on those 438 openings, in French. It does not measure scrolling, which the walk does. The English case is R01 | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A01 | `e7cc751e8`, apps/last-loop-lepin/site/src/components/organisms/RunnerStandingPanel.tsx:86, `p-3` became `px-1 py-3`. **Not fixed.** Same failing case: English, 320x568, `/r/bruno-mars` with `rank: 'ex-aequo'` and `outAtLoop: 0, reason: 'did-not-start'`. « aequo » still runs 1.72 px over the dashed line on its left and 1.75 px over the card's border on its right. `LAYOUT_SCAN` still reports `wider than its box`, `text "aequo"`, `87 px in a box of 85 px`. The word is centred and wider than the whole column (`w-[30%]`, 85 px), so less padding does not move it. The commit's sentence "The final rank has the width of « ex aequo »" is therefore false at this size. At 375x553 the word also passes the inside of the column by 0.94 px on each side, which the scan does not report. A runner who stopped in loop 2 with a tied rank gives the same measures. French is clear on the six sizes, 2.5 px at the tightest, and English is clear from 390 px wide. Introduced: pre-existing. Fix size: one file | FAIL (blocking) |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist | The lines the fix changed, read against the `reviewer` bullets | Class names and one token. The sizes of a name stay lookup records (`NAME_CLASS_BY_SIZE`), as `08-styling.md` asks. No finding | PASS |
| B02 | No `any`, assertions limited to `as const` and `as unknown` | `grep -nw any` on the eight changed `.tsx` files | No match, and the diff adds no assertion | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/last-loop-lepin, core tests | `scripts/pre-push-passed.sh b5f052b2b14fbbba3b20c2c851b20f7a416c56a5` | 0, prints `tests-last-loop-lepin`, so the run was skipped | PASS |
| C02 | @borso-app/last-loop-lepin, types and lint | the same command | 0, prints `typecheck-last-loop-lepin knip architecture-externals oxlint commitlint` | PASS |
| C03 | the check on the tree | `scripts/check-stylesheet-contents.sh` | 0 | PASS |
| C04 | @borso-app/last-loop-lepin, build | `pnpm exec vite build`, into my own folder | 0 | PASS |
| C05 | @borso-app/last-loop-lepin | e2e | not run: no api/ or domain/ file changed | PASS |
| C06 | @borso-app/last-loop-lepin | Each `*.utils.ts` has its `*.utils.test.ts` | None missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 14: the accents of a title, a name or an error stay clear of the line above | A layout only a browser shows | routed to `/visual-validation` |
| D02 | 14: a rank stays clear of what follows it | A layout only a browser shows. The failing case is R01 | routed to `/visual-validation` |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | Database and API state | Does this diff write any? | `git diff --stat` lists eight components, one stylesheet and documents. No file under an `api/` or a `domain/`, and no service, repository or controller | PASS |

## Blocking findings

- R01 — In English at 320 px, the final rank « ex aequo » of a tied runner who is out still runs over the dashed line and the border of its card. The fix changed the padding, and the word is wider than the whole column.

## Non-blocking findings

None.

## Notes

> *One bullet per UNVERIFIABLE row, plus any concern that has no failing case yet, phrased as a question.*

- Is « Å » meant to be covered? In my probe of bare pairs, « g », « p » or « y » over « Å » still touches with the new token in Big Shoulders Black from 18 px. The larger titles and names in that font are in capitals. Among capitals only « Ç » over « Å » touched there, at 32 px and a ratio of 1.25. In the text fonts, « Ç » or « g » over « Å » touches at 12 px and a ratio of 1.5. My names on the real screens held no « Å », so this has no failing case on a screen.
- The walk opens French only and its runner who is out has a number as rank, so `pnpm screens` cannot see R01. Should the walk hold that case, so that the next fix is checked by the command?

## Verdict: FAIL
