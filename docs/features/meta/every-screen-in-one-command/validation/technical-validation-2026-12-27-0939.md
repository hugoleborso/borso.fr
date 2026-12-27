# Technical validation — Every screen of an application checked by one command

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1, by design)
- Branch: claude/check-every-screen-fits
- Base: 9842c12aba05f2a034efa210ca43cc6c01763360
- Run at: 2026-12-27T10:15:44Z
- Round: 2
- Reviewed: 1af9bd86850df934a6e86faf85ce8f0e55024329
- Touched workspaces: root tooling (`scripts/screens`), the walks of @borso-app/last-loop-lepin, @borso-app/mois-des-darons, @borso-app/pragma, @borso-app/talos

This is round 2 of [the last report](technical-validation-2026-12-27-0810.md). It reads `9b68436ab..1af9bd868`. The feature's own changes are commit `829b62ece` and the conflict resolutions of the merge `1af9bd868`. The rest of what that merge brought from `main` was not reviewed, but every walk and test it can affect was run on the merged code. The other rows stand in the earlier reports.

0 use cases routed to /visual-validation; out of scope for this report. The probes ran from the scratchpad. Two temporary additions to the worktree, a copy of the old walker and a small application, were deleted.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviour 13 | "one that stops answering is named and left" | scripts/screens/walk-screens.ts:287-289 | `(await isDoneWithin(page.evaluate('undefined'), STEP_TIMEOUT_MS))` bounds a page that is silent, but nothing catches a page that refuses. **Failing case, run through `pnpm screens` with `--shots`:** a walk of two screens, `wide` with a text past the side and `loop` whose page runs `setTimeout(() => location.reload(), 20)`. The run dies with `page.evaluate: Execution context was destroyed` at walk-screens.ts:289, exit 1. It names no screen and prints no summary, and the defect of `wide`, which `--only wide` prints, is lost. **Second case, run on `walkScreens`, 4 times out of 4 with `--shots`:** a click that fills the memory kills the tab, and the run dies with `Target crashed`. Without `--shots` both also die, 3 times out of 3. There, the version reviewed in round 1 named the reload loop `did not open` and went on, so for that case the fix is a step back. | FAIL (blocking) |
| A02 | Behaviour 14 | "every walk is clean", on the code merged with `main` | apps/*/test/screens/screen-walk.ts | `pnpm screens <app> --shard <n>/<count> --shots <folder>` on the nine applications, 14 runs with the shards of CI: each "no defect", exit 0, from 24 s to 141 s, build included | PASS |
| A03 | Merge `1af9bd868` | "The walk takes its limits from the domain, where main moved them" | apps/last-loop-lepin/test/screens/screen-walk.ts:4-10 | `MAXIMUM_STATION_NAME_LENGTH, MAXIMUM_WERO_HANDLE_LENGTH, } from '@domain/registration-limits.core'`. `pnpm run typecheck` exits 0. | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A03, Pragma's crash and "introuvable" screens pass the walk | `829b62ece` apps/pragma/test/screens/screen-walk.ts:454. Run again without `shows`: a session refused with 404 gives `shows text=Cette session est introuvable.`; `/members`, `/sessions` and `/setlists` with an unreadable row give `shows text=Quelque chose a cassé`. An unknown setlist, composition and song are named too. | PASS |
| R02 | A07, a page that freezes under a click kills the whole run | `829b62ece` scripts/screens/walk-screens.ts:287. The case of round 1 is fixed: `for(;;);` under a click, after a click and in a script step each give `stuck: did not open: stops answering`, with the 12 measures of the next screen. The same loss of the whole run remains when the page crashes or reloads in a loop, which is A01 above. | PASS |
| R03 | D09, no test freezes a page under a step | `829b62ece` scripts/screens/walk-screens.browser.test.ts:157, `names a page that freezes under a step, and goes on to the next screen`, `toEqual(['stuck: stops answering'])` and `toHaveLength(12)` | PASS |
| R04 | Note on offline failures, dismissed in `829b62ece`: "a read that fails without network is what that condition asks for" | scripts/screens/walk-screens.ts:230 and :250. `listFailures` runs before the loop that calls `setOffline(true)`, and that call is what makes the reads fail. The reason holds. | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Round-1 B01, the blueprint marker of Talos | read | `// @FollowsBlueprint test-screen-walk` is again on the line above `export const screenWalk` at apps/talos/test/screens/screen-walk.ts:641 | PASS |
| B02 | Round-1 B02, the standard on `wrongScreens` | read | "Import the text from the French locale, or select by role when one selector covers them all" at docs/standards/10-testing.md:276 | PASS |
| B03 | Standards checklist, the lines the fix changed | `walk-screens.ts` read in full, the walks and the fixture as diff hunks | no finding beyond A01 | PASS |
| B04 | No type assertion beyond `as const` and `as unknown`, no `any` | `grep -nw any`, `grep -nP '\bas (?!const\|unknown)'` on the changed files of the fix | only an import namespace and a word in a reason | PASS |
| B05 | Lint and types | `pnpm exec oxlint --type-aware scripts/screens apps/*/test/screens`, `pnpm run typecheck` | both exit 0 | PASS |

## C. Tests pass

`scripts/pre-push-passed.sh 9b68436ab83b75c812f562f5b860d40a9f4aca63` printed nothing, so everything below was run here. `<reviewed-sha>` is that SHA.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | root | `pnpm exec vitest run --changed <reviewed-sha> --coverage --reporter=verbose` | 0, 2 files, 53 tests, `screen-fits.core.test.ts` and `screenshot-page-health.core.test.ts` | PASS |
| C02 | root, browser measure | `pnpm exec vitest run --config vitest.screens.config.ts --reporter=verbose` | 0, 3 files, 71 tests, `walk-screens.browser.test.ts` among them | PASS |
| C03 | @borso-app/last-loop-lepin | `pnpm --filter <pkg> run test:core --changed <reviewed-sha> --coverage --reporter=verbose` | 0, 71 files, 1037 tests | PASS |
| C04 | @borso-app/talos | same command | 0, 38 files, 307 tests | PASS |
| C05 | @borso-app/mois-des-darons | same command | 0, 19 files, 196 tests | PASS |
| C06 | @borso-app/archipel, banana-rush, borsouvertures, skull-king, for what `main` brought | same command | 0 on each: 23 files and 452 tests, 4 and 26, 36 and 182, 13 and 77 | PASS |
| C07 | @borso-app/pragma | same command, then `pnpm screens pragma` | The first prints "No test files found" and exits 0, because no test imports the walk. The command that runs the walk exits 0 on its three shards (A02). | PASS |
| C08 | @borso-app/last-loop-lepin, e2e | `pnpm --filter <pkg> run test:e2e --changed <reviewed-sha> --reporter=verbose`, for the `api/` and `domain/` files `main` brought | 0, 37 files, 431 tests | PASS |
| C09 | the other applications, e2e | not run: no `api/` or `domain/` file changed | n/a | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 13: a page that stops answering is named and left, when the page crashes or reloads in a loop | (none found). walk-screens.browser.test.ts:151 and :157 freeze the page, so `page.evaluate` stays silent and never rejects. | FAIL (blocking) |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the fix write to a database or keep server state? | `git log --first-parent --no-merges --name-only 9b68436ab..HEAD` lists no file under an `api/` and no `*.service.ts`, `*.repository.ts` or `*.controller.ts` | PASS |

## Blocking findings

- A01, D01 — a page that crashes or reloads in a loop ends the whole run with no report, because the new check of an answering page does not catch a refusal, and no test holds it

## Non-blocking findings

- none

## Notes

> *One bullet per UNVERIFIABLE row, plus any concern that has no failing case yet, phrased as a question.*

- The five minutes of CI, unverifiable in round 1, still are: `gh run list` shows no run for this branch.

## Verdict: FAIL
