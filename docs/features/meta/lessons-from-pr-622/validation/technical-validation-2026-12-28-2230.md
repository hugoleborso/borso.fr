# Technical validation — Large text is a share of the screen, in the nine applications

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (kaizen, by design)
- Branch: claude/lessons-from-pr-622
- Base: 86ed3d2dbbac19ca04c8a3876261c9c32c88e35a
- Run at: 2026-12-28T22:23:38Z
- Round: 3, asked by the coordinator after the FAIL of round 2
- Reviewed: 70f6945fed7a889bf487e334b7c010a988e4f641
- Touched workspaces: @borso/shared, @borso-app/mois-des-darons (walk only), the root scripts

This round reads only `86ed3d2dbbac19ca04c8a3876261c9c32c88e35a..HEAD`, two commits, the fix of [`technical-validation-2026-12-28-2200.md`](technical-validation-2026-12-28-2200.md). The other rows stand in the earlier reports. The coordinator compared the condensed walk of Mois des darons, and I did not. Each probe loads the real script in Chromium. "Over" is how far the ink passes the box. I ran the same probes on the script of `86ed3d2db` to tell a new defect from an old one.

## Findings of the previous report

| # | Previous row | Fixed by | Verdict |
|---|---|---|---|
| R01 | R10, a text with a transition on its size | fitted-text.setup.ts, `writeSize` sets `style.transition = 'none'` and `releaseTransitions` puts it back. « 1234567 » with `transition: all .15s` in boxes of 126, 110, 100 and 90 px takes one size, over 0, and its width does not move in 2 s. The same holds when a child has the transition. The false limit left the dantotsu. Test `holds still a text whose size changes slowly`: `expect(sizes).toHaveLength(1)` | PASS |
| R02 | A02, the size the page wrote on a text that leaves and returns | `giveBack` filters on `isOwnSize`. The text returns at 20 px. Test `never takes back a size the page writes later`. Its line is another matter, see A02 | PASS |
| R03 | A01, a text placed apart | The spec now says it "is held by its own box alone", which is what the code does | PASS |
| R04 | B01, the dates in the ADR | "in 2019, 2020 and 2021", as the npm registry says | PASS |
| R05 | A03 to A06 of the first report | Replanted: the badge, the growing neighbour, the nested word and the text inside a shrunk one are all at over 0, and each size comes back | PASS |

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 15 | A large text never leaves its box by more than 1 px, and "it measures again when the page around the text … changes" | fitted-text.core.ts:20, `isPushing` | `isRow \|\| display.endsWith('grid') \|\| innerDisplay.startsWith('inline')`. Three containers push a text sideways and are not in `rows`. In each, a 14 px neighbour grows from « b » to « badge badge » in a box of 200 px, and « 1234567 » stays at 36 px, over by 21.9 px, until a resize. (1) `<div nowrap><i>b</i><div style="display:contents"><b style="display:inline-block">1234567</b></div></div>`: the inner display read is `contents`, not the inline one inside it. (2) The neighbour floats left of a paragraph on one line. (3) A column that wraps, `flex-flow: column wrap`. On `86ed3d2db` the three gave 30.36 px, over 0, so this commit brings them | FAIL (blocking) |
| A02 | 15 | It leaves alone a text that "has a size the code computes" | fitted-text.setup.ts, `writeSize` and `giveBack` | The script now writes a line height too, and `giveBack` skips a text the page has sized since. « 1234567 » is shrunk to 23.11 px, then the page writes 20 px: its line stays at 43.2 px where 20 px gives 24, also after a later change. The line comes back only when the page removes its size. When that text leaves the page and returns, `written` has forgotten it and the 43.2 px stays. On `86ed3d2db` the line was 24 px. It is the order of events that `92747ce28` described for Archipel's seats | FAIL (blocking) |
| A03 | commit `70f6945fe` | "keep the height of the line of a shrunk text" | fitted-text.setup.ts, `shrinkOnce` | Holds when the line height is a number or a length: 43.2 px before and after. With `line-height: normal` the computed value is the word `normal`, so the line still shrinks: what is under the text goes from 42 to 27 px. Same as before this commit. Fix size: one file | FAIL (non-blocking) |
| A04 | commit `70f6945fe` | The line kept is that of the shrunk text alone | same | A unitless line height becomes a length, which the children inherit. A 14 px paragraph inside a shrunk 36 px text has a line of 43.2 px in place of 16.8. On `86ed3d2db` it was 16.8. I know no screen that nests one so. Fix size: one file | FAIL (non-blocking) |
| A05 | commit `70f6945fe` | The inline line height is put back | fitted-text.setup.ts, `giveBack` | A line height written inline before the shrink comes back: 50 px before, during and after. One the page writes after the shrink is lost: 60 px becomes 43.2 at the next change. Fix size: one line | FAIL (non-blocking) |
| A06 | 15 | The other rows are followed | fitted-text.setup.ts, `rows` | A flex row, a row around `contents`, a list in a row, a column inside a row, an inline block that holds a block, a table and a class that moves its sibling by a padding all bring the text to over 0 at once, with the size a resize gives | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist | `fitted-text.core.ts` and `fitted-text.setup.ts` read in full | No finding beside category A. No `any` and no assertion added | PASS |
| B02 | The numbers of the ADR | "About 300 lines", "about 0.5 ms on a page of 200 large texts" | 291 lines by `wc -l`. The cost is in the table below, 0.6 ms for 200 | PASS |

