# Technical validation — Large text is a share of the screen, in the nine applications

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (kaizen, by design)
- Branch: claude/lessons-from-pr-622
- Base: 70f6945fed7a889bf487e334b7c010a988e4f641
- Run at: 2026-12-28T22:33:11Z
- Round: 4, asked by the coordinator after the FAIL of round 3
- Reviewed: 007a8f31e14e4f93b845fa8f392dbc0fdee083d9
- Touched workspaces: @borso/shared, the root scripts

This round reads only `70f6945fed7a889bf487e334b7c010a988e4f641..HEAD`, one commit, the fix of [`technical-validation-2026-12-28-2230.md`](technical-validation-2026-12-28-2230.md). The other rows stand in the earlier reports. Each probe loads the real script in Chromium. "Over" is how far the ink passes the box. The coordinator set the bar of this round: a finding blocks when a user could meet it in the nine applications, or when it makes a sentence of the spec false.

## Findings of the previous report

| # | Previous row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A01, D01, a push the script missed | fitted-text.setup.ts, `listMoved` compares `spotOf` with `readSpot`. The holder with no box, the float and the column that wraps bring « 1234567 » from 36 to 30.36 px, over 0, the size a resize gives. Test `fits it when a neighbour grows %s`: `toMatchObject({ over: 0 })` | PASS |
| R02 | A02, D02, the line of a text the page sizes later | `giveBack` runs on every text it is given, sized by the page or not. The page writes 20 px and the line is 24 px, also after the text leaves and returns. Test `gives its line height back when the page writes a size`: `toBe('24px')` | PASS |
| R03 | A04, the line inherited by nested texts | `element.childElementCount === 0 ? lineHeight : lineBefore`. The 14 px paragraph keeps its line of 16.8 px. The spec now says "that holds no other element" | PASS |
| R04 | A05, a line height the page writes after the shrink | `lineHeight === size.lineHeight ? size.lineBefore : lineHeight`. 60 px stays 60 px, before and after the size comes back | PASS |
| R05 | A03, `line-height: normal` | Kept as it is. See A02 | see A02 |
| R06 | R10 of round 2, the size that pulses | A text with `transition: all .15s` keeps one width for 2 s in boxes of 126, 110, 100 and 90 px | PASS |

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 15 | It measures again when the page around the text changes, and gives the size back when there is room | fitted-text.setup.ts, `listMoved` | 150 random rows in eight layouts, flex, grid and lines, each with one random change: a text, a neighbour that arrives or leaves, a margin, a padding. I compared each with what a resize then gives. 0 text left out, 0 size out of date, 0 loop | PASS |
| A02 | 15, new sentence | "a shrunk text that holds no other element keeps the height of its line" | fitted-text.setup.ts, `shrinkOnce` | With `line-height: normal` the script writes `normal`, and the line goes from 42 to 27 px. The sentence names no exception. It holds in the nine applications all the same: each imports Tailwind, whose base sets `line-height: 1.5` on the page, and `grep` finds no `line-height: normal` in their sources. So no user meets it | FAIL (non-blocking) |
| A03 | brief | No loop now that style changes are observed | fitted-text.setup.ts, the second `MutationObserver` | At rest, a shrunk text gives 0 write in 1 s, also after a style change, for two centred texts and in a list scrolled sideways. One exception: a shrunk text inside an element that slides or grows for ever. Each fit writes a style, the style asks again at the next frame, and the text has moved. 1,080 writes in 3 s and 77 ms of CPU per second, where `86ed3d2db` wrote none and used 1. The size does not change on screen, and a text that fits costs nothing. Three texts of the nine walks are shrunk, by the count of the dantotsu, and I know none in such an element. Fix size: one file, for example by dropping the script's own writes with `takeRecords()` | FAIL (non-blocking) |
| A04 | brief | No leak in `spotOf` | fitted-text.setup.ts | It is a `WeakMap`. 100 openings of a panel with a shrunk text leave 8 nodes, as before them | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist | `fitted-text.setup.ts` and `fitted-text.core.ts` read in full | No finding. No `any` and no assertion added. `isPushing` and its test are gone, with no use left | PASS |
| B02 | "Style changes ask the same question once per frame", as the brief says | fitted-text.setup.ts, the second `MutationObserver` | It calls `requestAnimationFrame` for each batch of changes and cancels none, where `fitSoon` cancels the one before. Three batches in one frame, such as three pointer moves, ask three times. The second and third find nothing moved, so they only read. Fix size: one line | FAIL (non-blocking) |

### Cost of one change

Same method as rounds 2 and 3: CPU milliseconds of the page's main thread per change, one run.

| Large texts, shrunk among them | Without the script | `92747ce28` | `007a8f31e` |
|---|---|---|---|
| 10, 0 | 0.83 | 0.76 | 0.82 |
| 30, 1 | 0.76 | 0.97 | 1.13 |
| 60, 3 | 1.09 | 1.31 | 1.40 |
| 200, 10 | 1.53 | 2.03 | 3.07 |
| 1000, 50 | 4.05 | 5.95 | 10.31 |

The script adds about 1.5 ms with 200 large texts. The ADR says about 1.2 ms, which is close.

## C. Tests pass

The commit is not pushed, so `scripts/pre-push-passed.sh` prints nothing. I ran the tests that touch the change, and not the core tests of each application.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | root, browser | `pnpm exec vitest run --config vitest.screens.config.ts fitted-text layout-scan --reporter=verbose` | 0, 105 tests | PASS |
| C02 | @borso/shared | `pnpm --filter @borso/shared exec vitest run fitted-text`, and `run typecheck` | 0 with 39 tests, and 0 | PASS |
| C03 | @borso-app/borso-fr | `pnpm --filter @borso-app/borso-fr run test:core main.test` | 0, 2 tests | PASS |
| C04 | lint | `pnpm exec oxlint packages/shared/fitted-text scripts/screens` | No message | PASS |
| C05 | the applications | e2e | not run: no api/ or domain/ file changed | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | The three pushes, and the line given back | Quoted in R01 and R02 | PASS |
| D02 | A shrunk text keeps the height of its line | `keeps the height of its line, so what is under it stays in place`: `expect(await readTop()).toBe(before)` | PASS |
| D03 | A shrunk text that holds another element does not pass its line on, and a line height the page writes later is kept | (none found). My probes hold both, see R03 and R04 | FAIL (non-blocking) |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | Database and API state | Does this diff write any? | The diff names no file under an `api/`, a `domain/` or `infra/` | PASS |

## Blocking findings

None.

## Non-blocking findings

- A02 — `line-height: normal` is an exception the new sentence of the spec does not name.
- A03 — a shrunk text inside an endless movement is fitted again at every frame.
- B02 — style changes ask once per batch, not once per frame.
- D03 — two of the line height rules have no test.

## Notes

> *One bullet per UNVERIFIABLE row, plus any concern that has no failing case yet, phrased as a question.*

- No walk was run, on the coordinator's word. CI will run them once the commit is pushed.
- A small nested text with a transition of its own moves the width by 1 px now and then, about every 1.5 s. `86ed3d2db` does the same, and I know no such text in the sites.

## Verdict: PASS
