# Technical validation — Large text is a share of the screen, in the nine applications

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (kaizen, by design)
- Branch: claude/lessons-from-pr-622
- Base: 007a8f31e14e4f93b845fa8f392dbc0fdee083d9
- Run at: 2026-12-28T22:39:32Z
- Round: 5, a delta asked by the coordinator after the PASS of round 4
- Reviewed: f0b7362224f1b007bf0405ce777c7f4dac8e488f
- Touched workspaces: @borso/shared, the root scripts

This round reads only `007a8f31e14e4f93b845fa8f392dbc0fdee083d9..HEAD`, one commit, the answer to [`technical-validation-2026-12-28-2300.md`](technical-validation-2026-12-28-2300.md). The other rows stand in the earlier reports. A finding blocks when a user could meet it in the nine applications, or when it makes a sentence of the spec false. "Over" is how far the ink passes the box.

## Findings of the previous report

| # | Previous row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A03, the text that moves for ever | fitted-text.setup.ts:163, `restyled.takeRecords()`. 0 write in 3 s, where there were 1,080, and 1.2 ms of CPU per second in place of 77. Test `writes nothing more on a shrunk text that moves for ever`: `toBe(0)` | PASS |
| R02 | B02, one frame at a time | fitted-text.setup.ts:115-120. One frame is asked for at a time, but the way it is done can put it off for ever. See A01 | FAIL (blocking) |
| R03 | D03, two rules without a test | `leaves the lines of what it holds, and a line height the page writes later`: `toBe('60px')` and `toBe('16.8px')` | PASS |
| R04 | A02, `line-height: normal` | The spec now says "unless that height is `normal`" | PASS |

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 15 | "It measures again when the page around the text … changes" | fitted-text.setup.ts:116 | `cancelAnimationFrame(frame.movedId)` at each batch of style changes. When the page writes a style in every frame, its frame runs first, cancels the script's and asks for the next one, which is cancelled in turn. In a row of 200 px, with a loop that writes the opacity of another element, a neighbour whose style grows it to 90 px leaves « 1234567 » at 36 px, over by 30.2 px, for the 1.5 s I watched. It is over 0 once the loop stops. My round 4 pointed at this cancel, so the defect comes from my remark. Asking only when none is pending holds: `if (frame.movedId !== 0) return;`, and `frame.movedId = 0` when the frame runs. I ran that on a copy, over 0 with the loop still running, and the ten cases of A02 stay at over 0 | FAIL (blocking) |
| A02 | brief | `takeRecords` swallows no style the page wrote | fitted-text.setup.ts:163 | By reading: each call of `fit` takes either every known text, or those `listMoved` finds just before, on a layout that already holds the page's writes, and no code of the page runs inside `fit`. By running: ten orders of a style that pushes the text, alone, before and after a class change in one task, one and two microtasks later, with an attribute of the page, in a frame, in the frame after, in a `resize` and in a `transitionend` listener. All at over 0 | PASS |
| A03 | 15 | Dropping its own writes leaves no neighbour out of date | same | 300 random rows with one random change each, compared with what a resize then gives. 0 left out, 0 out of date, 0 loop | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist | The changed lines | No other finding | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | root, browser | `pnpm exec vitest run --config vitest.screens.config.ts fitted-text layout-scan` | 0, 107 tests | PASS |
| C02 | @borso/shared | `pnpm --filter @borso/shared exec vitest run fitted-text`, and `run typecheck` | 0 and 0 | PASS |
| C03 | lint | `pnpm exec oxlint packages/shared/fitted-text scripts/screens` | 0 | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | A style that pushes the text while the page writes a style at every frame | (none found), see A01 | FAIL (blocking) |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | Database and API state | Does this diff write any? | The diff names no file under an `api/`, a `domain/` or `infra/` | PASS |

## Blocking findings

- A01, D01, R02 — while the page writes a style at every frame, a large text pushed by a style is never measured again.

## Non-blocking findings

None.

## Notes

> *One bullet per UNVERIFIABLE row, plus any concern that has no failing case yet, phrased as a question.*

- Can a user meet A01? I know no screen that does. It needs a style written at every frame and a push made by a style alone, since a class, a text or an element that changes is measured at once. By `grep` for a style written in a frame, two files show: the Mondrian page of borso.fr, which has an HTML entry of its own, and Pragma's stage. A loop may write its style elsewhere than where I looked. The row blocks because it makes a sentence of the spec false.
- No walk was run, on the coordinator's word.

## Verdict: FAIL
