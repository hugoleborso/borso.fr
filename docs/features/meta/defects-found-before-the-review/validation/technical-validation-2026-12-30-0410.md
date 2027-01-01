# Technical validation — Defects found before the review

- Spec: [`../inventory.md`](../inventory.md)
- Plan: none (kaizen sweep)
- Branch: claude/quirky-darwin-wbesov
- Base: 6461a2cfb11c70fb9199c4fcc1dac63823bdb7e7
- Run at: 2026-12-30T04:00:41Z
- Round: 2
- Reviewed: 116881d4c4c2eb9b89a15dc605fb0e908c46f235
- Touched workspaces: @borso-app/last-loop-lepin, @borso-app/archipel, @borso-app/pragma, @borso-app/talos, root tooling (`scripts/`)

Round 1 was split between three validators, so this round answers three reports that share one `Reviewed:` line: [`0230`](./technical-validation-2026-12-30-0230.md) (Pragma), [`0231`](./technical-validation-2026-12-30-0231.md) (Archipel, Talos, Mois des darons) and [`0232`](./technical-validation-2026-12-30-0232.md) (the rest). It reads `git diff 7bb7064ba1f9c4b5650094053410246ef06e8dc7..HEAD`, five commits, no merge. The other rows of the inventory stand in the earlier reports.