### Cost of one change

Same method as round 2: CPU milliseconds of the page's main thread per change, one character in a small text away from the large ones. One run, with the load of the machine falling to 3.

| Large texts, shrunk among them | Without the script | `92747ce28` | `70f6945fe` |
|---|---|---|---|
| 10, 0 | 0.78 | 0.83 | 0.85 |
| 30, 1 | 0.83 | 1.02 | 1.04 |
| 60, 3 | 1.04 | 1.26 | 1.39 |
| 200, 10 | 1.59 | 2.09 | 2.21 |
| 1000, 50 | 4.27 | 5.90 | 6.78 |

Round 2 measured 25 to 29 ms for 200 on `86ed3d2db`. The cost is solved.

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso/shared, the nine applications, tooling | `scripts/pre-push-passed.sh 86ed3d2dbbac19ca04c8a3876261c9c32c88e35a` | 0, prints `tests-shared`, the nine `tests-<app>`, `tooling`, `oxlint` and the type checks | PASS |
| C02 | root, browser | `pnpm exec vitest run --config vitest.screens.config.ts fitted-text layout-scan --reporter=verbose` | 0, 101 tests | PASS |
| C03 | the checks on the documents | `check-dantotsu-front-matter.ts`, `scripts/check-adr-criteria.sh` | 0 and 0 | PASS |
| C04 | the applications | e2e | not run: no api/ or domain/ file changed | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | A neighbour pushes the text through `contents`, a float or a column that wraps | (none found), see A01. `isPushing` is tested on values alone | FAIL (blocking) |
| D02 | The line of a text the page sizes after a shrink | (none found), see A02. `never takes back a size the page writes later` reads the size alone | FAIL (blocking) |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | Database and API state | Does this diff write any? | The diff names no file under an `api/`, a `domain/` or `infra/` | PASS |

## Blocking findings

- A01, D01 — a neighbour that pushes through `display: contents`, a float or a column that wraps is missed. New in this commit.
- A02, D02 — a text the page sizes after a shrink keeps the script's line height. New in this commit.

## Non-blocking findings

- A03 — a line height of `normal` is not kept.
- A04 — the kept line height reaches the small texts nested in a shrunk one.
- A05 — a line height the page writes after the shrink is erased.

## Notes

> *One bullet per UNVERIFIABLE row, plus any concern that has no failing case yet, phrased as a question.*

- Do the nine sites reach A01? I know no screen that does. `grep` finds no float in their sources. `contents` is common, and mostly sits in rows, grids and columns, which are followed. A column that wraps is in Archipel's `TableSideColumn.tsx:53`, on wide screens. I did not search each one for a large text.
- Do they reach A02? I walked a quarter of Archipel on this commit, 66 screens and sheets on the six sizes, usual and other data, and looked for a line height the script wrote. There was none, so no large text is shrunk there now. No defect was printed.
- Should behaviour 15 say that a shrunk text keeps the height of its line? The code and a test hold it, and the spec does not name it.

## Verdict: FAIL
