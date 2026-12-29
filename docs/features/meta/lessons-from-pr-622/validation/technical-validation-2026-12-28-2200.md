# Technical validation — Large text is a share of the screen, in the nine applications

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (kaizen, by design)
- Branch: claude/lessons-from-pr-622
- Base: 92747ce288e18cff4b554ed6d5a137266a08638f
- Run at: 2026-12-28T22:04:39Z
- Round: 2
- Reviewed: 86ed3d2dbbac19ca04c8a3876261c9c32c88e35a
- Touched workspaces: @borso/shared, the root scripts

This round reads only `92747ce288e18cff4b554ed6d5a137266a08638f..HEAD`, one commit, the fix of [`technical-validation-2026-12-28-2130.md`](technical-validation-2026-12-28-2130.md). The other rows stand in the earlier reports. I planted each case of that report again in Chromium, with the real script. "Over" is how far the ink passes the box. No walk of a whole application was run.

**Correction to round 1.** Row B04 said that a text with a transition on its size makes no loop. That is wrong. It was measured on one box, 90 px wide. In a box of 110 px the size pulses without end, on both commits (row R10).

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A03, D04 | `86ed3d2db` fitted-text.setup.ts:132, `fit()` on every change. The badge that arrives brings « 1234567 » to 32.43 px, over 0. The neighbour that grows brings « 1234 » to 21.34 px, over 0. Test `fits it when a badge arrives` and `a badge grows`: `expect(tight.over).toBe(0)` | PASS |
| R02 | A04, D05 | Same line. The nested `<small>` that grows brings the title to 28.15 px at once, the size a resize gives. Test `a word inside it grows` | PASS |
| R03 | A05, D04, D05 | Same line. The size is back to 36 px when the neighbour shortens, the badge leaves or the nested text leaves. Test: `toEqual({ size: 36, over: 0 })` | PASS |
| R04 | A06, D06 | fitted-text.setup.ts:77-80, `isSizedByThePage` compares each inline size with the one written. The 40 px text goes to 32.69 px, over 0, as when both open at once. Test `fits a large text that arrives inside one already shrunk` | PASS |
| R05 | A13 | layout-scan.ts, `[transform, translate, scale].some((move) => move !== 'none')`. « Score » moved by `translate:20px` is no longer named. Test `a word slid out of the row that held it` | PASS |
| R06 | A17 | A03, A04 and A06 are fixed, so the entry no longer hides them. Its new limit is judged in R10 | PASS |
| R07 | B01 | `docs/adr/2026-12-28T2123-a-large-text-is-measured-against-its-box.md` names `fitty`, `textfit`, `react-textfit`, `react-fitty`, `@chenglou/pretext` and CSS `text-fit`. The npm registry confirms the version and date of `fitty`, and both download counts. One date is wrong, see B01 | PASS |
| R08 | B02 | fitted-text.setup.ts:73, `// @FollowsBlueprint browser-edge-module`, a module that owns a browser system outside React | PASS |
| R09 | B03 | `giveBack([...gone, ...own])`. 100 openings of a panel with a shrunk text go from 8 nodes to 8, where they left 5,400. The text put back in 400 px is at 36 px. Test `gives its size back to a text that leaves the page and returns` | PASS |
| R10 | B04, kept as a limit | The dantotsu says: "a text whose size changes slowly, by a CSS transition, until the page changes again". The end of that sentence is false. With `transition: all .15s`, « 1234567 » of 36 px in 90 px stays at 36 px, over by 50.2 px, after a change elsewhere, a change of its own text and a resize. In a box of 110 px it is worse: the size goes between 28 and 36 px without end, with 9 `transitionend` in 3 s at rest. Each end of the transition calls `fitSoon`, which gives the size back and starts the next one. No large text of the nine sites has such a transition today, by `grep`. Either write the true limit, never fitted and it can pulse, or read the size with the transition off | FAIL (blocking) |

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 15, new wording | "It leaves alone a text placed apart (`absolute`, `fixed`)" | fitted-text.core.ts, `countHolders` | The code measures such a text against its own box, then stops. « 1234567 » of 36 px in an `absolute` paragraph of 90 px goes to 23.11 px. The code does the useful thing and the sentence is wrong: the boxes around it are what is left alone. Fix size: one line of the spec | FAIL (non-blocking) |
| A02 | 15 | It leaves alone a size the code computes, when that text leaves the page and returns | fitted-text.setup.ts, `giveBack([...gone, ...own])` | `gone` is not filtered by `isSizedByThePage`. The script shrinks a text, the page writes 20 px on it, the text leaves and the same node returns: it is at 23.11 px where the page wrote 20. It was 20 px on `92747ce28` by reading, not by a run. React makes a new node, so I know no screen that does it. Fix size: one line | FAIL (non-blocking) |
| A03 | 15 | No loop from the wider measure | fitted-text.setup.ts, `fit` | After one class change on a shrunk text, 3 writes, then none in 1.5 s. A text with a transition is the exception, in R10 | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | "Verify before asserting", on the ADR | `npm view <package> time` | The ADR says `textfit`, `react-textfit` and `react-fitty` "had their last release in 2022". The registry says 2019-06-18, 2020-12-11 and 2021-01-30. 2022 is the date the registry last modified each record. The conclusion holds, and is stronger. Introduced: this branch. Fix size: one line | FAIL (non-blocking) |
| B02 | Standards checklist | `fitted-text.setup.ts` read in full, and the changed part of `layout-scan.ts` | No other finding. No `any` and no assertion added | PASS |