The fixes carry new scope, so categories A and D also walk it: the failure row above each Last Loop page, the cut of long names in Talos (row 20), and the list `scripts/paths-to-grade.ts` reads. 0 use cases routed to /visual-validation; out of scope for this report. How the new row and button fit on each screen size is that validator's to see.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviour 9, row 19 | In Last Loop, "a first reading that fails shows its error and a way to try again" | apps/last-loop-lepin/site/src/App.tsx:64, first-read-failure.core.ts:101 | `<FirstReadNote key={pathname} route={route} />` stands above every page and reads every active query: `isFirstReadFailed(read.state) && !isAmong(read, secondary)` | PASS |
| A02 | Behaviour 9, sub-bullet | "A reading the page can do without, such as an alert switch, says nothing" | first-read-failure.core.ts:32-34 | `SECONDARY_ON_EVERY_PAGE … = [pushKeys.all, followKeys.all]`, and one list per route in `SECONDARY_BY_ROUTE` | PASS |
| A03 | Behaviour 9, sub-bullet | "A record that is gone offers no other try" | first-read-failure.core.ts:87, apps/pragma/site/src/components/organisms/failure-strip.core.ts, apps/archipel/site/src/routes/game-page.core.ts:27 | `return !(isNotFoundError(error) && isAmong(read, READS_WHOSE_PAGE_SAYS_ABSENT));`, `return failedReadKey === 'common.readFailed';` and `if (isGameGone(error)) return { kind: 'missing' };` | PASS |
| A04 | Behaviour 9, first sentence | "a refresh that fails leaves on screen the page already read", on the team page of Last Loop | apps/last-loop-lepin/site/src/routes/TeamJoinPage.tsx:145 | `<Show when={isNotFoundError(team.error)}>` replaces `team.isLoadingError`, so it also shows over a team already read. **Failing case, run:** `/e/7K2Q` read, then `GET /api/teams/3L-7K2Q` answers 404 on the next reading → the page says « Team not found » and, under it, still shows « Les Lacustres » with its whole form to join. The base showed the team alone. The page read does stay, the team really is gone, and the application does not read again on focus, so it takes a team deleted while the page is open, then a reconnection or a signed waiver. Introduced: this branch; Fix size: one line | FAIL (non-blocking) |
| A05 | Row 20 | Talos no longer measures a long name once per letter to cut each line | apps/talos/site/src/components/organisms/around-label.core.ts:38 | `const tried = Math.ceil((known + limit) / HALVING);`. The old and the new cut were run on 20,000 random words and gave the same lines each time. A word of 1,000 letters, at 10 letters a line, takes 963 measures instead of 49,600 | PASS |
| A06 | Behaviour 8 | "rows 16, 17, 19 and 20 aside", what the APIs answer is unchanged | apps/pragma/api/src/bars/bar-search.adapter.ts:11, apps/talos/api/src/database/client.ts:2 | The API files change by the path of one import each. The two renamed modules are 100 % identical to the old ones | PASS |
| A07 | Commit `c48895238` | The list of files to grade waits for its writer | scripts/paths-to-grade.ts:4 | `const STANDARD_INPUT = 0;` in place of `process.stdin.fd` | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | 0230 A05, no way to read a Pragma page again | `f349893fd` apps/pragma/site/src/lib/failure-notice.store.ts:198, `void client.refetchQueries({ predicate: (query) => listQueryFailures(query).length > 0 });`, behind the button « Try again » of `FailureNotice`. The case of the report, a 500 on `GET /api/free-slots`, was run: the button shows and the slots come back | PASS |
| R02 | 0230 D06, no test of that way | `f349893fd` apps/pragma/site/src/routes/sessions/FindSlotPage.test.tsx:111 | PASS |
| R03 | 0230 B01, `rate-slot.core.ts` | `f349893fd` renamed to `rate-slot.utils.ts`, with its test | PASS |
| R04 | 0230 D03, no test of the reads outside the lists | `f349893fd` apps/pragma/site/src/lib/band/band-changes.test.ts:140. With line 157 of `change-runner.setup.ts` deleted, that test is red | PASS |
| R05 | 0231 A02, a game not read is said not to exist | `36f4908e1` apps/archipel/site/src/routes/game-page.core.ts:28, `{ kind: 'unread' }`, drawn by `GameUnread` with `onRetry={() => void game.refetch()}` | PASS |
| R06 | 0231 D04, its test asserted the wrong screen | `36f4908e1` apps/archipel/site/src/routes/game-page.core.test.ts:17, `expect(stageOf({ data: undefined, error: CUT })).toStrictEqual({ kind: 'unread' })`. Red once the fix is undone | PASS |
| R07 | 0231 B01, `array-types.core.ts` | `36f4908e1` renamed to `array-types.utils.ts`, with its test | PASS |
| R08 | 0231 D06, no assertion names the retry of five Archipel screens | `36f4908e1` apps/archipel/site/src/routes/failed-refresh.test.tsx:218, one case for each of ten readings, each pressing « Réessayer » | PASS |
| R09 | 0232 A01, the sentence of a passage already recorded | `199f3794d` apps/last-loop-lepin/site/src/components/organisms/admin-errors.core.ts:112, `['already-passed', 'admin.punch.already-punched']`, which reads « Already punched this loop. » | PASS |
| R10 | 0232 D11, no test of that sentence | `199f3794d` send-refusal.core.test.ts:24, `[409, 'already-passed', 'admin.punch.already-punched']` | PASS |
| R11 | 0232 A02, blank account and organiser pages | `f349893fd` see A01. `/admin` was opened with a 500 on `GET /api/auth/me`: the error and the button show, and a press brings the organiser's tabs | PASS |
| R12 | 0232 D16, no test of a failed first reading | `f349893fd` first-read-failure.test.tsx:245, 28 pairs of page and reading | PASS |
| R13 | 0232 A08, two unnamed booleans pass the purity rule | `f349893fd` The inventory now says "A fact is a value named as a claim, as standard 02 defines it", and docs/dantotsus/a-name-moved-no-decision.md:103 lists both ways as `passes` | PASS |
| R14 | 0232 A12, dismissed: the lint refuses the skipped test and the comment | The reason holds. A file `scripts/zz-probe.test.ts` with `it.skip('taps twice', run)` and `// taps twice` was linted: `vitest(no-disabled-tests)` and `borso(no-comments)` both name it, exit 1. `"denyWarnings": true` is at .oxlintrc.json:36 | PASS |
| R15 | 0232 B01, dismissed: the spec says the list is not read again | The reason holds. docs/features/meta/sends-that-carry-their-subject/spec/spec.md:67 reads "The list is not read again once the cancellation is recorded, as before." | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist, 05: "`reviewer` checks both product invariants on every screen a change touches", here « No unnecessary text » | the new files read in full, the others in their diff | `<RetryNote sentence={t(key)} …>` at apps/last-loop-lepin/site/src/components/organisms/FirstReadNote.tsx:21. On a 500 the row reads « Something went wrong. Try again. » beside a button « Try again », and « Une erreur est survenue. Réessaie. » beside « Réessayer » in French (`registration.error.generic`, en.json and fr.json:687). The same commit cut « Reload the page. » from the waiver's sentence when it gained its button. Introduced: this branch; Fix size: one file and its two catalogues | FAIL (non-blocking) |
| B02 | Standards checklist, the other `reviewer` bullets | the 33 changed source files of the four applications, the new ones in full and the others in their diff | Names, suffixes and markers follow the standards. `RetryNote` is drawn by three organisms, `FirstReadNote`, `ArchivedEditionCard` and `WaiverText` | PASS |
| B03 | Assertions are `as const` or `as unknown`, and no `any` | `grep -nw any` and `grep -nE "\bas (unknown\|[A-Z])"` on the new and changed files | One hit, the word « any » in the title of a test, first-read-failure.core.test.ts:88 | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | the four applications, core | `scripts/pre-push-passed.sh 7bb7064ba1f9c4b5650094053410246ef06e8dc7` printed `tests-archipel tests-last-loop-lepin tests-pragma tests-talos`, with their typechecks, `oxlint`, `knip` and `architecture-externals` | 0 | PASS |
| C02 | root tooling | The same line printed `tooling`. `pnpm exec vitest run scripts/paths-to-grade.test.ts --reporter=verbose` was run too, 1 test passed | 0 | PASS |
| C03 | @borso-app/pragma, e2e | `pnpm --filter @borso-app/pragma run test:e2e --changed 7bb7064ba1f9c4b5650094053410246ef06e8dc7 --reporter=verbose`, 72 files, 1188 tests | 0 | PASS |
| C04 | @borso-app/talos, e2e | `pnpm --filter @borso-app/talos run test:e2e --changed 7bb7064ba1f9c4b5650094053410246ef06e8dc7 --reporter=verbose`, 33 files, 298 tests | 0 | PASS |
| C05 | @borso-app/last-loop-lepin and @borso-app/archipel, e2e | not run: no api/ or domain/ file changed | – | PASS |
| C06 | the four applications | Each `*.utils.ts` has its `*.utils.test.ts` beside it, by a search of the four folders | 0 | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 9. Last Loop: a first reading that fails shows its error | `it.each(FAILED_FIRST_READS)('says it once on $page when $path fails, and reads again on a press')` at first-read-failure.test.tsx:245, `expect((await screen.findByRole('alert')).textContent).toBe(generic)` :250 | PASS |
| D02 | 9. Last Loop: and a way to try again | The same test, `await waitFor(() => expect(screen.queryByRole('alert')).toBeNull())` :257 after the press, and `'draws the page once the second reading succeeds'` :262 | PASS |
| D03 | 9. A refresh that fails leaves the page already read, Last Loop | `'says nothing on $page when a later reading of $path fails'`, `expect(document.body.textContent).toBe(before)` in first-read-failure.test.tsx | PASS |
| D04 | 9. A reading the page can do without says nothing | `it.each(SAID_OR_SECONDARY)('says nothing of its own on $page because $why')` :299, `expect(screen.queryByRole('button', { name: retry })).toBeNull()` :304, and `'leaves out what $route reads without'` in first-read-failure.core.test.ts | PASS |
| D05 | 9. A record that is gone offers no other try | Last Loop: the 404 cases of the same table. Pragma: `it('offers no other try for a record that is gone')` at FailureNotice.test.tsx:155. Archipel: `expect(stageOf({ data: undefined, error: GONE })).toStrictEqual({ kind: 'missing' })` in game-page.core.test.ts | PASS |
| D06 | 9. Pragma: the way to try again reads what failed, and nothing else | `it('reads again what it says could not be loaded, and nothing else')` at FailureNotice.test.tsx:139, `expect(readAgain).toHaveBeenCalledTimes(readsBefore + 1)` :151 and `expect(readOnce).toHaveBeenCalledOnce()` | PASS |
| D07 | 9. Archipel: each screen says its first reading failed, and reads it on a retry | `it.each(CASES)('says so for $name, and reads it on a retry')` at failed-refresh.test.tsx:218, `expect(document.body.textContent).toContain(kept)` :224 | PASS |
| D08 | Row 20. "a test bounds the number of measures" | `'measures each letter of an endless word a few times, in a room of %i'` at around-label.core.test.ts:60, `expect(measured.mock.calls.length).toBeLessThan(LETTERS * HALVINGS + LETTERS)` :66, a bound of 12,000 where the old cut took 49,600 | PASS |
| D09 | The list of files to grade waits for its writer | `it('waits for a list its writer has not written yet')` in scripts/paths-to-grade.test.ts, `expect(paths).toBe('scripts/quality/test-titles.ts\n')` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none in this range | Does the diff write to a database or keep state on a server? | No. `git diff 7bb7064ba..HEAD --name-only -- '*.service.ts' '*.repository.ts' '*.controller.ts'` lists nothing, and the search for a module-level `Map`, `Set` or `let` finds none in the five changed API files | PASS |

## Blocking findings

None.

## Non-blocking findings

- A04 — A Last Loop team deleted while its page is open is said not found above its own form to join.
- B01 — The new failure row of Last Loop says « Try again. » in its sentence and again on its button.

## Notes

- Row 20 says the Talos page froze in 7 runs of 7 and in none of 5 after. Those runs were not repeated here. The number of measures was.
- Mutation was not run, because the session and CI run it.
- The probes ran in this worktree and every file was put back.

## Verdict: PASS
