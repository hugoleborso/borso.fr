# Technical validation — A pull request hears back in five minutes, and is checked as much

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1)
- Branch: claude/ci-under-five-minutes
- Base: c3221a7423949fc34bae6fcb21047dfeae81b468
- Run at: 2026-12-27T06:50:52Z
- Round: 2
- Reviewed: ebe4bb902de58d83cb468159aed0c531012bcbb6
- Touched workspaces: @borso-app/archipel, @borso-app/pragma, repository tooling (`scripts/`)

This round reads `24584262adb9df06af4fb43eaa49e36c60664077..HEAD` alone. The other rows stand in [`technical-validation-2026-12-27-0613.md`](technical-validation-2026-12-27-0613.md). No commit message after the reviewed SHA dismisses a finding. The fix also acts on both notes of round 1, and amends behaviours 4 and 9 of the spec, so those two have rows in A and D. 0 use cases routed to /visual-validation.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 4, amended | "A part split from a test, such as `price.sales.core.test.ts`, counts as a test of `price.core.ts`", in the run of a pull request | scripts/changed-statements.core.ts:33-40; scripts/changed-statements.ts:25-33; scripts/mutate-changed.sh:186 | `const splitFrom = tested.split('.').toSpliced(-2, 1).join('.');`. Probe: a part that `main` has loses one line, and the run with no path, as `ci.yml` calls it, prints `--mutate site/src/price.core.ts` | PASS |
| A02 | 4, amended | The same claim, when the run is given the path of the source | scripts/mutate-changed.sh:81 | It maps a test to its source with `sub(/\.test\.tsx?$/, ".ts", tested)` alone, which the fix did not extend. **Failing case:** `price.sales.core.test.ts` loses a line, then `scripts/mutate-changed.sh <base> apps/web/site/src/price.core.ts` runs no Stryker and exits 0. The same command grades the source when `price.core.test.ts` is the changed test, as `grades a source given by its path when only its test changed` asserts. Probed in the test repository of `mutate-changed.test.ts`. `ci.yml` passes no path, so no pull request escapes its grade | FAIL (non-blocking) |
| A03 | 9, amended | The bubble is measured at its final size "on every spot and for the move of the robber or the pirate on every tile" | apps/archipel/browser/board-choice.test-utils.ts; apps/archipel/browser/board-size.test-utils.ts:243-257 | Both tests call `measureEveryChoice`, which runs `animation.finish();` before it measures, then `expect(choices).toHaveLength(count)` | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A02 | `2c60192e3` apps/pragma/site/src/one-missing-read-walk.test-utils.tsx:95-98. `findBandList` is the text of the base again: `const group = READ_GROUPS[read];`. Counted on HEAD: 254 reads over 44 addresses, the figure round 1 measured on the base, and all 44 walk the registrations read. Round 1's failing case, repeated: with an `/improvements` page that reads `collections.registrations` with a bare `useLiveQuery`, `one-missing-read.other-pages.test.tsx` now fails on `/improvements` with "Nobody has signed up". Standard 06 lost the sentence that recorded the narrowing | PASS |

Round 1's two non-blocking findings are fixed as well.

- A04: `LONGEST_WAIT_MS` is 1 000 again (apps/pragma/site/src/fake-clock.test-utils.ts:4). In `band-without-network.test.tsx`, `DISK_WAIT` (5 000) sits only on the waits that had `DISK_TIMEOUT_MS` (5 000) on the base. The 5 s `LONGEST_START_MS` replaces `whenBandStarted`, which had no limit of its own.
- B01: the rule on whole bot games is three rules, each naming the file that plays its level (apps/archipel/api/src/bots/INVARIANTS.md:9-19). `bot-policy.seasoned-games.core.test.ts` plays both the solid and the expert bots.

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist: "checks that each test named under a rule asserts that rule" (01) | `INVARIANTS.md` and the three files it names, read in full | Each one plays its level to the end: `expect(game.final.phase).toBe('finished')` and `expect(game.final.winner).not.toBeNull()` | PASS |
| B02 | Standards checklist, the other `reviewer` bullets | The fix changes no source file of an application outside tests, so `INVARIANTS.md` is the one file in scope | No finding | PASS |
| B03 | No `any`, no type assertion but `as const` and `as unknown` | `grep -nw any` and `grep -nE '\bas [A-Z{(]'` on the changed TypeScript files | Only `expect.any(String)` at apps/archipel/browser/board-size.test-utils.ts:102 | PASS |

