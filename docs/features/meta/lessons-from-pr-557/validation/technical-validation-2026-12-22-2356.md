# Technical validation — Friction inventory of PR #557

- Spec: [`../inventory.md`](../inventory.md)
- Plan: none, by design for a kaizen sweep
- Branch: claude/lessons-from-pr-557
- Base: 95a0b8cc788213457d6e43ba4cf61ee678ee83bc
- Run at: 2026-12-23T00:03:12Z
- Round: 2
- Reviewed: 3c1db30bb828f4048fed20c525bb1e86ae4824c4
- Touched workspaces: @borso-app/borsouvertures, @borso-app/last-loop-lepin, plus `scripts/` and `docs/`

This round reads `771a9884fe460bd5f206252c00ae6245852be09f..HEAD`, which is the fix commit `a51af451e`, the new-scope commit `50756091b` (inventory row 41) and the merge `3c1db30bb`. The merge resolved no conflict by hand (`git show --cc` prints no hunk), so what it brought from `main` is not reviewed. Row 41 is new scope and gets rows in A and D. 0 use cases routed to /visual-validation; out of scope for this report. Every probed file was copied aside and restored, and `git status --short` was empty before this report was written.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 41 | The files kept offline are listed in a fixed order, so one tree builds one service worker | apps/borsouvertures/vite.config.ts:54-62 | `globPatterns: [ '**/*.{js,css,html,woff2}', 'favicon.svg', …, 'training/puzzles/*.json' ]`. Measured with four builds each: the base config gave two different `sw.js` (`af0bceace2ad` three times, `7fe3cc918e81` once), the new one gave `f10a774dbf54` four times | PASS |
| A02 | 41 | "the same 42 files as before" | apps/borsouvertures/vite.config.ts:54-62 | 42 precache entries on both sides, and the sorted lists of URL and revision are identical | PASS |
| A03 | 41 | "`git grep -n includeAssets -- apps` finds none left" | docs/dantotsus/the-build-that-changed-with-no-change.md:57 | A grep over the `.ts` files of `apps/` prints nothing, `archipel` from the merge included | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A08, D04 | `a51af451e` apps/borsouvertures/vitest.config.ts:9, `${fromHere('./content')}/**/*.json`. From this worktree under `.claude/worktrees/`, a change of `content/training/strategy.json` selects 237 files, `scripts/training/training-content.test.ts` among them, against 0 on a clean tree | PASS |
| R02 | A09 | `a51af451e` scripts/check-stylesheet-contents.sh:306-307, `'\(([a-z-]+:)?--[a-z0-9-]+,?'`. `--border-mission-rule` renamed to `--border-gone` in `MissionRow.tsx` prints `reads a property nothing declares: --border-gone`, exit 1. The whole tree passes, exit 0 | PASS |
| R03 | A11 | `a51af451e` apps/last-loop-lepin/package.json:9, `ALLOWED_ORIGIN=http://localhost:5173,http://localhost:5174,http://localhost:5175`. Through the second site, `POST /api/shotgun-requests` and `POST /api/auth/password/sign-up` reach validation from origins 5173 and 5174, and answer `403 {"error":"origin rejected"}` from 9999. The script now says a passkey works on the first site only | PASS |
| R04 | A12 | `a51af451e` scripts/dev-server.sh:65-68, 77-85, 107. Case 1, first server stopped then `start --as r2-two`: it prints `the server whose API borsouvertures (r2-two) used has stopped, so this starts the whole app`, and `/api/health` answers 200. Case 2, second start half a second after the first: the message carries the URL `http://localhost:5173/`, and `/api/health` answers 200 as soon as the script returns. Two talos sites and one archipel server also start and answer 200 | PASS |
| R05 | B06 | `a51af451e` scripts/browser/touch-tap.ts:34 and :77. Run on a page: a button off the screen prints `"the edge of the screen: its centre is outside"`, an uncovered one prints `null`, as the usage text says | PASS |
| R06 | B07 | `a51af451e` docs/features/meta/lessons-from-pr-557/cost.md:3, `$121.81 (15,225,896 tokens)` | PASS |
| R07 | D05, stylesheet gate | `a51af451e` scripts/check-stylesheet-contents.test.ts:28-53, seven cases over both forms and the second stylesheet | PASS |
| R08 | D05, dismissed for `dev-server.sh` and `coverBeforeScroll` | The commit message of `a51af451e` quotes "The inventory asks for none, and the probes of A09 to A12 and A16 stand in". The quote is in round 1's D05, the inventory asks for no such test, and the probes, two of which failed then, pass now (R03, R04, R05) | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on `vite.config.ts`, `vitest.config.ts`, `retired-cards.core.test.ts`, `check-stylesheet-contents.test.ts`, `touch-tap.ts` | exit 0, no output | PASS |
| B02 | No assertion beyond `as const` and `as unknown`, no `any` | grep on both config files and the new test, and reading the diff | no match | PASS |
| B03 | Format and shell syntax | `oxfmt --check` on the four `.ts` files changed since round 1, `bash -n scripts/dev-server.sh` | exit 0 each | PASS |
| B04 | Repository gates | the twelve `check-*.sh` that round 1's B04 and A09 ran, `check-dantotsu-front-matter.ts`, `working-conditions.ts` | exit 0 each, over a tree that now holds `archipel` | PASS |
| B05 | Standards checklist | the two changed source files under `apps/` read in full | no finding on a `reviewer` bullet | PASS |
| B06 | Round 1's A08 also said the `**/{vitest,vite}.config.*` pattern fails the same way, and the fix left it | apps/borsouvertures/vitest.config.ts:8 | `'**/{vitest,vite}.config.*'`. In this worktree both config files differ from `771a9884f`, and `test:core --changed 771a9884fe460bd5f206252c00ae6245852be09f` prints `No test files found, exiting with code 0`. The inventory claims content only, and nothing ships wrong. Introduced: pre-existing; Fix size: one line | FAIL (non-blocking) |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/borsouvertures | `pnpm --filter @borso-app/borsouvertures run test:core --changed 95a0b8cc788213457d6e43ba4cf61ee678ee83bc --coverage --reporter=verbose`: `retired-cards.core.test.ts`, 3 passed. The same command from `771a9884f` names no file (B06), so it is not counted | 0 | PASS |
| C02 | @borso-app/borsouvertures | `pnpm exec vitest run --project core scripts/training/training-content.test.ts --reporter=verbose`: 3 passed | 0 | PASS |
| C03 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run test:core --changed 771a9884fe460bd5f206252c00ae6245852be09f --coverage --reporter=verbose`: 5 files, 42 passed | 0 | PASS |
| C04 | e2e of both apps | not run: no api/ or domain/ file changed | - | PASS |
| C05 | scripts | `pnpm exec vitest run scripts/check-stylesheet-contents.test.ts scripts/browser/touch-tap.core.test.ts --reporter=verbose`: 35 passed | 0 | PASS |
| C06 | mutation | not run: no `.core`, `.utils` or `.adapter` module or test changed since round 1 outside the merge | - | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 41: the same files build the same service worker | **structural:** one `globPatterns` list at vite.config.ts:54-62 and no `includeAssets`, with the four identical builds of A01 | PASS |
| D02 | 12: an undeclared property is refused in both forms | `it.each(['h-(--spacing-gone)', 'h-(length:--spacing-gone)'])('refuses %s, which nothing declares')` at scripts/check-stylesheet-contents.test.ts:40; fails on `expect(result.stdout).toContain('reads a property nothing declares: --spacing-gone')` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Do the two commits since round 1 write to a database or keep server state? | Neither `a51af451e` nor `50756091b` touches a `*.service.ts`, `*.repository.ts` or `*.controller.ts` file, as their diffs show | PASS |

## Blocking findings

None.

## Non-blocking findings

- B06 — In a worktree under `.claude/worktrees/`, a change of `vitest.config.ts` or `vite.config.ts` still selects no test.

## Notes

- `scripts/pr/deploy-fanout.ts 95a0b8cc788213457d6e43ba4cf61ee678ee83bc HEAD` prints `borsouvertures` and no other application. The new config lists the offline files in another order than `main` does, so its `sw.js` differs. Merging this branch therefore deploys borsouvertures, and the standing exception for a kaizen pull request that deploys no application does not cover it.
- `scripts/dev-server.sh:78` waits for the first server's URL with no time limit. Could a first server that stays alive and never prints a URL hold the second `start` forever? No such case was produced.

## Verdict: PASS