### Cost of one change

One character changes in a small text, away from the large ones. Each large text sits about 13 elements deep. Time of the page's main thread per change, in CPU milliseconds, two runs. The 4 cores had a load of 19 to 29 from other work for the 40 minutes I waited, so no idle moment came. CPU time counts the page's own work and not its wait, though a busy machine still raises it a little.

| Large texts, shrunk among them | Without the script | `92747ce28` | `86ed3d2db` |
|---|---|---|---|
| 10, 0 | 0.62 and 0.95 | 0.90 and 0.75 | 2.13 and 1.81 |
| 30, 1 | 0.71 and 0.99 | 0.89 and 1.10 | 3.92 and 4.42 |
| 60, 3 | 1.02 and 1.05 | 1.18 and 1.38 | 6.90 and 6.95 |
| 200, 10 | 1.46 and 1.68 | 2.53 and 2.55 | 28.85 and 25.38 |
| 1000, 50 | 6.35 and 4.80 | 8.59 and 6.53 | 101.24 and 107.55 |

On real screens, I timed a twelfth of Pragma's walk, 66 openings, by the clock under that load. The worst median is 4.8 ms, on the catalogue with 32 large texts. The highest single change is 27.4 ms. The stage has 106 large texts and costs 0.5 ms, because the page sets their size. I have no such figure for Archipel or the other applications on this commit.

The changes of one batch are measured once, so a React render costs one measure. A screen that changes a text at every frame pays it at every frame: with 30 large texts that is about 3 ms more of the 16.7 ms of a frame here, and more on a phone.

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso/shared, the nine applications, tooling | `scripts/pre-push-passed.sh 92747ce288e18cff4b554ed6d5a137266a08638f` | 0, prints `tests-shared`, the nine `tests-<app>`, `tooling`, `oxlint` and the type checks | PASS |
| C02 | root, browser | `pnpm exec vitest run --config vitest.screens.config.ts fitted-text layout-scan --reporter=verbose` | 0, 99 tests | PASS |
| C03 | @borso/shared | `pnpm --filter @borso/shared exec vitest run fitted-text` | 0, 39 tests | PASS |
| C04 | the checks on the documents | `check-dantotsu-front-matter.ts`, `scripts/check-adr-criteria.sh` | 0 and 0 | PASS |
| C05 | the applications | e2e | not run: no api/ or domain/ file changed | PASS |

## D. Test coverage of spec

The tests for the fixes are quoted in R01 to R05 and R09. No new use case.

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | Database and API state | Does this diff write any? | The diff names no file under an `api/`, a `domain/` or `infra/` | PASS |

## Blocking findings

- R10 — the dantotsu says a text with a transition on its size is fitted when the page changes again. It never is, and in some boxes its size pulses without end.

## Non-blocking findings

- A01 — the spec says an `absolute` text is left alone, and the code fits it to its own box.
- A02 — a text that leaves the page loses a size the page wrote on it.
- B01 — the ADR gives 2022 for three last releases that date from 2019, 2020 and 2021.

## Notes

> *One bullet per UNVERIFIABLE row, plus any concern that has no failing case yet, phrased as a question.*

- Does any screen change a text or a class at every frame beside many large texts? I did not search for one. If it does, the cost above is where it would show.
- The ADR says the script ran in Safari 26.2 on an iPhone simulator. I did not run it there.

## Verdict: FAIL
