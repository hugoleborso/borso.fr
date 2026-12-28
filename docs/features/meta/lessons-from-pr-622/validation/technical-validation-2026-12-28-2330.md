# Technical validation — Large text is a share of the screen, in the nine applications

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (kaizen, by design)
- Branch: claude/lessons-from-pr-622
- Base: f0b7362224f1b007bf0405ce777c7f4dac8e488f
- Run at: 2026-12-28T22:45:52Z
- Round: 6, the fix of round 5
- Reviewed: 6ecfaecea86362c471346d451b71508dd804bcdd
- Touched workspaces: @borso/shared, the root scripts

This round reads only `f0b7362224f1b007bf0405ce777c7f4dac8e488f..HEAD`, one commit, the fix of [`technical-validation-2026-12-28-2315.md`](technical-validation-2026-12-28-2315.md). The other rows stand in the earlier reports. A finding blocks when a user could meet it in the nine applications, or when it makes a sentence of the spec false. "Over" is how far the ink passes the box.

## Findings of the previous report

| # | Previous row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A01, D01, R02: a check put off for ever while the page writes a style at every frame | fitted-text.setup.ts:80, `onceAFrame`: `if (asked.isPending) return;`. With the loop still running, « 1234567 » pushed by a style is at over 0, where it was at 30.2 px. Test `follows a style that pushes it while another changes at every frame`: `toMatchObject({ over: 0 })` | PASS |

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 15 | `fitSoon` through `onceAFrame` misses no change | fitted-text.setup.ts, `fitSoon` | The task reads every known text when the frame runs, so a change made after the frame was asked for is read too. `isPending` is cleared before the task, so a change made during it asks for the next frame | PASS |
| A02 | 15 | Nothing else moved | same | Replanted on this commit: ten orders of a style push, all at over 0. 300 random rows, 0 left out, 0 out of date, 0 loop. The pushes, line heights and transitions of round 3 give the same sizes as in round 4 | PASS |
| A03 | 15 | No loop and no leak | same | 0 write at rest, also on a text that moves for ever, at 1.0 ms of CPU per second. 100 openings of a panel leave 8 nodes, as before them | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist | The changed lines | No finding. One helper replaces two copies of the same logic. No `any`, no assertion | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | root, browser | `pnpm exec vitest run --config vitest.screens.config.ts fitted-text layout-scan` | 0, 108 tests | PASS |
| C02 | @borso/shared | `pnpm --filter @borso/shared exec vitest run fitted-text`, and `run typecheck` | 0 and 0 | PASS |
| C03 | lint | `pnpm exec oxlint packages/shared/fitted-text scripts/screens` | 0 | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | A style that pushes the text while the page writes a style at every frame | Quoted in R01 | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | Database and API state | Does this diff write any? | The diff names no file under an `api/`, a `domain/` or `infra/` | PASS |

## Blocking findings

None.

## Non-blocking findings

None.

## Notes

> *One bullet per UNVERIFIABLE row, plus any concern that has no failing case yet, phrased as a question.*

- No walk and no core test of an application was run, on the coordinator's word for the walks. CI runs both.

## Verdict: PASS