## C. Tests pass

`<reviewed-sha>` is 24584262adb9df06af4fb43eaa49e36c60664077. `scripts/pre-push-passed.sh <reviewed-sha>` printed `typecheck-archipel typecheck-pragma knip architecture-externals oxlint tests-archipel tests-pragma commitlint tooling`.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/archipel, core | not run again: pre-push printed `tests-archipel` | 0 | PASS |
| C02 | @borso-app/pragma, core | not run again: pre-push printed `tests-pragma` | 0 | PASS |
| C03 | tooling | pre-push printed `tooling`. Also run here: `pnpm exec vitest run --changed <reviewed-sha> --reporter=verbose` with the changed test files, 2 files (`changed-statements.core.test.ts`, `mutate-changed.test.ts`), 49 tests, and `check-vocabulary-paths.test.ts`, 32 tests | 0 | PASS |
| C04 | @borso-app/archipel, browser | `pnpm --filter @borso-app/archipel run test:browser --changed <reviewed-sha> --reporter=verbose`: 8 files, 88 tests, the four `board-size` and the four `blocker-move` files | 0 | PASS |
| C05 | @borso-app/archipel, e2e | `pnpm --filter @borso-app/archipel run test:e2e --changed <reviewed-sha> --reporter=verbose` selects no file: the one change under `api/` is `INVARIANTS.md`, which no test imports. The 161 tests passed in round 1 | 0 | PASS |
| C06 | @borso-app/pragma, e2e | not run: no api/ or domain/ file changed | n/a | PASS |
| C07 | all | `pnpm run typecheck` | 0 | PASS |
| C08 | all | The fix adds no `*.utils.ts` | n/a | PASS |

`ci.yml` run 52070903080, on the reviewed SHA, was still running when this report was written, its three `mutation` shards included. No finished job had failed.

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 4. A part split from a test counts as a test of its source | `answers for %s`, "a part split from its test", "the test of a source beside it", scripts/changed-statements.core.test.ts: `expect(isTestOf(source, file, SIBLINGS)).toBe(isTest)` | PASS |
| D02 | 4. The whole of the source when such a part is new | `mutates %s`, "every line when a part split from its test is new", scripts/mutate-changed.test.ts:258: `expect(changePrice(files)).toBe(mutated)`, `price.core.ts` | PASS |
| D03 | 4. The whole of the source when such a part lost a line | `isTestOf` names the part (D01), and "every line when its test loses one", scripts/mutate-changed.test.ts:253, holds the one `hasRemovedLines` check both kinds of test go through, scripts/changed-statements.ts:32. Seen on a part in A01's probe | PASS |
| D04 | 9. The bubble at its final size on every spot | `keeps the bubble of every spot whole inside the board`, apps/archipel/browser/board-size.test-utils.ts:243: `expect(box.right).toBeLessThanOrEqual(board.right)` and the three other sides | PASS |
| D05 | 9. The same for the robber and the pirate | `asks for the move of the robber or the pirate beside its tile, in a $name game`, apps/archipel/browser/blocker-move.test-utils.ts: `expect(box.left).toBeGreaterThanOrEqual(board.left)`, after `measureEveryChoice` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the fix write to a database or keep state in an application? | `git diff --name-only <reviewed-sha>..HEAD -- '*.service.ts' '*.repository.ts' '*.controller.ts'` prints nothing | PASS |

## Blocking findings

None.

## Non-blocking findings

- A02 — `scripts/mutate-changed.sh <base> <source path>` grades nothing, and exits 0, when the changed test is a part split from the test of that source.

## Notes

- None.

## Verdict: PASS
